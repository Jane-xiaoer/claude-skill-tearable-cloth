"use client";

import { useEffect, useState } from "react";
import type { Site } from "@/lib/types";
import ToolsWall from "./ToolsWall";
import TearGate from "./TearGate";

const TORN_KEY = "xa-torn";

// 流程:
//   loading → both (Layer 1 在上, Layer 2 在下, 都已经挂载) → middleOnly (1 撕开消失, 2 还在) → wall (2 也撕完)
type Stage = "loading" | "both" | "middleOnly" | "wall";

export default function HomeShell({ initialSites }: { initialSites: Site[] }) {
  const [stage, setStage] = useState<Stage>("loading");

  useEffect(() => {
    try {
      const torn = sessionStorage.getItem(TORN_KEY);
      setStage(torn ? "wall" : "both");
    } catch {
      setStage("both");
    }
  }, []);

  const onCoverPassed = () => setStage("middleOnly");
  const onMiddlePassed = () => {
    try { sessionStorage.setItem(TORN_KEY, "1"); } catch {}
    setStage("wall");
  };

  if (stage === "loading") {
    return <div style={{ background: "#FBF7EC", minHeight: "100vh" }} />;
  }

  return (
    <>
      <ToolsWall initialSites={initialSites} />
      {/* 第二层 — 一开始就挂在第一层底下 (z=99). 撕开第一层就直接看到它 */}
      {(stage === "both" || stage === "middleOnly") && (
        <TearGate
          variant="middle"
          totalCount={initialSites.length}
          onPassed={onMiddlePassed}
          zIndex={99}
        />
      )}
      {/* 第一层 — z=100 盖在第二层上 */}
      {stage === "both" && (
        <TearGate
          variant="cover"
          totalCount={initialSites.length}
          onPassed={onCoverPassed}
          zIndex={100}
        />
      )}
    </>
  );
}
