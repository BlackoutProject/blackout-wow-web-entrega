"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, X } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { homeOverviewCopy } from "@/lib/home-overview-copy";
import { resolveAppLanguage } from "@/i18n/settings";
import styles from "./HomeTrailer.module.css";

const officialTrailerId = "06t4KdlMcRI";
const configuredId = process.env.NEXT_PUBLIC_YOUTUBE_TRAILER_ID?.trim() ?? "";
const trailerId = /^[a-zA-Z0-9_-]{11}$/.test(configuredId) ? configuredId : officialTrailerId;
const watchUrl = `https://www.youtube.com/watch?v=${trailerId}`;
const poster = trailerId === officialTrailerId ? "/warcraft/blackout-official-trailer.jpg" : "/warcraft/dark-portal.jpg";

export function HomeTrailer() {
  const { i18n } = useTranslation();
  const c = homeOverviewCopy[resolveAppLanguage(i18n.language)];
  const [playing, setPlaying] = useState(false);
  const cover = useRef<HTMLAnchorElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = () => setPlaying(false);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (playing) closeButton.current?.focus({ preventScroll: true });
    else if (restoreFocus.current) cover.current?.focus({ preventScroll: true });
    restoreFocus.current = playing;
  }, [playing]);

  return <section className={`wc-section wc-trailer ${styles.trailer}`} id="trailer" aria-labelledby="trailer-title"
    onKeyDown={event => { if (event.key === "Escape" && playing) close(); }}>
    <div className={`wc-wrap ${styles.layout}`}>
      <header className={styles.heading}>
        <p className="wc-kicker">{c.trailerTag}</p>
        <h2 id="trailer-title">{c.trailerTitle}</h2>
      </header>
      <div className={`wc-trailer-frame ${styles.frame}`}>
        {playing ? <iframe src={`https://www.youtube-nocookie.com/embed/${trailerId}?autoplay=1&playsinline=1&rel=0`}
          title={c.trailerLabel} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"/> :
          <a ref={cover} className="wc-trailer-cover" href={watchUrl} onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            setPlaying(true);
          }}>
            <Image src={poster} fill sizes="(max-width: 760px) 90vw, (max-width: 1409px) 55vw, 768px" quality={85} alt=""/>
            <span>{c.trailerPlay}<ArrowRight size={20} aria-hidden="true"/></span>
          </a>}
      </div>
      <div className={styles.links}>
        <a href={watchUrl} target="_blank" rel="noopener noreferrer">{c.watchOnYouTube}<ArrowUpRight size={18} aria-hidden="true"/></a>
        {playing && <button ref={closeButton} type="button" className="wc-trailer-close" onClick={close} aria-label={c.trailerClose} title={c.trailerClose}>
          <X size={20} aria-hidden="true"/>
        </button>}
      </div>
    </div>
  </section>;
}
