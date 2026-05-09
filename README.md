# tearable-cloth

> **把网页入口做成"撕开一张纸"的仪式感 — Three.js + Verlet 物理,放进任何 Next.js 项目都能用。**

A Claude Code Skill for building **interactive "tearable paper" entry-gate effects** in web apps using Three.js + Verlet cloth physics. Drop into any Next.js project, get a ritual that turns "loading the page" into 5–10 seconds of tactile play.

---

## 这是什么

每个 portfolio / 品牌站都需要一个"开场仪式" — 让访客记得"哦那个网站,进去要撕一张纸的"。

`tearable-cloth` 不是一个挂件 — 它是一整套**已调好参数 + 算法洞察 + 多层撕扯架构**:

```
访客打开页面
   ↓
看到一张设计过的纸盖住一切 (大字 + 拼贴色块 + 手绘涂鸦)
   ↓
鼠标拽 → 纸真的伸长 → 拉到极限断裂 → 留下真正的洞 (不是变形)
   ↓
透过洞看见下一层 (再一张纸 / 真正的内容)
   ↓
再撕一次 → 进入工具墙 / 作品集 / 品牌主页
```

**视觉 + 触感 + 节奏全部到位的关键**(花了 25 轮迭代才搞定):

1. **真的有洞** — 撕开的三角形从 mesh 里跳出来,不是单纯的形变
2. **拉很长才断** — `TEAR_DISTANCE = 4.5×rest`,有"伸缩"反馈
3. **撕痕不规则** — 每根 link 自己的随机阈值,撕痕像真撕纸
4. **断的瞬间反弹** — 断点向外 + 微 Z+,像真纸撕开会"翘起来"
5. **分级重力** — 完整的纸近零重力(贴墙不下垂),撕开的边缘下垂,完全断的碎片下落
6. **首次互动前零重力** — 不动鼠标的时候是稳定贴墙,触碰瞬间"唤醒"

详情进 `SKILL.md`。

---

## What this is

Every portfolio / brand site needs an **opening ritual** — something that makes visitors remember "oh, that site, you have to tear a piece of paper to get in."

`tearable-cloth` is not a widget — it's a full set of **tuned parameters + algorithm insights + multi-layer tear architecture**:

```
Visitor lands
   ↓
Sees a designed sheet of paper covering everything
   ↓
Drags mouse → paper actually stretches → snaps at limit → leaves real holes
   ↓
Through the holes, the next layer shows
   ↓
Tear again → reveal the actual content (tools wall / portfolio / etc.)
```

**Six visual + tactile keys** that took 25 iterations to nail (against [pushmatrix/tearable](https://pushmatrix.github.io/tearable/) as reference):

1. **Real holes** — torn triangles dropped from mesh, not just deformed
2. **Visible stretch before tear** — `TEAR_DISTANCE = 4.5×rest`
3. **Asymmetric edges** — per-link random thresholds = paper-like rips
4. **Tear recoil** — broken endpoints kick outward + slight +z lift, flap curls
5. **Differential gravity** — healthy cloth ~0g (poster on wall); torn edges droop; full fragments fall
6. **Sleep until touch** — perfectly stable at rest, "wakes up" on first interaction

Full details in `SKILL.md`.

---

## 在线 Demo / Live demo

https://xiaoer-tools-wall.vercel.app

撕一下试试 / Tear it.

---

## 安装 / Install

### 作为 Claude Code Skill / As a Claude Code skill

```bash
git clone https://github.com/Jane-xiaoer/claude-skill-tearable-cloth.git ~/.claude/skills/tearable-cloth
```

下次启动 Claude Code 自动识别。在对话里说一句"做一个撕开纸的入口动画" 它就用得上。

Claude Code picks it up on next launch. Just say *"build a tearable paper entry"* in chat.

### 作为参考实现 / As a reference implementation

直接把 `reference/` 下三个文件复制进你的 Next.js 项目:

```
reference/
├── TearGate.tsx        ← 主体组件,~540 行
├── HomeShell.tsx       ← 多层 staging + sessionStorage 控制
└── paper-texture.ts    ← canvas 画纸面,作为 Three.js texture
```

依赖 / Required:

```bash
npm install three @types/three
```

---

## 仓库结构 / Structure

```
claude-skill-tearable-cloth/
├── SKILL.md                          ← 主入口,Claude Code 自动加载
├── README.md
├── LICENSE                            ← MIT
├── follow-wechat-qrcode.jpg
└── reference/
    ├── TearGate.tsx                   ← 完整 Three.js 撕扯组件
    ├── HomeShell.tsx                  ← 多层 staging
    └── paper-texture.ts               ← canvas 纹理生成
```

---

## SKILL.md 写了什么 / What's in SKILL.md

| 段 / Section | 内容 / Content |
|---|---|
| 🎯 The Effect | 一句话讲清楚效果 / one-paragraph summary |
| 🏗 Architecture | 两层同时挂载 + sessionStorage 流程 / dual-layer mounting + session gating |
| 🔬 Final Tuned Parameters | 14 个参数 + 每个的解释 / 14 parameters with explanations |
| 🧠 Key Algorithm Insights | 6 个关键算法 (moveGrab / 真洞重建 / 撕断反弹 / 分级重力 / 互动前休眠 / 全周边 pin) |
| 📐 Layered Tearing | 多层撕扯架构 / multi-stage gate |
| 🎨 Tuning Cheat Sheet | 症状 → 调哪个参数,11 行表格 / symptom → knob |
| ⚠️ Common Pitfalls | 6 个最容易踩的坑 / 6 most common mistakes |
| 🎬 Anti-Pitfall Story | 我前 5 轮迭代为什么全错 / the 5-iteration mistake worth avoiding |

---

## 致谢 / Credits

- **参考标准 / Reference standard**: [pushmatrix/tearable](https://pushmatrix.github.io/tearable/) — 没有这个对照标准就没有这个 skill。
- **物理算法 / Physics**: Verlet integration + position-based dynamics,classical 80 年代图形学方法。
- **打磨过程 / Iteration**: Jane (`@xiaoerzhan`) + Claude Code Engineer subagent (5 轮自动迭代调参)。

---

## License

MIT. Use it freely, remix it, ship it. Attribution welcome but not required.

---

## 📱 关注作者 / Follow Me

如果这个仓库对你有帮助,欢迎关注我。后面我会持续更新更多 AI Skill、设计方法、网站美学和创意工作流。

If this repo helped you, follow me for more AI skills, design systems, web aesthetics, and creative workflows.

- X (Twitter): [@xiaoerzhan](https://x.com/xiaoerzhan)
- 微信公众号 / WeChat Official Account: 扫码关注 / Scan to follow

<p align="center">
  <img src="./follow-wechat-qrcode.jpg" alt="Jane WeChat Official Account QR code" width="300" />
</p>

<p align="center"><strong>中文:</strong>欢迎关注我的公众号,一起研究 AI Skill、设计原则、网站表达和创意工作流。</p>

<p align="center"><strong>English:</strong> Follow my WeChat Official Account for more AI skills, design principles, web aesthetics, and creative workflows.</p>
