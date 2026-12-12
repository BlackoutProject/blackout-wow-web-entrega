"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { recoveryCopy } from "@/lib/recovery-copy";
import { resolveAppLanguage, type AppLanguage } from "@/i18n/settings";
import styles from "./RecoveryPanel.module.css";

export function RecoveryPanel({ language, retry }: { language: AppLanguage; retry?: () => void }) {
  const { i18n } = useTranslation();
  const copy = recoveryCopy[resolveAppLanguage(i18n.resolvedLanguage || i18n.language || language)];
  return <section className={styles.panel} aria-labelledby="recovery-title">
    <div className={styles.emblem} aria-hidden="true">
      <Image src="/warcraft/crest.webp" width={1024} height={682} sizes="220px" quality={85} loading="eager" alt="" />
    </div>
    <p className={styles.kicker}>{retry ? "BLACKOUT-WOW" : "404 · BLACKOUT-WOW"}</p>
    <h1 id="recovery-title">{retry ? copy.error : copy.notFound}</h1>
    <p className={styles.description}>{retry ? copy.errorDescription : copy.notFoundDescription}</p>
    <div className={styles.actions}>
      {retry && <button className="wc-button" type="button" onClick={retry}>{copy.retry}<span aria-hidden="true">↻</span></button>}
      <Link href="/" className={`wc-button${retry ? " wc-button-ghost" : ""}`}><span aria-hidden="true">←</span>{copy.home}</Link>
      {!retry && <Link href="/servidor" className="wc-button wc-button-ghost">{copy.explore}<span aria-hidden="true">→</span></Link>}
    </div>
    <a className={styles.help} href="https://discord.gg/aH7cXcUUn4" target="_blank" rel="noopener noreferrer">{copy.help}<span aria-hidden="true">↗</span></a>
  </section>;
}
