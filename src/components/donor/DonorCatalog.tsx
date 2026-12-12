"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Check, Coins, Crown, Diamond, LockKey, MagnifyingGlass, Shield, Sparkle, Sword, X } from "@phosphor-icons/react";
import { resolveAppLanguage } from "@/i18n/settings";
import { armoryCopy, itemStatLabel } from "@/lib/armory/copy";
import { donorCopy } from "@/lib/donor/copy";
import { donorCategories, isClassAllowed, type DonorCatalogData, type DonorCategory, type DonorItem } from "@/lib/donor/catalog";
import { storeShowcaseCopy } from "@/lib/store-showcase-copy";
import { useDialogFocus } from "@/lib/use-dialog-focus";
import { ItemIcon } from "@/components/armory/ItemIcon";
import { ItemAttributes } from "@/components/armory/ItemAttributes";
import styles from "./DonorCatalog.module.css";

const PAGE_SIZE = 24;
const shortName = (item: DonorItem) => (item.name || `#${item.entry}`).replace(/^Blackout-WoW Donor /, "");
const categoryIcons = { gear: Shield, weapons: Sword, relics: Diamond, mounts: Sparkle, bags: Diamond, tokens: Coins, other: Diamond };

export function DonorCatalog({ catalog }: { catalog: DonorCatalogData }) {
  const { i18n } = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const c = donorCopy[language], a = armoryCopy[language], vip = storeShowcaseCopy[language];
  const number = (n: number) => n.toLocaleString(language, { maximumFractionDigits: 2 });
  const [query, setQuery] = useState(""), [classId, setClassId] = useState(0), [category, setCategory] = useState<DonorCategory | "all">("all"), [page, setPage] = useState(1);
  const [selected, setSelected] = useState<DonorItem | null>(null);
  const panel = useRef<HTMLDivElement>(null), results = useRef<HTMLDivElement>(null);
  useDialogFocus(!!selected, panel, () => setSelected(null));
  const matching = useMemo(() => catalog.items.filter(item => (!classId || isClassAllowed(item.allowableClass, classId)) && (!query.trim() || `${item.name} ${item.entry}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))), [catalog, classId, query]);
  const filtered = matching.filter(item => category === "all" || item.category === category);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const classNames = (item: DonorItem) => item.allowableClass === -1 ? c.allClasses : Object.entries(a.classes).filter(([id]) => isClassAllowed(item.allowableClass, Number(id))).map(([,name]) => name).join(" · ");
  const slot = (item: DonorItem) => (c.inventory as Record<number, string>)[item.inventoryType] || c.categories[item.category];
  function reset() { setQuery(""); setClassId(0); setCategory("all"); setPage(1); }
  function changePage(next: number) { setPage(next); results.current?.scrollIntoView({ block: "start", behavior: "instant" }); }

  return <section className={styles.page} id="donor" aria-labelledby="donor-title">
    <div className={styles.preview}><LockKey size={14}/>{c.preview}</div>
    <header className={styles.hero}><div><p className={styles.eyebrow}>{c.account}</p><h1 id="donor-title">{c.title}</h1><p>{c.intro}</p></div><aside className={styles.exchange}><Coins size={27} weight="duotone"/><div><span>{c.currency}</span><strong>{c.exchange}</strong></div></aside></header>
    <section className={styles.plans} aria-label={c.plans}>
      {[false,true].map(plus => <article key={String(plus)} className={`${styles.plan} ${plus ? styles.plus : ""}`}>
        <div className={styles.planHeading}><Crown size={30} weight="duotone"/><div><h2>VIP {plus && <em>PLUS</em>}</h2><p>{c.permanent}</p></div><div className={styles.planPrice}><strong>{plus ? 150 : 50}</strong><span>{c.points}</span></div></div>
        <p className={styles.planIntro}>{plus ? c.includes : vip.vipIntro}</p>
        <ul>{(plus ? [vip.mall, vip.gear, vip.weapons, vip.keys] : [vip.instance, `${vip.vipMenu} .vip · ${vip.vipBuff} .vbuff`, vip.vipItems, vip.bags]).map(text => <li key={text}><Check size={15}/>{text}</li>)}</ul>
        <p className={styles.planFoot}>{plus ? vip.mallText : vip.instanceText}</p>
      </article>)}
    </section>
    <div className={styles.notice}><LockKey size={19}/><p>{c.notice}</p></div>
    <div className={styles.catalogHeading}><div><p className={styles.eyebrow}>BLACKOUT COLLECTION</p><h2>{c.catalog}</h2></div><span>{number(catalog.items.length)} {c.items}</span></div>
    <div className={styles.catalog}>
      <nav className={styles.categories} aria-label={c.catalog}>
        <button type="button" aria-pressed={category === "all"} onClick={() => { setCategory("all"); setPage(1); }}><Diamond size={19}/><span>{c.all}</span><small>{matching.length}</small></button>
        {donorCategories.filter(key => catalog.items.some(item => item.category === key)).map(key => { const Icon = categoryIcons[key]; return <button type="button" key={key} aria-pressed={category === key} onClick={() => { setCategory(key); setPage(1); }}><Icon size={19}/><span>{c.categories[key]}</span><small>{matching.filter(item => item.category === key).length}</small></button>; })}
        <p className={styles.fair}>{vip.fairText}</p>
      </nav>
      <div className={styles.results} ref={results}>
        <div className={styles.filters}>
          <label className={styles.search}><span>{c.search}</span><div><MagnifyingGlass size={20}/><input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder={c.placeholder} maxLength={100}/></div></label>
          <label className={styles.classFilter}><span>{c.class}</span><select value={classId} onChange={event => { setClassId(Number(event.target.value)); setPage(1); }}><option value={0}>{c.allClasses}</option>{Object.entries(a.classes).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        </div>
        <div className={styles.resultCount}><p aria-live="polite">{number(filtered.length)} {c.items}{classId ? ` · ${a.classes[classId]}` : ""}</p>{(query || classId || category !== "all") ? <button type="button" onClick={reset}>{c.clear}<X size={14}/></button> : null}</div>
        {category === "mounts" && <p className={styles.bundle}>{c.mountPack}</p>}
        {filtered.length ? <div className={styles.grid}>{filtered.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE).map(item => <article className={styles.card} key={item.entry} data-quality={item.quality}>
          <div className={styles.cardTop}><ItemIcon displayId={item.displayId} size={48}/><div><span className={styles.quality}>{c.quality[item.quality ?? 1]}</span><small>{slot(item)}</small></div></div>
          <h3>{shortName(item)}</h3><p className={styles.itemClasses}>{classNames(item)}</p>
          <div className={styles.highlights}>{item.stats.slice(0,2).map((stat,index) => <p key={index}><span>{itemStatLabel(stat.type, language)}</span><strong>{stat.value > 0 ? "+" : ""}{number(stat.value)}</strong></p>)}{item.containerSlots > 0 && <p><span>{c.capacity}</span><strong>{item.containerSlots} {c.slots}</strong></p>}{item.stats.length === 0 && <p><span>{a.requiredLevel}</span><strong>{item.requiredLevel}</strong></p>}</div>
          <footer><span className={styles.price}>{item.price === null ? <small>{c.pending}</small> : <><Coins size={16}/><strong>{item.price}</strong><small>{c.points}</small></>}</span><button type="button" onClick={() => setSelected(item)} aria-label={`${c.details}: ${shortName(item)}`}><ArrowRight size={20}/></button></footer>
        </article>)}</div> : <div className={styles.empty}><MagnifyingGlass size={32}/><h3>{c.empty}</h3><p>{c.emptyBody}</p><button type="button" onClick={reset}>{c.clear}</button></div>}
        <nav className={styles.pagination} aria-label={c.page}><button type="button" disabled={page <= 1} onClick={() => changePage(page-1)}><ArrowLeft size={17}/>{c.previous}</button><span>{c.page} {page} / {pages}</span><button type="button" disabled={page >= pages} onClick={() => changePage(page+1)}>{c.next}<ArrowRight size={17}/></button></nav>
      </div>
    </div>
    <p className={styles.exported}>{c.exported}: <time dateTime={catalog.exportedAt}>{new Date(catalog.exportedAt).toLocaleString(language, { timeZone: "UTC" })} UTC</time></p>
    {selected && createPortal(<div className={styles.overlay} onClick={event => { if (event.target === event.currentTarget) setSelected(null); }}><div ref={panel} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="donor-item-title">
      <button type="button" className={styles.close} aria-label={c.close} onClick={() => setSelected(null)}><X size={22}/></button>
      <header className={styles.dialogHeading}><ItemIcon displayId={selected.displayId} size={64}/><div><p>{c.quality[selected.quality ?? 1]} · {slot(selected)}</p><h2 id="donor-item-title">{shortName(selected)}</h2></div></header>
      <p className={styles.compatible}><strong>{c.compatible}</strong>{classNames(selected)}</p>
      {selected.containerSlots > 0 && <p className={styles.bundle}>{selected.containerSlots} {c.slots}</p>}
      <ItemAttributes item={selected} language={language}/>
      {selected.effects.length > 0 && <p className={styles.effectNote}>{c.effects}</p>}
      <footer className={styles.dialogFooter}><div className={styles.price}>{selected.price === null ? c.pending : <><Coins size={20}/><strong>{selected.price}</strong> {c.points}</>}</div><button type="button" disabled><LockKey size={16}/>{c.unavailable}</button></footer>
    </div></div>, document.body)}
  </section>;
}
