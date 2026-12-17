"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { resolveAppLanguage } from "@/i18n/settings";
import { ArrowRight, ArrowUpRight, BookOpen, CaretDown, DiscordLogo } from "@phosphor-icons/react";
import { AmbientVideo } from "./WarcraftMotion";
import { warcraftCopy } from "@/lib/warcraft-copy";
import { steelHomeCopy } from "@/lib/steel-home-copy";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import styles from "./BlackoutHero.module.css";

export function BlackoutHero() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuth();
  const locale = resolveAppLanguage(i18n.language);
  const c = warcraftCopy[locale];
  const copy = steelHomeCopy[locale];

  return <section className={`${styles.hero} blackout-hero`} aria-labelledby="hero-title">
    <AmbientVideo className={styles.orc} src="/warcraft/blackout-orc.mp4" poster="/warcraft/blackout-orc-poster.webp" sizes="(max-width: 760px) 67vw, (min-width: 1240px) 716px, 58vw" priority />
    <div className={styles.shade} aria-hidden="true" />
    <div className={styles.layout}>
      <div className={styles.copy}>
        <div className={styles.emblem}>
          <Image className={styles.crest} src="/warcraft/crest.webp" width={1024} height={682} sizes="(max-width: 540px) 46vw, (max-width: 760px) 250px, (min-width: 1420px) 348px, 26vw" quality={95} alt="Blackout WoW" priority />
        </div>
        <h1 id="hero-title" data-hero-reveal>{c.title}{" "}<em>{c.accent}</em></h1>
        <p className={styles.profile} data-hero-reveal>{copy.summary}</p>
        <dl className={styles.facts} data-hero-reveal>
          {["255","T1–T35","V1–V10"].map((value,index)=>
            <div key={value}><dt>{copy.facts[index]}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className={styles.actions} data-hero-reveal>
          <Link href={accessToken ? "/cuenta" : "/registro"} className="wc-button">{accessToken ? t("nav.account") : c.create}<ArrowRight size={19} aria-hidden="true" /></Link>
          <Link href="/como-conectarme" className="wc-button wc-button-ghost"><BookOpen size={20} aria-hidden="true" />{c.play}</Link>
        </div>
        <a className={styles.discord} href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" data-hero-reveal><DiscordLogo size={27} weight="fill" aria-hidden="true" />{c.discord}<ArrowUpRight size={16} aria-hidden="true" /></a>
      </div>
    </div>
    <a href="#reino" className={styles.explore}>{c.explore}<CaretDown size={18} aria-hidden="true" /></a>
  </section>;
}
