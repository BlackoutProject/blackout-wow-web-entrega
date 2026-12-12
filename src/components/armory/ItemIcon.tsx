"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Shield } from "@phosphor-icons/react";
import { readDisplayInfo } from "@/lib/armory/client-assets";
import { readPreviewAsset } from "@/lib/armory/preview-assets";

let iconIndex: Promise<Map<number, string>> | undefined;
const icons = new Map<number, Promise<string | null>>();
async function loadIcon(displayId: number) {
  if (!icons.has(displayId)) icons.set(displayId, (async () => {
    try {
      const { Dbc } = await import("@roboto_/wotlk-viewer-core");
      iconIndex ??= (async () => {
        const dbc = new Dbc(await readDisplayInfo()), index = new Map<number, string>();
        for (let row = 0; row < dbc.recordCount; row++) {
          const icon = dbc.string(row, 5);
          if (/^[a-z0-9_-]+$/i.test(icon)) index.set(dbc.uint(row, 0), icon.toLowerCase());
        }
        return index;
      })().catch(error => { iconIndex = undefined; throw error; });
      const icon = (await iconIndex).get(displayId);
      if (!icon) return null;
      const bytes = await readPreviewAsset("interface/icons/" + icon + ".blp");
      if (!bytes) return null;
      return await new Promise<string | null>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(new Blob([bytes], { type: "image/webp" }));
      });
    } catch { icons.delete(displayId); return null; }
  })());
  return icons.get(displayId)!;
}

/** Icons are resolved from this realm's client display data, never from public item IDs. */
export function ItemIcon({ displayId, size = 40 }: { displayId?: number | null; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [icon, setIcon] = useState<{ id: number; url: string } | null>(null);
  useEffect(() => {
    if (!displayId || !ref.current) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void loadIcon(displayId).then(url => { if (url && active) setIcon({ id: displayId, url }); });
    }, { rootMargin: "160px" });
    observer.observe(ref.current);
    return () => { active = false; observer.disconnect(); };
  }, [displayId]);
  return <span ref={ref} aria-hidden="true" style={{ width: size, height: size, display: "inline-grid", placeItems: "center", flexShrink: 0, border: "1px solid #a48b6660", borderRadius: 4, overflow: "hidden", background: "#15181d" }}>
    {icon && icon.id === displayId ? <Image src={icon.url} width={size} height={size} alt="" unoptimized/> : <Shield size={size * .6} weight="duotone"/>}
  </span>;
}
