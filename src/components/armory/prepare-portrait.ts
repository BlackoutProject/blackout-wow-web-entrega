"use client";

import { readDisplayInfo } from "@/lib/armory/client-assets";

/** Overlap the shared model assets with a requested character, never a search. */
export function preparePortrait() {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (connection?.saveData || connection?.effectiveType?.endsWith("2g")) return;

  // The actual viewer handles retries and reports asset errors.
  void Promise.allSettled([
    import("./CharacterViewer"),
    import("@roboto_/wotlk-viewer-core"),
    readDisplayInfo(),
  ]);
}
