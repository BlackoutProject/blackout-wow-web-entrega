"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowLeft, MagnifyingGlass, Sword, Shield, Cube, Check, X, DiscordLogo, UserCircle, ArrowsClockwise } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage, type AppLanguage } from "@/i18n/settings";
import { characterName } from "@/lib/donor/roster";
import { accountSignal } from "@/lib/session-renewal";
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
const isVisual = (item: DonorItem, slot: number) => !!item.displayId && item.inventoryType !== 28 && visibleSlots.has(slot);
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
  const response = await fetch(url, { signal: accountSignal(20000, signal), cache: "no-store" });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

const roomCopy = {
  es: { mine: "Mis personajes de Blackout", lookup: "Buscar en la Armería", find: "Ver en 3D", example: "Nombre exacto", public: "Vista pública", missing: "Este personaje aún no tiene un modelo disponible. Puedes comparar los atributos del equipo.", noAccount: "No encontramos personajes de esta cuenta en el reino actual.", catalog: "Catálogo", gear: "Equipo actual", guide: "Prueba piezas y compara atributos sin cambiar tu equipo en el juego.", noMatch: "No encontramos ese nombre en Blackout.", stats: "Atributos del conjunto", name: "Personaje" },
  en: { mine: "My Blackout characters", lookup: "Search the Armory", find: "View in 3D", example: "Exact name", public: "Public preview", missing: "This character has no model available yet. You can still compare gear stats.", noAccount: "We couldn’t find any characters for this account on the current realm.", catalog: "Catalog", gear: "Current gear", guide: "Try on items and compare stats without changing your in-game gear.", noMatch: "No character with this name was found on Blackout.", stats: "Loadout stats", name: "Character" },
  pt: { mine: "Meus personagens de Blackout", lookup: "Buscar no Arsenal", find: "Ver em 3D", example: "Nome exato", public: "Prévia pública", missing: "Este personagem ainda não tem um modelo disponível. Você pode comparar os atributos dos itens.", noAccount: "Não encontramos personagens desta conta no reino atual.", catalog: "Catálogo", gear: "Equipamento atual", guide: "Experimente itens e compare atributos sem alterar seu equipamento no jogo.", noMatch: "Não encontramos esse nome em Blackout.", stats: "Atributos do conjunto", name: "Personagem" },
};
type Selected = CharacterChoice & { preview?: boolean };
function CharacterPicker({ accessToken, language, selected, onSelect }: {
  accessToken: string; language: AppLanguage; selected: Selected | null; onSelect: (choice: Selected) => void;
}) {
  const c = showroomCopy[language], a = armoryCopy[language], t = roomCopy[language];
  const [choices, setChoices] = useState<CharacterChoice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<"searching"|"invalid"|"missing"|"error"|null>(null);
  const manual = useRef(false);
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => () => lookup.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    void fetch("/api/donor/characters", {
      headers: { Authorization: "Bearer " + accessToken }, cache: "no-store",
      signal: accountSignal(18000, controller.signal),
    }).then(async response => {
      if (!response.ok) throw new Error("account_roster");
      const roster = accountCharacters(await response.json());
      if (controller.signal.aborted) return;
      setChoices(roster);
      if (!manual.current && roster.length) onSelect(roster[0]);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [accessToken, retry, onSelect]);

  const select = (choice: Selected) => {
    lookup.current?.abort();
    manual.current = true;
    setSearch(null);
    setQuery("");
    onSelect(choice);
    if (matchMedia("(max-width: 700px)").matches) {
      requestAnimationFrame(() => document.getElementById("donor-model")?.scrollIntoView({block:"start"}));
    }
  };
  async function findCharacter() {
    lookup.current?.abort();
    const name = query.trim().normalize("NFC");
    if (!/^[\p{L}\p{M}]{2,12}$/u.test(name)) { setSearch("invalid"); return; }
    const mine = choices?.find(item => characterName(item.name) === characterName(name));
    if (mine) { select(mine); return; }
    const controller = new AbortController();
    lookup.current = controller;
    setSearch("searching");
    try {
      const listing = await publicJson<ArmoryListing>("/api/armory?search=" + encodeURIComponent(name) + "&page=1", controller.signal);
      if (controller.signal.aborted) return;
      const match = listing.results.find(item => item.source === "new" && characterName(item.name) === characterName(name));
      if (!match) { setSearch("missing"); return; }
      select({id: match.id, name: match.name, level: match.level, preview: true});
    } catch { if (!controller.signal.aborted) setSearch("error"); }
  }

  return <div className={styles.picker}>
    <label>{t.mine}
      <select value={selected && !selected.preview ? selected.id : ""} disabled={!choices?.length}
        onChange={event => {
          const choice = choices?.find(item => item.id === Number(event.target.value));
          if (choice) select(choice);
        }}>
        <option value="" disabled>{!choices && !failed ? a.loading : c.chooseEmpty}</option>
        {choices?.map(choice => <option key={choice.id} value={choice.id}>{choice.name} · {a.level} {choice.level}</option>)}
      </select>
    </label>
    <form className={styles.lookup} onSubmit={event => {event.preventDefault(); void findCharacter();}}>
      <label>{t.lookup}<input type="search" autoComplete="off" placeholder={t.example} value={query} maxLength={14}
        onChange={event => {lookup.current?.abort(); setSearch(null); setQuery(event.target.value);}}/></label>
      <button type="submit" className={styles.button} disabled={search === "searching"}><MagnifyingGlass size={16}/>{t.find}</button>
    </form>
    {(failed || choices?.length === 0 || search) && <div role="status" className={styles.rosterStatus}>
      {search ? ({searching:a.loading,invalid:a.invalid,missing:t.noMatch,error:a.unavailableBody})[search] :
        <>{failed ? c.characterError : t.noAccount} <button type="button" onClick={() => setRetry(value => value + 1)}>{a.retry}</button></>}
    </div>}
  </div>;
}

export function DonorShowroom({ catalog, accessToken, catalogFailed, retryCatalog }: {
  catalog: DonorCatalogData | null; accessToken: string; catalogFailed: boolean; retryCatalog: () => void;
}) {
  const { i18n } = useTranslation();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const c = showroomCopy[language], a = armoryCopy[language], d = atelierCopy[language], dc = donorCopy[language];
  const [choice, setChoice] = useState<Selected | null>(null);
  const [loaded, setLoaded] = useState<{profile: ArmoryProfile; language: AppLanguage} | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [filterSlot, setFilterSlot] = useState(-1);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const model = useRef<HTMLDivElement>(null);
  const itemList = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<DonorCategory | "all">("all");
  const [classFilter, setClassFilter] = useState(-1);
  const [detailView, setDetailView] = useState<"attributes"|"compare">("attributes");
  const [fitting, setFitting] = useState<FittingPiece[]>([]);
  const [targetSlot, setTargetSlot] = useState(-1);
  const details = useRef<HTMLDivElement>(null);
  const profile = loaded?.language === language && loaded.profile.character.id === choice?.id ? loaded.profile : null;
  const choose = useCallback((next: Selected) => {
    setChoice(next); setLoaded(null); setPicked(null); setDetailView("attributes"); setClassFilter(-1); setTargetSlot(-1); setFitting([]); setProfileError(false); setPage(1); setCategory("all"); setFilterSlot(-1); setQuery("");
  }, []);
  useEffect(() => {
    if (!choice) return;
    const controller = new AbortController();
    setProfileError(false);
    void publicJson<ArmoryProfile>(`/api/armory/new/${choice.id}?lang=${language}`, controller.signal).then(result => {
      if (result.character.source !== "new" || result.character.id !== choice.id || characterName(result.character.name) !== characterName(choice.name)) throw new Error("character_mismatch");
      if (!controller.signal.aborted) {
        setLoaded({profile: result, language});
        setFitting([]);
      }
    }).catch(() => { if (!controller.signal.aborted) { setLoaded(null); setProfileError(true); } });
    return () => controller.abort();
  }, [choice, language, retry]);
  const available = useMemo(() => {
    const items = (catalog?.items ?? []).filter(item => profile ? matchesCharacter(item, profile.character)
      : classFilter < 0 || isClassAllowed(item.allowableClass, classFilter));
    if (!profile) return items;
    // Keep the first suggestion in sight. Pieces already worn can still be
    // tried without a transmog or in the other hand.
    const suggested = (item: DonorItem) => itemSlots(item).some(slot =>
      isVisual(item, slot) && !profile.equipment.some(gear => gear.slot === slot && gear.entry === item.entry));
    return items.sort((a,b) => Number(suggested(b)) - Number(suggested(a)));
  }, [catalog, profile, classFilter]);
  const groupItems = useMemo(() => available.filter(item => category === "all" || item.category === category), [available, category]);
  const filtered = useMemo(() => groupItems.filter(item => (filterSlot < 0 || itemSlots(item).includes(filterSlot)) && ((item.name ?? "") + " " + item.entry).toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())), [groupItems, filterSlot, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 24)), currentPage = Math.min(page, pages);
  const shown = filtered.slice((currentPage - 1) * 24, currentPage * 24);
  const candidate = shown.find(item => item.entry === picked) ?? shown[0] ?? null;
  const slots = candidate ? itemSlots(candidate) : [];
  const selectedSlot = slots.includes(targetSlot) ? targetSlot : slots.includes(filterSlot) ? filterSlot : slots[0] ?? -1;
  const equipped = profile?.equipment.find(item => item.slot === selectedSlot);
  const comparison = candidate ? compareItems(equipped, candidate) : null;
  const trial = useMemo(() => profile && candidate && isVisual(candidate, selectedSlot)
    ? tryAppearance(profile, candidate, selectedSlot) : null, [profile, candidate, selectedSlot]);
  const visualPieces = useMemo(() => fitting.filter(piece => isVisual(piece.item, piece.slot)), [fitting]);
  const appearance = useMemo(() => profile && visualPieces.length
    ? tryOutfit({ ...profile, transmogs: null }, visualPieces) ?? profile.appearance : profile?.appearance, [profile, visualPieces]);
  const transmogs = profile?.transmogs?.filter(change => !visualPieces.some(piece => piece.slot === change.slot));
  const trying = !!candidate && fitting.some(piece => piece.slot === selectedSlot && piece.item.entry === candidate.entry);
  const g = gearCopy[language], t = roomCopy[language];
  const canCompare = !!profile && selectedSlot >= 0;
  const showStats = !appearance || fitting.some(piece => !visualPieces.includes(piece));
  const scrollToPanel = (panel: HTMLElement | null) => {
    if (!matchMedia("(max-width: 1180px)").matches) return;
    requestAnimationFrame(() => panel?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start"
    }));
  };
  const toggleTrial = () => {
    if (!profile || !canCompare || !candidate || !matchesCharacter(candidate,profile.character)) return;
    setFitting(previous => [...previous.filter(piece => piece.slot !== selectedSlot), ...(trying ? [] : [{item:candidate,slot:selectedSlot}])]);
    scrollToPanel(!trying && !trial ? document.getElementById("donor-stats") : model.current);
  };
  const number = (value: number) => value.toLocaleString(language, { maximumFractionDigits: 2 });
  const changePage = (next = 1) => {
    setPicked(null); setTargetSlot(-1); setPage(next);
    if (itemList.current) itemList.current.scrollTop = 0;
  };
  const selectItem = (item: DonorItem) => {
    setPicked(item.entry); setTargetSlot(-1);
    scrollToPanel(details.current);
  };
  return <section id="donor" className={styles.showroom} aria-labelledby="showroom-title">
    <header className={styles.top}>
      <div>
        <Link href="/cuenta"><ArrowLeft size={14}/>{d.home}</Link>
        <h1 id="showroom-title">Showroom <em>Donor</em></h1>
      </div>
      <p>{t.guide}</p>
      <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={styles.headerContact}>
        <DiscordLogo size={19}/>{d.discord}<ArrowUpRight size={16}/>
      </a>
    </header>
    <div className={styles.pickerBar}>
      <span className={styles.pickerIcon} aria-hidden="true"><UserCircle size={30}/></span>
      <CharacterPicker accessToken={accessToken} language={language} selected={choice} onSelect={choose}/>
    </div>
    <nav className={styles.shortcuts} aria-label="Showroom">
      <a href="#donor-model"><Cube size={16}/>{t.name}</a>
      <a href="#donor-catalog"><Sword size={16}/>{t.catalog}</a>
      <a href="#donor-item"><Shield size={16}/>{d.inspect}</a>
    </nav>
    <div className={styles.workbench}>
      <div className={styles.catalog} id="donor-catalog">
        <div className={styles.panelHeading}><h2><Sword size={18}/>{t.catalog}</h2>{catalog && <span aria-live="polite">{filtered.length}</span>}</div>
        {!catalog ? <div className={styles.notice} role="status">{catalogFailed ? c.catalogError : a.loading}
          {catalogFailed && <button className={styles.button} onClick={retryCatalog}>{a.retry}</button>}
        </div> : <>
        <div className={styles.searchBox}><MagnifyingGlass size={16}/><input aria-label={c.search} type="search" value={query} onChange={event => {setQuery(event.target.value);changePage();}} placeholder={dc.placeholder}/></div>
        <div className={styles.categories} role="group" aria-label={d.category}><button aria-pressed={category === "all"} onClick={() => {setCategory("all");setFilterSlot(-1);changePage();}}>{d.all}</button>{donorCategories.filter(group=>available.some(item=>item.category===group)).map(group=><button key={group} aria-pressed={category === group} onClick={() => {setCategory(group);setFilterSlot(-1);changePage();}}>{dc.categories[group]}</button>)}</div>
        <div className={styles.filters}>
          {!profile && <label>{dc.class}<select value={classFilter} onChange={event=>{setClassFilter(Number(event.target.value));changePage();}}><option value={-1}>{c.allClasses}</option>{Object.entries(a.classes).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
          <label>{c.slot}<select value={filterSlot} onChange={event=>{setFilterSlot(Number(event.target.value));changePage();}}><option value={-1}>{d.all}</option>{a.slots.map((slot,index)=>groupItems.some(item => itemSlots(item).includes(index)) && <option key={index} value={index}>{slot}</option>)}</select></label>
        </div>
        <div ref={itemList} className={styles.grid}>{shown.map(item=><button key={item.entry} className={styles.card} aria-pressed={candidate?.entry === item.entry} onClick={()=>selectItem(item)}><ItemIcon displayId={item.displayId} size={40}/><span><strong>{shortName(item.name)}</strong><small>{itemSlots(item).length ? a.slots[itemSlots(item)[0]] : dc.categories[item.category]} · {profile?.equipment.some(gear => gear.entry === item.entry) ? c.current : a.level + " " + (item.requiredLevel ?? "—")}</small></span>{candidate?.entry === item.entry ? <Check className={styles.cardArrow} size={15}/> : <span className={styles.cardArrow}>›</span>}</button>)}</div>
        {!shown.length && <div className={styles.emptySearch}><MagnifyingGlass size={25}/><p>{c.empty}</p><small>{d.noResult}</small><button className={styles.button} onClick={()=>{setQuery("");setCategory("all");setFilterSlot(-1);setClassFilter(-1);changePage();}}>{d.clear}</button></div>}
        <div className={styles.catalogFooter}>{pages>1 ? <div className={styles.pager}><button aria-label={a.previous} disabled={currentPage===1} onClick={()=>changePage(currentPage-1)}>←</button><span>{currentPage} / {pages}</span><button aria-label={a.next} disabled={currentPage===pages} onClick={()=>changePage(currentPage+1)}>→</button></div> : <span>{filtered.length} {filtered.length === 1 ? ({es:"objeto",en:"item",pt:"item"}[language]) : c.count}</span>}<small>{profile ? c.compatible : c.all}</small></div>
        </>}
      </div>
      <div className={styles.model} ref={model} id="donor-model" role="region" aria-label={d.preview}>
        {profile ? <>
          <div className={styles.character}>
            <h2 style={{color:classColors[profile.character.classId]}}><Cube size={18} aria-hidden="true"/>{profile.character.name}</h2>
            <Link href={"/armeria/personaje/new/" + profile.character.id}>{a.inspect}<ArrowUpRight size={14}/></Link>
            <p>{choice?.preview && <>{t.public} · </>}{a.level} {profile.character.level} · {a.races[profile.character.race]} · {a.classes[profile.character.classId]}</p>
          </div>
          {appearance ? <CharacterViewer key={profile.character.id} showroom transmogs={transmogs}
            appearance={appearance} name={profile.character.name} language={language}
            appearanceNote={visualPieces.length ? visualPieces.length + " " + (visualPieces.length === 1 ? d.fittingOne : d.fitting)
              : transmogs?.length ? c.actual : t.gear}/>
            : <div role="status" className={styles.notice}>{t.missing}
              <button className={styles.button} onClick={() => setRetry(value => value + 1)}>{a.retry}</button>
            </div>}
          {fitting.length > 0 && <div className={styles.fitting}>
            <div>{fitting.map(piece => <button key={piece.slot} onClick={() => setFitting(previous => previous.filter(value => value.slot !== piece.slot))}
              aria-label={d.remove + " · " + shortName(piece.item.name) + " · " + a.slots[piece.slot]} title={a.slots[piece.slot] + " · " + shortName(piece.item.name)}>
              <ItemIcon displayId={piece.item.displayId} size={28}/>{a.slots[piece.slot]}<X size={12}/>
            </button>)}</div>
            <button className={styles.restore} onClick={() => setFitting([])}><ArrowsClockwise size={14}/>{g.reset}</button>
          </div>}
          <details className={styles.totals} open={showStats} id="donor-stats">
            <summary>{t.stats}</summary>
            <GearTrial profile={profile} fitting={fitting} language={language}/>
          </details>
        </> : <div className={styles.placeholder} role="status">
          <Image src="/warcraft/crest.webp" width={200} height={133} alt=""/>
          {choice ? <><h3>{choice.name}</h3><p>{profileError ? c.profileError : a.loading}</p>
            {profileError && <button className={styles.button} onClick={() => setRetry(value => value + 1)}>{a.retry}</button>}</>
            : <><h3>{d.character}</h3><p>{d.chooseModel}</p></>}
        </div>}
      </div>
      <div className={styles.details} ref={details} id="donor-item">
        <div className={styles.panelHeading}><h2><Shield size={18}/>{d.inspect}</h2><span>{candidate ? `#${candidate.entry}` : "DONOR"}</span></div>
        {!candidate ? <div className={styles.placeholder}><Shield size={44}/><h3>{a.gear}</h3><p>{catalog ? c.select : catalogFailed ? c.catalogError : a.loading}</p></div> : <>
          <div className={styles.itemHeading}><ItemIcon displayId={candidate.displayId} size={56}/><div><span className={styles.rarity}>{dc.quality[candidate.quality ?? 4]} · {dc.categories[candidate.category]}</span><h3>{shortName(candidate.name)}</h3></div></div>
          <div className={styles.itemActions}>
            {canCompare && slots.length > 1 && <label>{c.compare}
              <select value={selectedSlot} onChange={event => setTargetSlot(Number(event.target.value))}>
                {slots.map(slot => <option key={slot} value={slot}>{a.slots[slot]}</option>)}
              </select>
            </label>}
            {canCompare ? <button className={styles.primary} aria-pressed={trying} onClick={toggleTrial}>
              {trying ? <Check size={18}/> : trial ? <Cube size={18}/> : <Shield size={18}/>}
              {trying ? d.remove : trial ? c.try : g.action}
            </button> : <p className={styles.muted}>{selectedSlot < 0 ? c.noSlot : c.needCharacter}</p>}
            {canCompare && !isVisual(candidate, selectedSlot) && <p className={styles.muted}>{c.noVisible}</p>}
          </div>
          {canCompare && <div className={styles.detailTabs} role="group" aria-label={d.inspect}>
            <button aria-pressed={detailView==="attributes"} onClick={()=>setDetailView("attributes")}>{d.attributes}</button>
            <button aria-pressed={detailView==="compare"} onClick={()=>setDetailView("compare")}>{d.compare}</button>
          </div>}
          <div className={styles.detailBody} key={candidate.entry + detailView}>
            {!canCompare || detailView === "attributes" ? <><ItemAttributes item={candidate} language={language}/><p className={styles.requirements}><strong>{c.classes}:</strong> {candidate.allowableClass===-1?c.allClasses:Object.entries(a.classes).filter(([id])=>isClassAllowed(candidate.allowableClass,Number(id))).map(([,name])=>name).join(", ")}<br/><strong>{c.races}:</strong> {candidate.allowableRace===-1?c.allRaces:Array.from({length:32},(_,i)=>i+1).filter(id=>(candidate.allowableRace & (1 << (id-1)))!==0).map(id=>a.races[id]??`${c.unknownRace} ${id}`).join(", ")}</p>{candidate.containerSlots>0 && <p>{c.bags}: {candidate.containerSlots}</p>}{candidate.effects.length>0 && <div className={styles.effects}><h4>{c.effects}</h4><p>{candidate.effects.map(effect=>`${c.effect} #${effect.id}`).join(" · ")}</p><p className={styles.muted}>{c.effectNote}</p></div>}</>
            : <div className={styles.comparison}><p className={styles.equipped}><ItemIcon displayId={equipped?.displayId} size={36}/><span><small>{c.current}</small>{equipped?shortName(equipped.name):a.emptySlot}</span></p>{comparison===null ? <p className={styles.notice}>{c.cannotCompare}</p> : comparison.length ? <div className={styles.tableWrap}><table><caption className={styles.srOnly}>{a.baseStats}</caption><thead><tr><th scope="col">{d.attributes}</th><th scope="col">{c.current}</th><th scope="col">{c.candidate}</th><th scope="col">Δ</th></tr></thead><tbody>{comparison.map(row=><tr key={row.key}><th scope="row">{row.statType===undefined ? row.key==="armor"?a.statLabels.armor:"DPS" : itemStatLabel(row.statType,language)}</th><td>{number(row.current)}</td><td>{number(row.candidate)}</td><td className={row.delta>0?styles.gain:row.delta<0?styles.loss:styles.neutral}>{row.delta>0?"+":""}{number(row.delta)}</td></tr>)}</tbody></table></div>:<p>{c.emptyStats}</p>}<p className={styles.muted}>{c.compareNote}</p></div>}
          </div>
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={styles.itemContact}><DiscordLogo size={15}/>{d.contactItem}<ArrowUpRight size={13}/></a>
          <a className={styles.mobileBack} href="#donor-catalog"><ArrowLeft size={14}/>{d.back}</a>
        </>}
      </div>
    </div>
    <p className={styles.requirementNote}><Shield size={14}/>{c.requirements}</p>
    <section className={styles.donate}><div className={styles.discordEmblem} aria-hidden="true"><DiscordLogo size={35} weight="duotone"/></div><div><p className={styles.kicker}>{d.support}</p><h2>{d.donate}</h2><p>{d.donateBody}</p></div><a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{d.discord}<ArrowUpRight size={18} aria-hidden="true"/></a></section>
    {catalog && <p className={styles.updated}>{catalog.equippedOnly ? g.catalog : c.updated} · <time dateTime={catalog.exportedAt}>{new Date(catalog.exportedAt).toLocaleDateString(language,{timeZone:"UTC"})}</time></p>}
  </section>;
}
