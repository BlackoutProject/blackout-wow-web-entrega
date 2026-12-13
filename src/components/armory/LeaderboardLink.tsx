"use client";
import Link from "next/link";
import { ArrowRight, Skull, Trophy } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { rankingCopy } from "@/lib/rankings/copy";
import styles from "./LeaderboardLink.module.css";

export function LeaderboardLink({ votes = false }: { votes?: boolean }) {
  const { i18n } = useTranslation(), c = rankingCopy[resolveAppLanguage(i18n.resolvedLanguage || i18n.language)];
  const link = <Link className={styles.link} href={`/armeria/clasificaciones?category=${votes ? "votes" : "creatures"}`}>
    <Trophy size={25} weight="duotone"/>
    <span>{votes ? `${c.categories.votes} · ${c.link}` : c.link}</span>
    <b>Top 10</b><ArrowRight size={18}/>
  </Link>;
  if (votes) return link;
  return <div className={styles.links}>
    {link}
    <Link href="/armeria/clasificaciones?category=bosses" className={styles.link}>
      <Skull size={25} weight="duotone"/><span>{c.categories.bosses}</span><ArrowRight size={18}/>
    </Link>
  </div>;
}
