"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowLeft, MagnifyingGlass, Sword, Shield, Sparkle, Cube, Check, X, DiscordLogo, UserCircle, ArrowsClockwise } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage, type AppLanguage } from "@/i18n/settings";
import { apiJson } from "@/lib/api";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { armoryCopy, classColors, itemStatLabel } from "@/lib/armory/copy";
import type { ArmoryListing, ArmoryProfile } from "@/lib/armory/types";
import { isClassAllowed, type DonorCatalogData, type DonorItem, donorCategories, type DonorCategory } from "@/lib/donor/catalog";
import { accountCharacters, compareItems, itemSlots, matchesCharacter, outfitEquipment, tryAppearance, tryOutfit, type FittingPiece, type CharacterChoice } from "@/lib/donor/showroom";
import { equipmentTotals } from "@/lib/armory/protocol";
import { atelierCopy } from "@/lib/donor/atelier-copy";
import { donorCopy } from "@/lib/donor/copy";
import { showroomCopy } from "@/lib/donor/showroom-copy";
import { ItemIcon } from "@/components/armory/ItemIcon";
import { ItemAttributes } from "@/components/armory/ItemAttributes";
import styles from "./DonorShowroom.module.css";

const CharacterViewer = dynamic(() => import("@/components/armory/CharacterViewer"), { ssr: false });
const visibleSlots = new Set([0,2,3,4,5,6,7,8,9,14,15,16,17,18]);
const gearCopy = {
  es: { catalog: "Piezas Donor equipadas en el reino", intro: "Elige un personaje y combina piezas para comparar sus atributos.", title: "Tu combinación", reset: "Restaurar equipo", action: "Probar atributos", hint: "Añade una pieza para ver cómo cambian los atributos base de tu equipo.", note: "Solo se suman los atributos base disponibles. Tu personaje no cambia en el juego." },
  en: { catalog: "Donor gear equipped in the realm", intro: "Choose a character and combine items to compare their stats.", title: "Your loadout", reset: "Restore gear", action: "Try stats", hint: "Add an item to see how your equipment’s base stats change.", note: "Only available base stats are counted. Your character stays unchanged in game." },
  pt: { catalog: "Peças Donor equipadas no reino", intro: "Escolha um personagem e combine peças para comparar seus atributos.", title: "Sua combinação", reset: "Restaurar equipamento", action: "Testar atributos", hint: "Adicione uma peça para ver como os atributos básicos do equipamento mudam.", note: "Somente os atributos básicos disponíveis são somados. Seu personagem não muda no jogo." },
};

function GearTrial({profile, fitting, language}: {profile: ArmoryProfile; fitting: FittingPiece[]; language: AppLanguage}) {
  const c = gearCopy[language], a = armoryCopy[language];
  const before = equipmentTotals(profile.equipment), after = equipmentTotals(outfitEquipment(profile, fitting));
  const base = new Map(before.stats), trial = new Map(after.stats);
  const rows = [...new Set([...base.keys(), ...trial.keys()])].map(id => ({
    id, name: itemStatLabel(id, language), value: trial.get(id) ?? 0, delta: (trial.get(id) ?? 0) - (base.get(id) ?? 0),
  }));
  if (before.armor || after.armor) rows.unshift({id: -1, name: a.statLabels.armor, value: after.armor, delta: after.armor - before.armor});
  rows.sort((a,b) => Number(!!b.delta) - Number(!!a.delta));
  return <section className={styles.trial} aria-label={c.title}>
    <p role="status">{fitting.length ? c.note : c.hint}</p>
    <dl>{rows.map(row => <div key={row.id}><dt>{row.name}</dt>
      <dd>{row.value.toLocaleString(language)}{row.delta !== 0 && <span className={row.delta > 0 ? styles.gain : styles.loss}>
        {row.delta.toLocaleString(language, {signDisplay:"always"})}</span>}</dd>
    </div>)}</dl>
  </section>;
}
const shortName = (name: string | null) => (name ?? "—").replace(/^Blackout-WoW\s+(?:Donor\s+)?/i, "");
async function publicJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

function CharacterPicker({ accessToken, language, selected, onSelect }: { accessToken?: string; language: AppLanguage; selected: CharacterChoice | null; onSelect: (choice: CharacterChoice | null) => void }) {
  const c = showroomCopy[language], a = armoryCopy[language];
  const [query, setQuery] = useState(!accessToken ? selected?.name ?? "" : "");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ choices: CharacterChoice[]; more: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const autoPicked = useRef(false);
  const valid = accessToken || !query || /^\p{L}{2,12}$/u.test(query);
  useEffect(() => {
    if (!valid) { setLoading(false); setResult(null); return; }
    const controller = new AbortController();
    setLoading(true); setFailed(false);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          let choices: CharacterChoice[], more = false;
          if (accessToken) choices = accountCharacters(await apiJson<unknown>("/api/v1/me/characters", { token: accessToken, signal: controller.signal }));
          else {
            const listing = await publicJson<ArmoryListing>(`/api/armory?search=${encodeURIComponent(query)}&page=${page}`, controller.signal);
            choices = listing.results.map(({id,name,level}) => ({id,name,level}));
            more = page * listing.pageSize < listing.matches;
          }
          if (!controller.signal.aborted) {
            setResult({ choices, more });
            if (accessToken && !autoPicked.current && choices.length) { autoPicked.current = true; onSelect(choices[0]); }
          }
        } catch { if (!controller.signal.aborted) { setFailed(true); setResult(null); } }
        finally { if (!controller.signal.aborted) setLoading(false); }
      })();
    }, accessToken ? 0 : 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [accessToken, query, page, retry, valid, onSelect]);
  return <div className={styles.picker}>
    {!accessToken && <label>{c.publicSearch}<input type="search" value={query} maxLength={12} placeholder={a.placeholder} onChange={event => { setQuery(event.target.value.trim()); setPage(1); }}/></label>}
    {!valid && <p role="status">{a.invalid}</p>}
    <label>{c.choose}<select value={selected?.id ?? ""} disabled={loading || failed || !valid} onChange={event => onSelect(result?.choices.find(choice => choice.id === Number(event.target.value)) ?? null)}>
      <option value="">{c.chooseEmpty}</option>
      {selected && !result?.choices.some(choice => choice.id === selected.id) && <option value={selected.id}>{selected.name} · {a.level} {selected.level}</option>}
      {result?.choices.map(choice => <option key={choice.id} value={choice.id}>{choice.name} · {a.level} {choice.level}</option>)}
    </select></label>
    <p className={styles.muted} role="status">{loading ? a.loading : failed ? (accessToken ? c.characterError : a.unavailableBody) : !result?.choices.length && valid ? (accessToken ? c.noCharacters : a.empty) : c.chooseHint}</p>
    {failed && <button className={styles.button} onClick={() => setRetry(value => value + 1)}>{a.retry}</button>}
    {!accessToken && result && !loading && (page > 1 || result.more) && <div className={styles.pager}><button disabled={page === 1} onClick={() => setPage(value => value - 1)}>{a.previous}</button><span>{a.page} {page}</span><button disabled={!result.more} onClick={() => setPage(value => value + 1)}>{a.next}</button></div>}
  </div>;
}

export function DonorShowroom({ catalog, accessToken, previewCharacter }: { catalog: DonorCatalogData; accessToken?: string; previewCharacter?: CharacterChoice }) {
  const { i18n } = useTranslation();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const c = showroomCopy[language], a = armoryCopy[language], d = atelierCopy[language], dc = donorCopy[language];
  const [choice, setChoice] = useState<CharacterChoice | null>(previewCharacter ?? null);
  const [loaded, setLoaded] = useState<{profile: ArmoryProfile; language: AppLanguage} | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [filterSlot, setFilterSlot] = useState(-1);
  const [page, setPage] = useState(1);
  const [candidate, setCandidate] = useState<DonorItem | null>(previewCharacter ? null : catalog.items[0] ?? null);
  const [category, setCategory] = useState<DonorCategory | "all">("all");
  const [classFilter, setClassFilter] = useState(-1);
  const [detailView, setDetailView] = useState<"attributes"|"compare">("attributes");
  const [fitting, setFitting] = useState<FittingPiece[]>([]);
  const [targetSlot, setTargetSlot] = useState(-1);
  const details = useRef<HTMLDivElement>(null);
  const profile = loaded?.language === language && loaded.profile.character.id === choice?.id ? loaded.profile : null;
  const choose = useCallback((next: CharacterChoice | null) => {
    setChoice(next); setLoaded(null); setCandidate(null); setTargetSlot(-1); setFitting([]); setProfileError(false); setPage(1); setCategory("all"); setFilterSlot(-1); setQuery("");
  }, []);
  useEffect(() => {
    if (!choice) return;
    const controller = new AbortController();
    setProfileError(false);
    void publicJson<ArmoryProfile>(`/api/armory/new/${choice.id}?lang=${language}`, controller.signal).then(result => {
      if (result.character.source !== "new" || result.character.id !== choice.id || result.character.name !== choice.name) throw new Error("character_mismatch");
      if (!controller.signal.aborted) {
        setLoaded({profile: result, language});
        setCandidate(previous => previous && matchesCharacter(previous, result.character) ? previous : catalog.items.find(item => matchesCharacter(item, result.character) && itemSlots(item).length > 0) ?? null);
        setFitting([]);
      }
    }).catch(() => { if (!controller.signal.aborted) { setLoaded(null); setProfileError(true); } });
    return () => controller.abort();
  }, [choice, language, retry, catalog]);
  const available = useMemo(() => catalog.items.filter(item => profile ? matchesCharacter(item, profile.character) : classFilter < 0 || isClassAllowed(item.allowableClass, classFilter)), [catalog, profile, classFilter]);
  const filtered = useMemo(() => available.filter(item => (category === "all" || item.category === category) && (filterSlot < 0 || itemSlots(item).includes(filterSlot)) && ((item.name ?? "") + " " + item.entry).toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())), [available, category, filterSlot, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 24)), currentPage = Math.min(page, pages);
  const shown = filtered.slice((currentPage - 1) * 24, currentPage * 24);
  const selectedSlot = candidate && itemSlots(candidate).includes(targetSlot) ? targetSlot : candidate ? itemSlots(candidate)[0] ?? -1 : -1;
  const equipped = profile?.equipment.find(item => item.slot === selectedSlot);
  const comparison = candidate ? compareItems(equipped, candidate) : null;
  const trial = useMemo(() => profile && candidate ? tryAppearance(profile, candidate, selectedSlot) : null, [profile, candidate, selectedSlot]);
  // Keep the original gear available to the viewer for missing cosmetic assets.
  const appearance = useMemo(() => profile && fitting.length
    ? tryOutfit({ ...profile, transmogs: null }, fitting) : profile?.appearance, [profile, fitting]);
  const transmogs = profile?.transmogs?.filter(change => !fitting.some(piece => piece.slot === change.slot));
  const trying = !!candidate && fitting.some(piece => piece.slot === selectedSlot && piece.item.entry === candidate.entry);
  const statsOnly = profile ? !profile.appearance : !!catalog.equippedOnly;
  const g = gearCopy[language];
  const canTry = !!profile && !!candidate && selectedSlot >= 0 && matchesCharacter(candidate,profile.character) && (statsOnly || !!trial);
  const toggleTrial = () => { if (!canTry || !candidate) return; setFitting(previous => [...previous.filter(piece => piece.slot !== selectedSlot), ...(trying ? [] : [{item:candidate,slot:selectedSlot}])]); };
  const number = (value: number) => value.toLocaleString(language, { maximumFractionDigits: 2 });
  const selectItem = (item: DonorItem) => {
    setCandidate(item); setTargetSlot(itemSlots(item).includes(filterSlot) ? filterSlot : itemSlots(item)[0] ?? -1);
    if (matchMedia("(max-width: 700px)").matches) details.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  };
  return <section id="donor" className={styles.showroom} aria-labelledby="showroom-title">
    <nav className={styles.breadcrumb} aria-label="Showroom"><Link href="/cuenta">{d.home}</Link><span>/</span><span>Showroom Donor</span></nav>
    <header className={styles.heading}><div><p className={styles.kicker}><Sword size={16}/> BLACKOUT · {d.collection}</p><h1 id="showroom-title">{d.title} <em>{d.accent}</em></h1><p>{statsOnly ? g.intro : d.intro}</p></div><a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={styles.headerContact}><DiscordLogo size={19}/>{d.discord}<ArrowUpRight size={16}/></a></header>
    {!accessToken && <p className={styles.preview}><Sparkle size={13}/>{c.preview}</p>}
    <div className={styles.pickerBar}><span className={styles.pickerIcon} aria-hidden="true"><UserCircle size={30}/></span><CharacterPicker accessToken={accessToken} language={language} selected={choice} onSelect={choose}/></div>
    {choice && !profile && <div className={styles.notice} role="status">{profileError ? c.profileError : a.loading}{profileError && <button className={styles.button} onClick={() => setRetry(value => value + 1)}>{a.retry}</button>}</div>}
    <div className={styles.workbench}>
      <div className={styles.catalog} id="donor-catalog">
        <div className={styles.panelHeading}><h2><Sword size={18}/>{d.catalog}</h2><span aria-live="polite">{filtered.length}</span></div>
        <div className={styles.searchBox}><MagnifyingGlass size={16}/><input aria-label={c.search} type="search" value={query} onChange={event => {setQuery(event.target.value);setPage(1);}} placeholder={dc.placeholder}/></div>
        <div className={styles.categories} role="group" aria-label={d.category}><button aria-pressed={category === "all"} onClick={() => {setCategory("all");setPage(1);}}>{d.all}</button>{donorCategories.filter(group=>available.some(item=>item.category===group)).map(group=><button key={group} aria-pressed={category === group} onClick={() => {setCategory(group);setFilterSlot(-1);setPage(1);}}>{dc.categories[group]}</button>)}</div>
        <div className={styles.filters}>
          {!profile && <label>{dc.class}<select value={classFilter} onChange={event=>{setClassFilter(Number(event.target.value));setPage(1);}}><option value={-1}>{c.allClasses}</option>{Object.entries(a.classes).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
          <label>{c.slot}<select value={filterSlot} onChange={event=>{setFilterSlot(Number(event.target.value));setPage(1);}}><option value={-1}>{d.all}</option>{a.slots.map((slot,index)=><option key={index} value={index}>{slot}</option>)}</select></label>
        </div>
        <div className={styles.grid}>{shown.map(item=><button key={item.entry} className={styles.card} aria-pressed={candidate?.entry === item.entry} onClick={()=>selectItem(item)}><ItemIcon displayId={item.displayId} size={40}/><span><strong>{shortName(item.name)}</strong><small>{itemSlots(item).length ? a.slots[itemSlots(item)[0]] : dc.categories[item.category]} · {a.level} {item.requiredLevel ?? "—"}</small></span>{candidate?.entry === item.entry ? <Check className={styles.cardArrow} size={15}/> : <span className={styles.cardArrow}>›</span>}</button>)}</div>
        {!shown.length && <div className={styles.emptySearch}><MagnifyingGlass size={25}/><p>{c.empty}</p><small>{d.noResult}</small><button className={styles.button} onClick={()=>{setQuery("");setCategory("all");setFilterSlot(-1);setClassFilter(-1);setPage(1);}}>{d.clear}</button></div>}
        <div className={styles.catalogFooter}>{pages>1 ? <div className={styles.pager}><button aria-label={a.previous} disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>←</button><span>{currentPage} / {pages}</span><button aria-label={a.next} disabled={currentPage===pages} onClick={()=>setPage(currentPage+1)}>→</button></div> : <span>{filtered.length} {filtered.length === 1 ? ({es:"objeto",en:"item",pt:"item"}[language]) : c.count}</span>}<small>{profile ? c.compatible : c.all}</small></div>
      </div>
      <div className={styles.model}>
        <div className={styles.panelHeading}><h2><Cube size={18}/>{statsOnly ? g.title : d.preview}</h2><span className={styles.liveDot} aria-hidden="true"/></div>
        {profile ? <><div className={styles.character}><span className={styles.kicker}>{a.level} {profile.character.level} · {a.races[profile.character.race] ?? `${c.unknownRace} ${profile.character.race}`}</span><h2 style={{color:classColors[profile.character.classId]}}>{profile.character.name}</h2><p>{a.classes[profile.character.classId]}<span>·</span><Link href={`/armeria/personaje/new/${profile.character.id}`}>{a.inspect}<ArrowUpRight size={12}/></Link></p></div>{statsOnly ? <GearTrial profile={profile} fitting={fitting} language={language}/> : <CharacterViewer showroom transmogs={transmogs} appearance={appearance} name={profile.character.name} language={language} appearanceNote={fitting.length ? `${fitting.length} ${fitting.length === 1 ? d.fittingOne : d.fitting} · ${d.visual}` : c.actual}/>}
          {fitting.length>0 && <div className={styles.fitting}><div>{fitting.map(piece=><button key={piece.slot} onClick={()=>setFitting(previous=>previous.filter(value=>value.slot!==piece.slot))} aria-label={`${d.remove}: ${shortName(piece.item.name)} · ${a.slots[piece.slot]}`} title={`${a.slots[piece.slot]} · ${shortName(piece.item.name)}`}>{statsOnly ? a.slots[piece.slot] : <ItemIcon displayId={piece.item.displayId} size={28}/>}<X size={12}/></button>)}</div><button className={styles.restore} onClick={()=>setFitting([])}><ArrowsClockwise size={14}/>{statsOnly ? g.reset : d.reset}</button></div>}
        </> : <div className={styles.placeholder}><Image src="/warcraft/crest.webp" width={200} height={133} alt=""/><h3>{d.emptyTitle}</h3><p>{statsOnly ? c.chooseHint : d.chooseModel}</p><ol>{d.steps.map((step,index)=><li key={step}><span>{index+1}</span>{step}</li>)}</ol></div>}
      </div>
      <div className={styles.details} ref={details}>
        <div className={styles.panelHeading}><h2><Shield size={18}/>{d.inspect}</h2><span>{candidate ? `#${candidate.entry}` : "DONOR"}</span></div>
        {!candidate ? <div className={styles.placeholder}><Shield size={44}/><h3>{a.gear}</h3><p>{c.select}</p></div> : <>
          <div className={styles.itemHeading}><ItemIcon displayId={candidate.displayId} size={56}/><div><span className={styles.rarity}>{dc.quality[candidate.quality ?? 4]} · {dc.categories[candidate.category]}</span><h3>{shortName(candidate.name)}</h3></div></div>
          <div className={styles.detailTabs} role="group" aria-label={d.inspect}><button aria-pressed={detailView==="attributes"} onClick={()=>setDetailView("attributes")}>{d.attributes}</button><button aria-pressed={detailView==="compare"} onClick={()=>setDetailView("compare")}>{d.compare}</button></div>
          <div className={styles.detailBody}>
            {detailView === "attributes" ? <><ItemAttributes item={candidate} language={language}/><p className={styles.requirements}><strong>{c.classes}:</strong> {candidate.allowableClass===-1?c.allClasses:Object.entries(a.classes).filter(([id])=>isClassAllowed(candidate.allowableClass,Number(id))).map(([,name])=>name).join(", ")}<br/><strong>{c.races}:</strong> {candidate.allowableRace===-1?c.allRaces:Array.from({length:32},(_,i)=>i+1).filter(id=>(candidate.allowableRace & (1 << (id-1)))!==0).map(id=>a.races[id]??`${c.unknownRace} ${id}`).join(", ")}</p>{candidate.containerSlots>0 && <p>{c.bags}: {candidate.containerSlots}</p>}{candidate.effects.length>0 && <div className={styles.effects}><h4>{c.effects}</h4><p>{candidate.effects.map(effect=>`${c.effect} #${effect.id}`).join(" · ")}</p><p className={styles.muted}>{c.effectNote}</p></div>}</>
            : selectedSlot<0 ? <p className={styles.notice}>{c.noSlot}</p> : !profile ? <p className={styles.notice}>{c.needCharacter}</p> : <div className={styles.comparison}><p className={styles.equipped}><ItemIcon displayId={equipped?.displayId} size={36}/><span><small>{c.current}</small>{equipped?shortName(equipped.name):a.emptySlot}</span></p>{comparison===null ? <p className={styles.notice}>{c.cannotCompare}</p> : comparison.length ? <div className={styles.tableWrap}><table><caption className={styles.srOnly}>{a.baseStats}</caption><thead><tr><th scope="col">{d.attributes}</th><th scope="col">{c.current}</th><th scope="col">{c.candidate}</th><th scope="col">Δ</th></tr></thead><tbody>{comparison.map(row=><tr key={row.key}><th scope="row">{row.statType===undefined ? row.key==="armor"?a.statLabels.armor:"DPS" : itemStatLabel(row.statType,language)}</th><td>{number(row.current)}</td><td>{number(row.candidate)}</td><td className={row.delta>0?styles.gain:row.delta<0?styles.loss:styles.neutral}>{row.delta>0?"+":""}{number(row.delta)}</td></tr>)}</tbody></table></div>:<p>{c.emptyStats}</p>}<p className={styles.muted}>{c.compareNote}</p></div>}
          </div>
          <div className={styles.itemActions}>
            {selectedSlot>=0 && <label>{c.compare}<select value={selectedSlot} onChange={event=>setTargetSlot(Number(event.target.value))}>{itemSlots(candidate).map(slot=><option key={slot} value={slot}>{a.slots[slot]}</option>)}</select></label>}
            {(statsOnly && selectedSlot>=0) || visibleSlots.has(selectedSlot) ? <button className={styles.primary} disabled={!canTry} aria-pressed={trying} onClick={toggleTrial}>{trying?<Check size={18}/>:<Cube size={18}/>} {trying?d.remove:statsOnly?g.action:d.try}</button> : <p className={styles.muted}>{selectedSlot<0?c.noSlot:c.noVisible}</p>}
            {!profile && selectedSlot>=0 && <p className={styles.muted}>{c.needCharacter}</p>}
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={styles.itemContact}><DiscordLogo size={15}/>{d.contactItem}<ArrowUpRight size={13}/></a>
          </div>
          <a className={styles.mobileBack} href="#donor-catalog"><ArrowLeft size={14}/>{d.back}</a>
        </>}
      </div>
    </div>
    <p className={styles.requirementNote}><Shield size={14}/>{c.requirements}</p>
    <section className={styles.donate}><div className={styles.discordEmblem} aria-hidden="true"><DiscordLogo size={35} weight="duotone"/></div><div><p className={styles.kicker}>{d.support}</p><h2>{d.donate}</h2><p>{d.donateBody}</p></div><a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{d.discord}<ArrowUpRight size={18} aria-hidden="true"/></a></section>
    <p className={styles.updated}>{catalog.equippedOnly ? g.catalog : c.updated} · <time dateTime={catalog.exportedAt}>{new Date(catalog.exportedAt).toLocaleDateString(language,{timeZone:"UTC"})}</time></p>
  </section>;
}
