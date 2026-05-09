# tearable-cloth

A Claude Code Skill for building **interactive "tearable paper" entry-gate effects** in web apps using Three.js + Verlet cloth physics.

Produces the kind of dramatic onboarding ritual where users physically tear through layers of designed paper to reveal the actual content underneath — inspired by [pushmatrix/tearable](https://pushmatrix.github.io/tearable/), but rebuilt from scratch in pure Three.js (no React-Three-Fiber, no Web Worker) so it drops cleanly into a Next.js project.

## What's in this skill

- **`SKILL.md`** — the skill content: architecture, the proven physics parameters (after ~25 iterations against pushmatrix as reference), key algorithm insights (moveGrab, real-hole index rebuilding, tear recoil, differential gravity, sleep-until-touched), tuning cheat sheet, and common pitfalls.
- **`reference/TearGate.tsx`** — full working Next.js client component (~540 lines)
- **`reference/HomeShell.tsx`** — multi-layer staging container with sessionStorage gating
- **`reference/paper-texture.ts`** — canvas-based texture painter for the visible paper

## Try it live

Production: https://xiaoer-tools-wall.vercel.app

## Install (Claude Code)

```bash
git clone https://github.com/Jane-xiaoer/claude-skill-tearable-cloth.git ~/.claude/skills/tearable-cloth
```

Or copy `SKILL.md` + `reference/` into your skills directory.

## License

MIT
