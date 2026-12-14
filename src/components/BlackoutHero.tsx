"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { resolveAppLanguage } from "@/i18n/settings";
import { ArrowRight, ArrowUpRight, DiscordLogo, CaretDown, Pause, Play } from "@phosphor-icons/react";
import { AmbientVideo } from "./WarcraftMotion";
import { warcraftCopy } from "@/lib/warcraft-copy";
import { steelHomeCopy } from "@/lib/steel-home-copy";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import styles from "./BlackoutHero.module.css";

const playback = {
  es: { pause: "Pausar el vídeo de portada", resume: "Reanudar el vídeo de portada" },
  en: { pause: "Pause background video", resume: "Resume background video" },
  pt: { pause: "Pausar o vídeo de fundo", resume: "Retomar o vídeo de fundo" },
};

/** The original film provides the entire hero scene; no separate portrait cutout. */
export function BlackoutHero() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuth();
  const locale = resolveAppLanguage(i18n.language);
  const c = warcraftCopy[locale];
  const copy = steelHomeCopy[locale];
  const [frozen, setFrozen] = useState(false);
  const [hasVideo, setHasVideo] = useState(false);
  const label = frozen ? playback[locale].resume : playback[locale].pause;
  const ControlIcon = frozen ? Play : Pause;
  return <section className={`${styles.hero} blackout-hero`} aria-labelledby="hero-title">

    <AmbientVideo className={styles.orc} src="/warcraft/blackout-orc.mp4" poster="/warcraft/blackout-orc-poster.webp" sizes="(max-width: 760px) 67vw, 58vw" priority frozen={frozen} onReadyChange={setHasVideo} />
    <div className={styles.shade} aria-hidden="true" />
    <div className={styles.layout}>
      <div className={styles.copy}>
        <div className={styles.emblem}>
          <Image className={styles.crest} src="/warcraft/crest.webp" width={1024} height={682} sizes="(max-width: 540px) 46vw, (max-width: 760px) 250px, (min-width: 1420px) 348px, 26vw" quality={95} alt="Blackout WoW" priority />
        </div>
        <h1 id="hero-title" data-hero-reveal>{c.title}{" "}<em>{c.accent}</em></h1>
        <div className={styles.rule} aria-hidden="true"><span /></div>
        <p className={styles.intro} data-hero-reveal>{copy.summary}<br/><span>{copy.detail.replace("V1–V10", "V1\u2060–\u2060V10")}</span></p>
        <div className={styles.actions} data-hero-reveal>
          <Link href={accessToken ? "/cuenta" : "/registro"} className="wc-button">{accessToken ? t("nav.account") : c.create}<ArrowRight size={19} aria-hidden="true" /></Link>
          <Link href="/como-conectarme" className="wc-button wc-button-ghost">{c.play}<ArrowRight size={20} aria-hidden="true" /></Link>
        </div>
        <a className={styles.discord} href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" data-hero-reveal><DiscordLogo size={27} weight="fill" aria-hidden="true" />{c.discord}<ArrowUpRight size={16} aria-hidden="true" /></a>
        <p className={styles.profile} data-hero-reveal>{c.realmProfile}</p>
      </div>
    </div>
    <a href="#reino" className={styles.explore}>{c.explore}<CaretDown size={18} aria-hidden="true" /></a>
    {hasVideo && <button className={styles.playback} type="button" aria-label={label} title={label} onClick={() => setFrozen(value => !value)}>
      <ControlIcon size={17} weight="fill" aria-hidden="true"/>
    </button>}
  </section>;
}
