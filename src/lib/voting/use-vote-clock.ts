"use client";

import { useEffect, useState } from "react";
import type { VoteClickSummary } from "./directory";

/** One light timer for all directories; the device's wall clock never decides eligibility. */
export function useVoteClock(summary: VoteClickSummary | null) {
  const [clock, setClock] = useState<{summary: VoteClickSummary | null; elapsed: number}>({summary: null, elapsed: 0});
  useEffect(() => {
    if (!summary?.providers.some(site => site.nextVoteAt || site.pendingUntil)) return;
    const started = performance.now();
    const tick = () => {
      if (document.visibilityState === "visible") setClock({summary, elapsed: performance.now() - started});
    };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {window.clearInterval(timer); document.removeEventListener("visibilitychange", tick);};
  }, [summary]);
  const elapsed = clock.summary === summary ? clock.elapsed : 0;
  const now = summary ? Date.parse(summary.serverNow) + elapsed : 0;
  return (next: string | null) => next ? Math.max(0, Math.ceil((Date.parse(next) - now) / 1000)) : 0;
}

export function formatVoteCountdown(seconds: number) {
  const days = seconds > 86400 ? Math.floor(seconds / 86400) : 0;
  const time = [Math.floor((seconds - days * 86400) / 3600), Math.floor(seconds % 3600 / 60), seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  return days ? `${days}d ${time}` : time;
}
