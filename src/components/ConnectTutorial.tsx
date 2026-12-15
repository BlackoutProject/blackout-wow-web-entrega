"use client";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { gameplayMediaCopy } from "@/lib/gameplay-media";

const configuredId = process.env.NEXT_PUBLIC_YOUTUBE_TUTORIAL_ID?.trim() ?? "";
const tutorialId = /^[a-zA-Z0-9_-]{11}$/.test(configuredId) ? configuredId : "";

export function ConnectTutorial() {
  const { i18n } = useTranslation();
  const c = gameplayMediaCopy[resolveAppLanguage(i18n.language)];
  const [playing, setPlaying] = useState(false);
  if (!tutorialId) return null;
  return <section className="connection-tutorial" aria-labelledby="tutorial-title" id="tutorial"
    onKeyDown={event => { if (event.key === "Escape") setPlaying(false); }}>
    <header>
      <div><p className="lore-kicker">{c.tutorialTag}</p><h2 id="tutorial-title">{c.tutorialTitle}</h2></div>
      <button type="button" aria-expanded={playing} aria-controls="tutorial-video" onClick={() => setPlaying(!playing)}>
        {playing ? c.close : c.tutorialPlay}<span aria-hidden="true">{playing ? "×" : "→"}</span>
      </button>
    </header>
    <div id="tutorial-video" hidden={!playing}>
      {playing && <iframe src={`https://www.youtube-nocookie.com/embed/${tutorialId}?autoplay=1&playsinline=1&rel=0`}
        title={c.tutorialLabel} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"/>}
    </div>
  </section>;
}
