/**
 * 入口纸面 — 学 pushmatrix/tearable 的「全屏 · 大字 · 彩色拼贴 · 几笔涂鸦」
 * 用 Jane 工具墙的暖色调,但视觉对比强,而不是米色叠米色。
 */

const PAPER = "#FBF7EC";
const INK = "#3A3128";
const INK_SOFT = "#6B5D52";
const TERRA = "#C97D4F";
const TERRA_SOFT = "#E8B98C";
const SAGE = "#7A9A6E";
const BLUE = "#6B8FA3";
const PINK = "#E5B5A8";

// ============= 第一层 (cover) — 「那个网站叫啥来着?」深色调 · 极简 · 引发好奇 =============
const DARK_BG = "#2D2620";        // 深暖棕
const CREAM = "#F5E8D3";          // 暖奶色文字
const AMBER = "#D9985C";          // 烛光琥珀
const TEAL = "#5D7B6F";
const MAUVE = "#93828A";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function paintPaperTexture(
  w: number,
  h: number,
  _totalCount: number,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  // 深色底 + 暖色径向渐变
  const grad = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, Math.max(w, h) * 0.7);
  grad.addColorStop(0, "#37302A");
  grad.addColorStop(1, DARK_BG);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 噪点
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 7;
    img.data[i] = clamp(img.data[i] + n);
    img.data[i + 1] = clamp(img.data[i + 1] + n);
    img.data[i + 2] = clamp(img.data[i + 2] + n);
  }
  ctx.putImageData(img, 0, 0);

  // 暖光晕 (标题后的氛围)
  ctx.globalAlpha = 0.16;
  drawCircle(ctx, w * 0.5, h * 0.42, h * 0.55, AMBER);
  ctx.globalAlpha = 1;

  // 中央大字 — 那个网站叫啥来着?
  ctx.fillStyle = CREAM;
  ctx.font = "900 175px 'Songti SC', 'Noto Serif SC', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("那个网站叫啥来着?", w / 2, h * 0.42);

  // 副标 (琥珀手写)
  ctx.fillStyle = AMBER;
  ctx.font = "italic 105px 'Caveat', cursive";
  ctx.fillText("What was that site called…?", w / 2, h * 0.56);

  // 极简提示 — 撕开看看
  ctx.fillStyle = "rgba(245, 232, 211, 0.55)";
  ctx.font = "italic 28px 'Caveat', cursive";
  ctx.fillText("撕开看看 ✂", w / 2, h * 0.7);

  // 稀疏装饰 — 1 灯泡 + 2 问号 + 1 螺旋,留白多
  drawHandQuestion(ctx, w * 0.16, h * 0.28, 80, AMBER);
  drawHandQuestion(ctx, w * 0.84, h * 0.74, 65, AMBER);
  drawLightbulb(ctx, w * 0.86, h * 0.22, 40, AMBER);
  drawSpiral(ctx, w * 0.14, h * 0.78, 32, "rgba(245, 232, 211, 0.45)");

  return c;
}

// ---------- helpers ----------

function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}

function dateLabel() {
  const d = new Date();
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  r: number, color: string, rotateDeg: number,
) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((rotateDeg * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.beginPath();
  const xx = -w / 2, yy = -h / 2;
  ctx.moveTo(xx + r, yy);
  ctx.arcTo(xx + w, yy, xx + w, yy + h, r);
  ctx.arcTo(xx + w, yy + h, xx, yy + h, r);
  ctx.arcTo(xx, yy + h, xx, yy, r);
  ctx.arcTo(xx, yy, xx + w, yy, r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawScribble(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number, color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  let x = -size / 2;
  let y = 0;
  ctx.moveTo(x, y);
  for (let i = 0; i < 30; i++) {
    x += size / 30;
    y = Math.sin(i * 0.8) * (size / 6) * (1 - Math.abs(i / 30 - 0.5));
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSpiral(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number, color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  let r = 2;
  let a = 0;
  ctx.moveTo(0, 0);
  for (let i = 0; i < 80; i++) {
    a += 0.3;
    r += 0.4;
    if (r > size) break;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.restore();
}

function drawTinyPlant(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  // stem
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(2, -20, -3, -50, 0, -70);
  ctx.stroke();
  // leaves
  for (let i = 0; i < 3; i++) {
    const y = -20 - i * 18;
    const side = i % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(side * 15, y - 4, side * 22, y - 8, side * 26, y - 16);
    ctx.bezierCurveTo(side * 16, y - 12, side * 8, y - 6, 0, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAsterisk(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number, color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPillButton(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, text: string,
  bg: string, fg: string,
) {
  ctx.save();
  ctx.font = "700 24px 'Noto Serif SC', sans-serif";
  const padX = 36;
  const padY = 18;
  const m = ctx.measureText(text);
  const tw = m.width;
  const w = tw + padX * 2;
  const h = 28 + padY * 2;
  // pill
  ctx.fillStyle = bg;
  ctx.beginPath();
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = h / 2;
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  // text
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 2);
  ctx.restore();
}

// ============= 第二层 (middle) — 品牌大公开「小耳的弹药库」彩色拼贴 =============
export function paintMiddleTexture(
  w: number,
  h: number,
  totalCount: number,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  // 米色底
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);

  // 噪点
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 6;
    img.data[i] = clamp(img.data[i] + n);
    img.data[i + 1] = clamp(img.data[i + 1] + n);
    img.data[i + 2] = clamp(img.data[i + 2] + n);
  }
  ctx.putImageData(img, 0, 0);

  // 彩色拼贴形状
  drawRoundedRect(ctx, w * 0.06, h * 0.08, w * 0.22, h * 0.36, 38, TERRA_SOFT, -7);
  drawRoundedRect(ctx, w * 0.64, h * 0.06, w * 0.22, h * 0.4, 36, SAGE, 5);
  drawCircle(ctx, w * 0.85, h * 0.62, h * 0.13, BLUE);
  drawRoundedRect(ctx, w * 0.32, h * 0.6, w * 0.32, h * 0.26, 32, TERRA, -3);
  drawCircle(ctx, w * 0.16, h * 0.78, h * 0.11, PINK);
  drawCircle(ctx, w * 0.5, h * 0.06, 28, INK);

  // 手绘涂鸦
  drawScribble(ctx, w * 0.04, h * 0.6, 100, INK_SOFT);
  drawScribble(ctx, w * 0.92, h * 0.18, 80, INK_SOFT);
  drawSpiral(ctx, w * 0.88, h * 0.92, 36, INK_SOFT);
  drawTinyPlant(ctx, w * 0.12, h * 0.18, INK);
  drawAsterisk(ctx, w * 0.48, h * 0.86, 22, TERRA);
  drawAsterisk(ctx, w * 0.96, h * 0.5, 18, TERRA);

  // 中央大字标题 — 品牌
  ctx.fillStyle = INK;
  ctx.font = "900 200px 'Songti SC', 'Noto Serif SC', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("小耳的弹药库", w / 2, h * 0.42);

  // 副标题 — 大手写
  ctx.fillStyle = TERRA;
  ctx.font = "italic 130px 'Caveat', cursive";
  ctx.fillText("Xiaoer's Arsenal", w / 2, h * 0.55);

  // 副副 — 行动指令
  ctx.fillStyle = INK;
  ctx.font = "600 30px 'Noto Serif SC', serif";
  ctx.fillText(
    `撕开 · 抓 · 拽 · 看里面 ${totalCount} 件精挑工具`,
    w / 2,
    h * 0.66,
  );

  // 底部按钮风提示
  drawPillButton(ctx, w / 2, h * 0.78, "Drag anywhere to tear ✂", INK, PAPER);

  // 极简角标
  ctx.fillStyle = INK_SOFT;
  ctx.font = "italic 20px 'Caveat', cursive";
  ctx.textAlign = "left";
  ctx.fillText(`No. ${totalCount}  ·  ${dateLabel()}`, 60, 50);
  ctx.textAlign = "right";
  ctx.fillText("✦  ARSENAL  ✦", w - 60, 50);

  return c;
}

function drawHandQuestion(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number, color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((Math.random() - 0.5) * 0.4);
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.07;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // 上弯 (手抖一点)
  ctx.beginPath();
  ctx.arc(0, -size * 0.32, size * 0.27, Math.PI * 1.15, Math.PI * 0.35, false);
  // 中竖
  ctx.lineTo(2, size * 0.12);
  ctx.stroke();
  // 点
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(2, size * 0.42, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLightbulb(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number, color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.07;
  ctx.lineCap = "round";
  // 灯泡圆
  ctx.beginPath();
  ctx.arc(0, -size * 0.25, size * 0.55, Math.PI * 0.85, Math.PI * 0.15, true);
  ctx.lineTo(size * 0.32, size * 0.15);
  ctx.lineTo(-size * 0.32, size * 0.15);
  ctx.closePath();
  ctx.stroke();
  // 灯座
  ctx.beginPath();
  ctx.moveTo(-size * 0.25, size * 0.22);
  ctx.lineTo(size * 0.25, size * 0.22);
  ctx.moveTo(-size * 0.18, size * 0.4);
  ctx.lineTo(size * 0.18, size * 0.4);
  ctx.stroke();
  // 光线
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.35;
    const x1 = Math.cos(a) * size * 0.85;
    const y1 = Math.sin(a) * size * 0.85 - size * 0.25;
    const x2 = Math.cos(a) * size * 1.15;
    const y2 = Math.sin(a) * size * 1.15 - size * 0.25;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBigArrow(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number, color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // 主竖线 (略波动)
  ctx.beginPath();
  ctx.moveTo(0, -size);
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const x = Math.sin(t * Math.PI) * 4;
    const y = -size + t * size * 1.6;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  // 箭头
  ctx.beginPath();
  ctx.moveTo(0, size * 0.6);
  ctx.lineTo(-size * 0.4, size * 0.2);
  ctx.moveTo(0, size * 0.6);
  ctx.lineTo(size * 0.4, size * 0.2);
  ctx.stroke();
  ctx.restore();
}
