"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { paintPaperTexture, paintMiddleTexture } from "@/lib/paper-texture";

/**
 * 入口仪式 v15 — 参考 pushmatrix/tearable 的 grab+stretch+tear 物理
 *
 * 设计理念 (从 pushmatrix 反编译参数提炼):
 *  - 软布: stiffness=0.25, iterations=2 → 拉得动、有重量感、能感受弹性
 *  - 拉伸式撕裂: tearAt = 5.5 × rest → 用户拉到一定程度才撕开 (不是切)
 *  - 锚点 grab: 按下时锁定最近的点为锚点,移动锚点而不是局部 blend
 *  - 持续轻微重力 + 顶 pin → 静止时也轻微下垂,有"挂"感
 *  - 撕开后底层浅色露出 → 视觉上像撕到内层
 */

// pushmatrix 桌面端: gridWidth/Height=100, stiffness=0.25, iterations=2,
// gravity=-3e-4, tearThreshold=5.5×spacing, mouseRadius=0.4, mouseStrength=0.6, cutRadius=0.05
//
// 关键洞察 (从 pushmatrix 反编译):
//   - moveGrab 是"持续把抓住的点移向鼠标",不是按下时一次性绑定
//   - 锚点在世界坐标 = 鼠标当前位置, 抓取力均匀分布在 mouseRadius 内的所有点
//   - 撕开主要靠 tearThreshold (拉伸过度自然断), 不是路径切割
const COLS = 90;
const ROWS = 56;
const SPACING = 0.22;
const REST = SPACING;
const TEAR_DISTANCE = SPACING * 4.5;     // 拉到 4.5 倍才撕断 (pushmatrix 5.5, 但我格子小要稍紧)
const STIFFNESS = 0.18;                  // 进一步软化 → 强化"弹性"和"重量"
const GRAVITY = 0.00045;                 // 加大重力 → 撕开后明显下垂
const GRAVITY_FRAGMENT = 0.008;          // 完全断开的碎片快速飘落
const DAMP = 0.95;                       // 略放松阻尼 → 释放后摇摆更自然
const ITERATIONS = 2;                    // 少 iterations = 软布
const TEAR_THRESHOLD = 0.075;            // 7.5% link 断 = 触发塌陷 (~5 下)
const GRAB_RADIUS = 0.95;                // 抓取范围更大
const GRAB_STRENGTH = 0.72;              // 抓取更强 → 拖一下整片跟着动
const TEAR_NOISE = 0.65;                 // 撕痕更不规则
const CUT_RADIUS = 0.22;                 // sweep cut 半径
const FAST_CUT_VELOCITY = SPACING * 0.3; // 鼠标速度低一点也切 → 持续移动留下连续撕痕
const STRETCH_BOOST_ITERS = 4;           // 拖动时额外多跑 N 次约束 → 让拉力快速传播

type Pt = {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  pinned: boolean;
  liveLinks: number;
};

type Link = {
  a: number;
  b: number;
  rest: number;
  tearAt: number;
  alive: boolean;
};

export default function TearGate({
  totalCount,
  onPassed,
  variant = "cover",
  zIndex = 100,
}: {
  totalCount: number;
  onPassed: () => void;
  variant?: "cover" | "middle";
  zIndex?: number;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fading, setFading] = useState(false);
  const [tornPct, setTornPct] = useState(0);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const W = mount.clientWidth;
    const H = mount.clientHeight;

    const scene = new THREE.Scene();
    const aspect = W / H;
    const clothW = (COLS - 1) * SPACING;
    const clothH = (ROWS - 1) * SPACING;
    const FRUST = clothH / 2 * 0.92;
    const camera = new THREE.OrthographicCamera(
      -FRUST * aspect, FRUST * aspect, FRUST, -FRUST, 0.1, 100,
    );
    camera.position.z = 25;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    // ==== Paper texture
    const PAPER_W = 1600;
    const PAPER_H = 1000;
    const paperCanvas =
      variant === "middle"
        ? paintMiddleTexture(PAPER_W, PAPER_H, totalCount)
        : paintPaperTexture(PAPER_W, PAPER_H, totalCount);
    const tex = new THREE.CanvasTexture(paperCanvas);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;

    // ==== Cloth grid
    const points: Pt[] = [];
    const links: Link[] = [];
    const totalW = (COLS - 1) * SPACING;
    const totalH = (ROWS - 1) * SPACING;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * SPACING - totalW / 2;
        const y = -r * SPACING + totalH / 2;
        let initLinks = 4;
        if (r === 0 || r === ROWS - 1) initLinks--;
        if (c === 0 || c === COLS - 1) initLinks--;
        // Pin: 整个顶边 + 整个底边 + 整个左边 + 整个右边 (整个外边框 pin)
        // → 初始稳定贴墙不下垂, 撕开后内部松动
        const onBorder = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
        points.push({
          x, y, z: 0,
          px: x, py: y, pz: 0,
          pinned: onBorder,
          liveLinks: initLinks,
        });
      }
    }

    const idx = (r: number, c: number) => r * COLS + c;
    const randTear = () => TEAR_DISTANCE * (1 + (Math.random() - 0.5) * TEAR_NOISE);
    const linkH: Link[][] = [];
    const linkV: Link[][] = [];
    for (let r = 0; r < ROWS; r++) { linkH.push([]); linkV.push([]); }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (c < COLS - 1) {
          const l = { a: idx(r, c), b: idx(r, c + 1), rest: REST, tearAt: randTear(), alive: true };
          links.push(l); linkH[r][c] = l;
        }
        if (r < ROWS - 1) {
          const l = { a: idx(r, c), b: idx(r + 1, c), rest: REST, tearAt: randTear(), alive: true };
          links.push(l); linkV[r][c] = l;
        }
      }
    }

    // ==== Mesh
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(points.length * 3);
    const uvs = new Float32Array(points.length * 2);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = idx(r, c);
        positions[i * 3] = points[i].x;
        positions[i * 3 + 1] = points[i].y;
        positions[i * 3 + 2] = points[i].z;
        uvs[i * 2] = c / (COLS - 1);
        uvs[i * 2 + 1] = 1 - r / (ROWS - 1);
      }
    }
    const indices: number[] = [];
    function pushQuad(r: number, c: number) {
      const a = idx(r, c);
      const b = idx(r, c + 1);
      const ccc = idx(r + 1, c);
      const d = idx(r + 1, c + 1);
      indices.push(a, ccc, b, b, ccc, d);
    }
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) pushQuad(r, c);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);

    const material = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.DoubleSide,
      transparent: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    // ==== 内层 / 反面: 撕开能看见浅色 (制造"撕到内层"视觉)
    const backGeometry = new THREE.BufferGeometry();
    const backPositions = new Float32Array(points.length * 3);
    for (let i = 0; i < points.length; i++) {
      backPositions[i * 3] = points[i].x;
      backPositions[i * 3 + 1] = points[i].y;
      backPositions[i * 3 + 2] = -0.18; // 加大厚度 → 撕开时立体感强
    }
    const backIndices: number[] = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = idx(r, c), b = idx(r, c + 1), cc = idx(r + 1, c), d = idx(r + 1, c + 1);
        backIndices.push(a, cc, b, b, cc, d);
      }
    }
    backGeometry.setAttribute("position", new THREE.BufferAttribute(backPositions, 3));
    backGeometry.setAttribute("uv", new THREE.BufferAttribute(uvs.slice(), 2));
    backGeometry.setIndex(backIndices);
    const backMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#C9B690"),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const backMesh = new THREE.Mesh(backGeometry, backMaterial);
    scene.add(backMesh);

    // ==== 阴影层
    const shadowGeometry = new THREE.PlaneGeometry(clothW * 1.05, clothH * 1.05);
    const shadowMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
    });
    const shadowMesh = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadowMesh.position.set(0.25, -0.25, -0.5);
    scene.add(shadowMesh);

    // ==== Mouse interaction — pushmatrix 风格的「持续 moveGrab」
    let mouseX = 0;
    let mouseY = 0;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let isDown = false;
    // 抓取偏移: 按下时记录每个点相对鼠标的初始偏移,移动时带这些点跟着鼠标走
    // 这样无论鼠标移多远,被"抓住"的点都黏着,模拟真实抓取
    let grabbedPts: { i: number; offX: number; offY: number; w: number }[] = [];

    const screenToWorld = (sx: number, sy: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndcX = ((sx - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((sy - rect.top) / rect.height) * 2 + 1;
      const wx = ndcX * FRUST * aspect;
      const wy = ndcY * FRUST;
      return { wx, wy };
    };

    const onDown = (e: PointerEvent) => {
      isDown = true;
      hasInteracted = true; // 唤醒重力
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      mouseX = wx; mouseY = wy;
      prevMouseX = wx; prevMouseY = wy;
      // 找到 GRAB_RADIUS 内的所有非 pin 点,记录每个点相对当前鼠标的偏移
      grabbedPts = [];
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (p.pinned) continue;
        const dx = p.x - wx;
        const dy = p.y - wy;
        const d = Math.hypot(dx, dy);
        if (d < GRAB_RADIUS) {
          // 高斯权重: 中心强,边缘弱
          const w = Math.exp(-(d * d) / (GRAB_RADIUS * GRAB_RADIUS * 0.4));
          grabbedPts.push({ i, offX: dx, offY: dy, w });
        }
      }
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      prevMouseX = mouseX;
      prevMouseY = mouseY;
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      mouseX = wx; mouseY = wy;
    };
    const onUp = (e: PointerEvent) => {
      isDown = false;
      grabbedPts = [];
      try { renderer.domElement.releasePointerCapture(e.pointerId); } catch {}
    };

    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointercancel", onUp);

    let t = 0;
    const totalLinks = links.length;
    let lastTornCheck = 0;
    let passed = false;
    let lastDeadCount = -1;
    let hasInteracted = false; // 首次按下前: 零重力 → 初始稳定贴墙

    function step() {
      // ==== Verlet integration
      // 首次互动前 → 零重力 (布稳定贴墙)
      // 互动后: 重力分级: pinned → 0 / 健全 → 轻 / 半残 → 中 / 碎片 → 重
      const collapsing = passed;
      const sleeping = !hasInteracted && !collapsing;
      for (const p of points) {
        if (p.pinned) {
          if (collapsing) p.pinned = false;
          else continue;
        }
        let g: number;
        if (sleeping) {
          g = 0; // 静态贴墙
        } else if (collapsing) {
          g = 0.012;
        } else if (p.liveLinks <= 1) {
          g = GRAVITY_FRAGMENT;
        } else if (p.liveLinks <= 3) {
          g = GRAVITY * 4.5;
        } else {
          g = GRAVITY;
        }
        const vx = (p.x - p.px) * DAMP;
        const vy = (p.y - p.py) * DAMP;
        const vz = (p.z - p.pz) * DAMP;
        p.px = p.x; p.py = p.y; p.pz = p.z;
        p.x += vx;
        p.y += vy - g;
        p.z += vz;
      }

      // ==== 持续 moveGrab + sweep cut
      if (isDown) {
        // 1) moveGrab: 中心点硬钉到鼠标(hard pin), 邻域点按权重软拉
        //    这是 pushmatrix 风格: 一个真正的"抓取手"在世界里拖动一片布
        for (const g of grabbedPts) {
          const p = points[g.i];
          if (p.pinned || p.liveLinks <= 0) continue;
          const targetX = mouseX + g.offX;
          const targetY = mouseY + g.offY;
          if (g.w > 0.8) {
            // 中心: 硬钉 — 直接放在目标位置, 把上一帧也设到这附近(避免速度爆炸)
            p.px = p.x;
            p.py = p.y;
            p.x = targetX;
            p.y = targetY;
          } else {
            // 邻域: 软拉 — 部分趋向目标, 强度按权重
            const k = GRAB_STRENGTH * g.w;
            const newX = p.x + (targetX - p.x) * k;
            const newY = p.y + (targetY - p.y) * k;
            p.px = p.x;
            p.py = p.y;
            p.x = newX;
            p.y = newY;
          }
        }

        // 2) Sweep cut: 鼠标快速移动 → 沿轨迹切断附近的 link (像刀片划过)
        const dragDX = mouseX - prevMouseX;
        const dragDY = mouseY - prevMouseY;
        const dragLen = Math.hypot(dragDX, dragDY);
        if (dragLen > FAST_CUT_VELOCITY) {
          for (const l of links) {
            if (!l.alive) continue;
            const A = points[l.a];
            const B = points[l.b];
            const mx = (A.x + B.x) * 0.5;
            const my = (A.y + B.y) * 0.5;
            const dx = mx - prevMouseX;
            const dy = my - prevMouseY;
            const proj = (dx * dragDX + dy * dragDY) / (dragLen * dragLen);
            const tt = Math.max(0, Math.min(1, proj));
            const closestX = prevMouseX + dragDX * tt;
            const closestY = prevMouseY + dragDY * tt;
            const distToSeg = Math.hypot(mx - closestX, my - closestY);
            if (distToSeg < CUT_RADIUS) {
              l.alive = false;
              A.liveLinks--;
              B.liveLinks--;
            }
          }
        }
      }

      // ==== Constraint solving
      // 拖动时多跑几次 → 让被抓住的点的拉力快速传播到周围
      const iters = isDown ? ITERATIONS + STRETCH_BOOST_ITERS : ITERATIONS;
      for (let it = 0; it < iters; it++) {
        for (const l of links) {
          if (!l.alive) continue;
          const A = points[l.a];
          const B = points[l.b];
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          const dz = B.z - A.z;
          const d = Math.hypot(dx, dy, dz) || 0.0001;
          if (d > l.tearAt) {
            l.alive = false;
            points[l.a].liveLinks--;
            points[l.b].liveLinks--;
            // Tear snap: 链路断裂时给两端一个向外的速度脉冲 + 轻微 z 抬起
            // 模拟真实纸撕开时的弹回感, 让 flap 翘出平面
            const nx = dx / d;
            const ny = dy / d;
            const KICK = SPACING * 0.18;
            if (!A.pinned) {
              A.px += nx * KICK; // velocity = x - px, 推 A 向 -n (远离 B)
              A.py += ny * KICK;
              A.pz -= 0.05;       // 让两端都微微"向前翘" (z+) → 撕痕翘出平面
              A.z += 0.05;
            }
            if (!B.pinned) {
              B.px -= nx * KICK;
              B.py -= ny * KICK;
              B.pz -= 0.05;
              B.z += 0.05;
            }
            continue;
          }
          const diff = (d - l.rest) / d * STIFFNESS;
          const ox = dx * diff;
          const oy = dy * diff;
          const oz = dz * diff;
          if (!A.pinned) { A.x += ox; A.y += oy; A.z += oz; }
          if (!B.pinned) { B.x -= ox; B.y -= oy; B.z -= oz; }
        }
      }

      // ==== Update geometry
      const pos = geometry.attributes.position.array as Float32Array;
      const backPos = backGeometry.attributes.position.array as Float32Array;
      for (let i = 0; i < points.length; i++) {
        pos[i * 3] = points[i].x;
        pos[i * 3 + 1] = points[i].y;
        pos[i * 3 + 2] = points[i].z;
        backPos[i * 3] = points[i].x;
        backPos[i * 3 + 1] = points[i].y;
        backPos[i * 3 + 2] = points[i].z - 0.18;
      }
      geometry.attributes.position.needsUpdate = true;
      backGeometry.attributes.position.needsUpdate = true;

      // 重建 indices — 撕断的 quad 不渲染 → 真洞
      let curDead = 0;
      for (const l of links) if (!l.alive) curDead++;
      if (curDead !== lastDeadCount) {
        const newIndices: number[] = [];
        const newBackIndices: number[] = [];
        for (let r = 0; r < ROWS - 1; r++) {
          for (let c = 0; c < COLS - 1; c++) {
            const top = linkH[r][c];
            const bot = linkH[r + 1][c];
            const left = linkV[r][c];
            const right = linkV[r][c + 1];
            const aliveCount =
              (top && top.alive ? 1 : 0) +
              (bot && bot.alive ? 1 : 0) +
              (left && left.alive ? 1 : 0) +
              (right && right.alive ? 1 : 0);
            const a = idx(r, c);
            const b = idx(r, c + 1);
            const cc = idx(r + 1, c);
            const d = idx(r + 1, c + 1);
            if (aliveCount === 4) {
              newIndices.push(a, cc, b, b, cc, d);
            }
            if (aliveCount >= 3) {
              newBackIndices.push(a, cc, b, b, cc, d);
            }
          }
        }
        geometry.setIndex(newIndices);
        backGeometry.setIndex(newBackIndices);
        lastDeadCount = curDead;
      }

      // ==== Tear progress
      if (++lastTornCheck >= 8) {
        lastTornCheck = 0;
        let dead = 0;
        for (const l of links) if (!l.alive) dead++;
        const pct = dead / totalLinks;
        setTornPct(pct);
        // 第一层 ~5 下 / 第二层 ~6 下 (Jane 要求略难一点点)
        const effectiveThreshold = variant === "middle" ? TEAR_THRESHOLD * 1.2 : TEAR_THRESHOLD;
        if (!passed && pct >= effectiveThreshold) {
          passed = true;
          setTimeout(() => setFading(true), 1500);
          setTimeout(() => onPassed(), 2500);
        }
      }
    }

    // Warm-up: 让布自己 settle 几十帧
    for (let i = 0; i < 60; i++) step();

    let raf = 0;
    const clock = new THREE.Clock();
    function tick() {
      const dt = Math.min(clock.getDelta(), 0.04);
      t += dt;
      step();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    }
    tick();

    const onResize = () => {
      const nw = mount.clientWidth;
      const nh = mount.clientHeight;
      const ar = nw / nh;
      camera.left = -FRUST * ar;
      camera.right = FRUST * ar;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointercancel", onUp);
      renderer.dispose();
      tex.dispose();
      geometry.dispose();
      material.dispose();
      backGeometry.dispose();
      backMaterial.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [totalCount, onPassed, variant]);

  return (
    <div
      className="fixed inset-0 pointer-events-auto transition-opacity duration-700"
      style={{
        background: "transparent",
        opacity: fading ? 0 : 1,
        zIndex,
      }}
    >
      <div ref={mountRef} className="w-full h-full" />
      <div
        className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 text-center"
        style={{ opacity: fading ? 0 : 1, transition: "opacity 600ms" }}
      >
        <div className="font-hand text-lg" style={{ color: "#6B5D52" }}>
          {tornPct < 0.02 ? "拖动鼠标撕开 ✂" : tornPct < 0.06 ? "再撕一下" : `${Math.round(tornPct / TEAR_THRESHOLD * 100)}%`}
        </div>
        <div className="mt-1 mx-auto w-48 h-[2px] bg-[#D8CBB6] overflow-hidden rounded-full">
          <div
            className="h-full bg-[#C97D4F] transition-all duration-300"
            style={{ width: `${Math.min(100, tornPct / TEAR_THRESHOLD * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
