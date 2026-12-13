"use client";

import { useState } from "react";
import { CaretDown, MagnifyingGlass, Skull } from "@phosphor-icons/react";
import { worldBossEntries, worldBossName } from "@/lib/rankings/boss-catalog";
import { rankingCopy } from "@/lib/rankings/copy";
import styles from "./WorldBossRoster.module.css";

const bosses = worldBossEntries.map(entry => ({ entry, name: worldBossName(entry) }));

export function WorldBossRoster({ language }: { language: keyof typeof rankingCopy }) {
  const c = rankingCopy[language];
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const search = query.trim().replace(/^#/, "").toLowerCase();
  const matches = search ? bosses.filter(boss => String(boss.entry).includes(search) ||
    boss.name.toLowerCase().includes(search)) : bosses;
  const visible = expanded || search ? matches : matches.slice(0, 6);
  return <section className={styles.roster} aria-labelledby="boss-catalog">
    <div className={styles.header}>
      <h3 id="boss-catalog">{c.catalog} <span aria-live="polite">{matches.length}</span></h3>
      <label><MagnifyingGlass size={18}/><input type="search" value={query} aria-label={c.searchBoss}
        placeholder={c.searchBoss} onChange={event => setQuery(event.target.value)}/></label>
    </div>
    <ul id="boss-list">{visible.map(({ entry, name }) => <li key={entry}>
      <Skull weight="duotone" size={23}/><div>{name}{!name.endsWith("#" + entry) && <small>#{entry}</small>}</div>
    </li>)}</ul>
    {!matches.length && <p role="status">{c.noBoss}</p>}
    {!search && <button type="button" aria-expanded={expanded} aria-controls="boss-list" onClick={() => setExpanded(!expanded)}>
      {expanded ? c.lessBoss : c.moreBoss}<CaretDown size={16}/>
    </button>}
  </section>;
}
