"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, DiscordLogo, CaretDown } from "@phosphor-icons/react";
import { AmbientVideo } from "./WarcraftMotion";
import { warcraftCopy } from "@/lib/warcraft-copy";
import { steelHomeCopy } from "@/lib/steel-home-copy";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import styles from "./BlackoutHero.module.css";

/** The original film provides the entire hero scene; no separate portrait cutout. */
export function BlackoutHero() {
  const { i18n } = useTranslation();
  const c = warcraftCopy[i18n.language as keyof typeof warcraftCopy] ?? warcraftCopy.es;
  const copy = steelHomeCopy[i18n.language as keyof typeof steelHomeCopy] ?? steelHomeCopy.es;
  return <section className={`${styles.hero} blackout-hero`} aria-labelledby="hero-title">

    <AmbientVideo className={styles.orc} src="/warcraft/blackout-orc.mp4" poster="/warcraft/blackout-orc-poster.webp" priority />
    <div className={styles.shade} aria-hidden="true" />
    <div className={`${styles.layout} wc-wrap`}>
      <div className={styles.copy}>
        <Image className={styles.crest} src="/warcraft/crest.webp" width={1024} height={682} sizes="(max-width: 520px) 230px, (max-width: 760px) 270px, 310px" quality={85} alt="Blackout WoW" priority />
        <h1 id="hero-title" data-hero-reveal>{c.title}{" "}<em>{c.accent}</em></h1>
        <p className={styles.intro} data-hero-reveal>{copy.summary}<br/><span>{copy.detail.replace("V1–V10", "V1\u2060–\u2060V10")}</span></p>
        <div className={styles.actions} data-hero-reveal>
          <Link href="/registro" className="wc-button">{c.create}<ArrowRight size={20} aria-hidden="true" /></Link>
          <Link href="/como-conectarme" className="wc-button wc-button-ghost">{c.play}<ArrowRight size={20} aria-hidden="true" /></Link>
        </div>
        <a className={styles.discord} href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" data-hero-reveal><DiscordLogo size={27} weight="fill" aria-hidden="true" />{c.discord}<ArrowUpRight size={16} aria-hidden="true" /></a>
        <p className={styles.profile} data-hero-reveal><span aria-hidden="true">◆</span>{c.realmProfile}<span aria-hidden="true">◆</span></p>
      </div>
    </div>
    <a href="#reino" className={styles.explore}>{c.explore}<CaretDown size={18} aria-hidden="true" /></a>
  </section>;
}
