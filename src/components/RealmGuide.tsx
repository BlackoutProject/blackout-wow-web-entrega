"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ArrowRight, Check, Copy, DiscordLogo, MagnifyingGlass, Shield, Skull, Sword, Terminal, UsersThree } from "@phosphor-icons/react";
import { resolveAppLanguage, supportedLngs, languageNames, type AppLanguage } from "@/i18n/settings";
import { worldBossEntries, worldBossName } from "@/lib/rankings/boss-catalog";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { realmGuideCopy } from "@/lib/realm-guide-copy";
import { classSpellsCopy } from "@/lib/class-spells-copy";
import { RealmCommands } from "./RealmCommands";
import { commandText } from "@/lib/realm-commands";
import { SiteShell } from "./SiteShell";
import styles from "./RealmGuide.module.css";

const modes = ["jefes", "equipo", "pvp", "comandos"];
const symbols = [Skull, Shield, Sword, Terminal];
const brackets = [1, 2, 3, 5];
const classes = (lang: AppLanguage) => [...classSpellsCopy[lang].classes, ...realmGuideCopy[lang].extra];

export function RealmGuide() {
  const {i18n} = useTranslation();
  const lang = resolveAppLanguage(i18n.language);
  const c = realmGuideCopy[lang];
  const cmd = commandText(lang);
  const [mode, setMode] = useState(0);
  const [search, setSearch] = useState("");
  const [boss, setBoss] = useState<number>(worldBossEntries[0]);
  const [tier, setTier] = useState(1);
  const [weapon, setWeapon] = useState(0);
  const [size, setSize] = useState(1);
  const [playerClass, setPlayerClass] = useState(-1);
  const [role, setRole] = useState(0);
  const [schedule, setSchedule] = useState(false);
  const [time, setTime] = useState("");
  const [messageLang, setMessageLang] = useState<AppLanguage>();
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState(false);
  const [invalidTime, setInvalidTime] = useState(false);
  const preview = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const read = () => setMode(Math.max(0, modes.indexOf(window.location.hash.slice(1))));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(""), 2600);
    return () => clearTimeout(timeout);
  }, [copied]);

  const needle = search.toLowerCase().trim().replace(/^#/, "");
  const entries = worldBossEntries.filter(id => String(id).includes(needle) || worldBossName(id).toLowerCase().includes(needle));
  const selected = entries.find(id => id === boss) ?? entries[0];
  const target = Math.min(tier + 1, 35);
  const arena = size + "v" + size;
  const output = messageLang ?? lang;
  const m = realmGuideCopy[output];
  const goal = mode === 0 ? (selected ? worldBossName(selected) : "") :
    mode === 1 ? "T" + target + (weapon ? " · " + m.weapon + " V" + weapon : "") : arena;
  const heading = m.goals[mode === 2 && size !== 1 ? 3 : mode];
  const identity = [classes(output)[playerClass], role ? m.roles[role] : ""].filter(Boolean).join(" · ");
  const date = schedule ? Date.parse(time) : NaN;
  const hasTime = Number.isFinite(date);
  const timestamp = hasTime ? "<t:" + Math.floor(date / 1000) + ":F>" : "";
  const text = goal ? [heading + " " + goal + ".", identity, timestamp, m.invite].filter(Boolean).join(" ") : "";
  const display = hasTime && !manual ? text.replace(timestamp, new Intl.DateTimeFormat(output, {
    dateStyle: "long", timeStyle: "short",
  }).format(date)) : text;
  const disabled = !goal || (schedule && (!hasTime || invalidTime));

  async function copy() {
    if (schedule && date <= Date.now()) {
      setInvalidTime(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setManual(false);
    } catch {
      setManual(true);
      if (preview.current) window.getSelection()?.selectAllChildren(preview.current);
    }
  }

  return <SiteShell>
    <div className={styles.guide}>
      <header className={styles.hero} data-scene={modes[mode]}>
        <span>Blackout · 255</span>
        <h1>{c.title}</h1>
        <p>{mode === 3 ? cmd("commandsIntro") : c.intro[mode]}</p>
      </header>
      <div className={styles.tabs} role="group" aria-label={c.title}>
        {[...c.tabs, cmd("commands")].map((label, index) => {
          const Icon = symbols[index];
          return <button type="button" key={index} aria-pressed={mode === index} onClick={() => {
            setMode(index);
            window.history.replaceState(window.history.state, "", "#" + modes[index]);
          }}><Icon size={24} weight="duotone" aria-hidden/>{label}</button>;
        })}
      </div>
      {mode === 3 ? <RealmCommands lang={lang}/> : <div className={styles.columns}>
        <section className={styles.card}>
          {mode === 0 && <>
            <div className={styles.row}><h2>{c.boss}</h2><span aria-live="polite">{entries.length} / {worldBossEntries.length}</span></div>
            <div className={styles.search}>
              <MagnifyingGlass size={20} aria-hidden/>
              <input type="search" value={search} maxLength={70} onChange={event => setSearch(event.target.value)} aria-label={c.search} placeholder={c.search} />
            </div>
            <div className={styles.list} key={needle} role="group" aria-label={c.boss}>
              {entries.map(id => <button key={id} type="button" aria-pressed={id === selected} onClick={() => setBoss(id)}>
                <span>{worldBossName(id)}<small>#{id}</small></span>{id === selected && <Check size={18} aria-hidden/>}
              </button>)}
              {!entries.length && <div role="status">{c.none} <button type="button" onClick={()=>setSearch("")}>{c.reset}</button></div>}
            </div>
            <details><summary>{c.tokens}</summary><p>{c.tokenInfo}</p><Link href="/servidor#sistemas">{c.see} →</Link></details>
          </>}
          {mode === 1 && <>
            <h2>{c.tier}</h2>
            <div className={styles.tier}>
              <button type="button" aria-label="−1" disabled={tier===1} onClick={()=>setTier(tier-1)}>−</button>
              <output htmlFor="guide-tier">T{tier}</output>
              <button type="button" aria-label="+1" disabled={tier===35} onClick={()=>setTier(tier+1)}>+</button>
            </div>
            <input id="guide-tier" type="range" min="1" max="35" step="1" value={tier} onChange={e=>setTier(Number(e.target.value))} aria-label={c.tier}/>
            <div className={styles.row}><span>T1</span><strong>{tier === 35 ? c.max : c.next} · T{target}</strong><span>T35</span></div>
            <label>{c.weapon}<select value={weapon} onChange={e=>setWeapon(Number(e.target.value))}>
              <option value="0">{c.choose}</option>
              {Array.from({length:10},(_,i)=><option value={i+1} key={i}>V{i+1}</option>)}
            </select></label>
            <div className={styles.group}>
              <h3>{c.equipment}</h3>
              <form action="/armeria" method="get" target="_blank" rel="noopener">
                <input name="search" required minLength={2} maxLength={12} pattern="[\p{L}\p{M}]{2,12}" placeholder={c.character} aria-label={c.character}/>
                <button type="submit">{c.armory} ↗</button>
              </form>
              <Link href="/servidor#progresion">{c.details} →</Link>
            </div>
          </>}
          {mode === 2 && <>
            <h2>{c.mode}</h2>
            <div className={styles.sizes} role="group" aria-label={c.mode}>
              {brackets.map(n => <button key={n} type="button" onClick={()=>setSize(n)} aria-pressed={size===n}>{n}v{n}</button>)}
            </div>
            <div className={styles.group}>
              <h3>{c.ranks}</h3><p>{c.rankInfo}</p>
              <Link href="/armeria/clasificaciones?category=pvp">{c.month} →</Link>
              <Link href="/armeria/clasificaciones?category=pvp&scope=total">{c.total} →</Link>
            </div>
          </>}
        </section>
        <section className={styles.card}>
          <h2><UsersThree size={27} aria-hidden weight="duotone"/>{c.ready}</h2>
          <div className={styles.fields}>
            <label>{c.classLabel}<select value={playerClass} onChange={e=>setPlayerClass(Number(e.target.value))}>
              <option value={-1}>{c.choose}</option>
              {classes(lang).map((name,i)=><option key={i} value={i}>{name}</option>)}
            </select></label>
            <label>{c.role}<select value={role} onChange={e=>setRole(Number(e.target.value))}>
              {c.roles.map((name,i)=><option key={i} value={i}>{name}</option>)}
            </select></label>
          </div>
          <label className={styles.check}><input type="checkbox" checked={schedule} onChange={e=>setSchedule(e.target.checked)}/>{c.when}</label>
          {schedule && <><label>{c.local}<input type="datetime-local" value={time} onChange={e=>{setTime(e.target.value); setInvalidTime(false);}}/></label>
            <p role="status">{invalidTime ? c.invalid : c.timeHint}</p></>}
          <div className={styles.message}>
            <div className={styles.row}><h3>{c.preview}</h3>
              <select aria-label={c.messageLang} value={output} onChange={e=>setMessageLang(resolveAppLanguage(e.target.value))}>
                {supportedLngs.map(code=><option key={code} value={code} aria-label={languageNames[code]}>{code.toUpperCase()}</option>)}
              </select>
            </div>
            <p ref={preview} aria-live="polite">{display || c.none}</p>
          </div>
          <div className={styles.actions}>
            <button type="button" disabled={disabled} onClick={copy} aria-live="polite">
              {text && copied===text ? <><Check size={20}/>{c.copied}</> : <><Copy size={20}/>{c.copy}</>}
            </button>
            <a href={DISCORD_INVITE_URL} rel="noopener noreferrer" target="_blank"><DiscordLogo size={22} weight="fill"/>{c.discord}</a>
          </div>
          <p role="status">{manual ? c.manual : c.hint}</p>
        </section>
      </div>}
      <nav className={styles.more} aria-label={c.title}>
        <Link href="/servidor#hechizos-custom">{c.spells}<ArrowRight/></Link>
        <Link href="/como-conectarme">{c.start}<ArrowRight/></Link>
      </nav>
    </div>
  </SiteShell>;
}
