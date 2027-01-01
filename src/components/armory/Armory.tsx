"use client";

import dynamic from "next/dynamic";
import { preparePortrait } from "./prepare-portrait";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft, ArrowRight, ArrowClockwise, CaretDown, Diamond, Eye, Fire,
  HandFist, MagnifyingGlass, Shield, Sword,
  UsersThree, WarningCircle, X,
} from "@phosphor-icons/react";
import { resolveAppLanguage } from "@/i18n/settings";
import { armoryCopy, classColors, refreshCopy, itemStatLabel } from "@/lib/armory/copy";
import { startArmoryPolling } from "@/lib/armory/refresh";
import { directoryQuery, equipmentTotals, normalizeArmoryName, parseSearch } from "@/lib/armory/protocol";
import { statKeys, type ArmoryCharacter, type ArmoryItem, type ArmoryListing, type ArmoryProfile, type ArmorySnapshot, type ArmoryTransmog } from "@/lib/armory/types";
import styles from "./Armory.module.css";
import { ItemIcon } from "./ItemIcon";
import { ItemAttributes } from "./ItemAttributes";
import { RealmOverview } from "./RealmOverview";
import { LeaderboardLink } from "./LeaderboardLink";
const CharacterViewer = dynamic(() => import("./CharacterViewer"), { ssr: false, loading: () => <div className={styles.viewerLoading} role="status"><Shield size={26} aria-hidden /></div> });

function useCopy() {
  const { i18n } = useTranslation();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  return { copy: armoryCopy[language], language, number: (value: number) => value.toLocaleString(language, { maximumFractionDigits: 2 }) };
}
function useRemote<T>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ url: string; data?: T; error?: string; attempt: number }>({ url: "", attempt: 0 });
  useEffect(() => {
    return startArmoryPolling<T>(async signal => {
      const response = await fetch(url, { signal, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.code || "unavailable");
      return body as T;
    }, result => {
      if (result.ok) setState({ url, attempt, data: result.data });
      else setState(previous => ({ url, attempt, error: result.code,
        ...(previous.url === url && result.code === "unavailable" ? { data: previous.data } : {}) }));
    });
  }, [url, attempt]);
  return { data: state.url === url ? state.data : undefined, previous: state.data,
    error: state.url === url ? state.error : undefined, refreshing: state.attempt !== attempt || state.url !== url,
    retry: () => setAttempt(n => n+1) };
}
function RefreshStatus({ fetchedAt, stale, retry, refreshing }: { fetchedAt: string; stale: boolean; retry: () => void; refreshing: boolean }) {
  const { copy, language } = useCopy();
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    const elapsed = Date.now() - Date.parse(fetchedAt);
    const timer = setTimeout(() => setDelayed(true), Math.max(0, 180_000 - elapsed));
    setDelayed(elapsed >= 180_000);
    return () => clearTimeout(timer);
  }, [fetchedAt]);
  const outdated = stale || delayed;
  return <div className={styles.refreshStatus} data-stale={outdated}>
    <p><span aria-hidden="true"/>{refreshCopy[language].automatic}</p>
    <p>{copy.checked}: <time dateTime={fetchedAt}>{new Date(fetchedAt).toLocaleString(language)}</time></p>
    <button className={styles.refreshButton} type="button" onClick={retry} disabled={refreshing} aria-busy={refreshing}>
      <ArrowClockwise size={17} aria-hidden/>{({ es: "Actualizar", en: "Refresh", pt: "Atualizar", ru: "Обновить", it: "Aggiorna", de: "Aktualisieren", fr: "Actualiser" })[language]}
    </button>
    {outdated && <p role="status">{refreshCopy[language].stale}</p>}
  </div>;
}
function SnapshotStatus({ snapshot }: { snapshot: ArmorySnapshot }) {
  const { language } = useCopy();
  const text = {
    es: ["Vista previa · Datos reales", "Datos exportados; sin actualización en directo."],
    en: ["Preview · Real data", "Exported data; not updated live."],
    pt: ["Prévia · Dados reais", "Dados exportados; sem atualização ao vivo."],
    ru: ["Просмотр — реальные данные", "Экспортированные данные не обновляются."],
    it: ["Anteprima · Dati reali", "Dati esportati; non aggiornati dal vivo."],
    de: ["Vorschau · Reale Daten", "Exportierte Daten; nicht live aktualisiert."],
    fr: ["Aperçu · Données réelles", "Données exportées, sans mise à jour en direct."],
  }[language];
  return <aside className={styles.snapshot}><strong>{text[0]}</strong><p>{text[1]}</p><span className={styles.snapshotDates}><time dateTime={snapshot.exportedAt}>{new Date(snapshot.exportedAt).toLocaleString(language)}</time>{snapshot.transmogExportedAt && <span>Transmog · <time dateTime={snapshot.transmogExportedAt}>{new Date(snapshot.transmogExportedAt).toLocaleString(language)}</time></span>}</span></aside>;
}
function Status({ error, retry }: { error?: string; retry: () => void }) {
  const { copy } = useCopy();
  if (!error) return <div className={styles.status} role="status"><span className={styles.spinner}/><p>{copy.loading}</p></div>;
  const missing = error === "not_found";
  return <div className={styles.status} role="status"><WarningCircle size={32}/><h2>{missing ? copy.notFound : copy.unavailable}</h2><p>{missing ? copy.notFoundBody : copy.unavailableBody}</p>{!missing && <button className={styles.secondary} onClick={retry}><ArrowClockwise size={18}/>{copy.retry}</button>}</div>;
}
export function ArmoryLoading() { return <div className={styles.page}><Status retry={() => {}}/></div>; }

// 4 × 4 cells in the client's UI-CharacterCreate-Classes texture, in row order.
const classCells = [1, 8, 4, 11, 3, 7, 5, 9, 2, 6];
const otherClasses: Record<number, typeof Shield> = { 10: HandFist, 12: Eye, 13: Fire };

function ClassMark({ classId }: { classId: number }) {
  const cell = classCells.indexOf(classId);
  const Icon = otherClasses[classId] || Shield;
  return <span aria-hidden="true" className={styles.characterMark} style={{ "--class-color": classColors[classId] || "#d2b18e" } as CSSProperties}>
    {cell < 0 ? <Icon size={25} weight="duotone"/> :
      <span className={styles.classIcon} style={{backgroundPosition: `${cell % 4 * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%`}}/>}
  </span>;
}

function CharacterIdentity({ character }: { character: ArmoryCharacter }) {
  const { copy } = useCopy();
  return <span className={styles.identity}><strong style={{ color: classColors[character.classId] || "#e2c29f" }}>{character.name}</strong><span>{copy.classes[character.classId] || `${copy.characterClass} #${character.classId}`} · {copy.races[character.race] || `${copy.race} #${character.race}`}</span></span>;
}
// Native history changes immediately, while the router can finish a transition
// after the next keystroke. Read the same URL for the input and the results.
const directoryChanged = "blackout:armory-navigation";
function subscribeToDirectory(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener(directoryChanged, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(directoryChanged, notify);
  };
}
const browserQuery = () => window.location.search;
export function ArmoryDirectory() {
  const { copy, language, number } = useCopy();
  const route = useSearchParams();
  const locationQuery = useSyncExternalStore(subscribeToDirectory, browserQuery, () => route.toString());
  // Next links on this same page commit the browser URL after render, without
  // firing popstate (for example, clicking Armory in the site navigation).
  useEffect(() => {
    window.dispatchEvent(new Event(directoryChanged));
  }, [route]);
  const params = new URLSearchParams(locationQuery);
  const search = normalizeArmoryName(params.get("search") || ""), page = params.get("page") || "1";
  const filter = directoryQuery(search, page);
  const [edit, setEdit] = useState<{ filter: string; value: string; invalid: boolean } | null>(null);
  const draft = edit?.filter === locationQuery ? edit.value : search;
  const invalid = edit?.filter === locationQuery && edit.invalid;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLElement>(null);
  const url = `/api/armory?${new URLSearchParams({ search, page, lang: language })}`;
  const { data, previous, error, retry, refreshing } = useRemote<ArmoryListing>(url);
  // Also clear unfinished edits on same-route links (no popstate) and Back.
  if (edit && edit.filter !== locationQuery) setEdit(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function showSearch() {
    form.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function navigate(query: string, nextPage = 1, replace = false) {
    clearTimeout(timer.current);
    const target = new URL(window.location.href);
    if (query === normalizeArmoryName(target.searchParams.get("search") || "") && (target.searchParams.get("page") || "1") === String(nextPage)) {
      if (!replace && error && !refreshing) retry();
      return;
    }
    target.hash = "";
    if (query) target.searchParams.set("search", query);
    else target.searchParams.delete("search");
    if (nextPage !== 1) target.searchParams.set("page", String(nextPage));
    else target.searchParams.delete("page");
    if (replace) window.history.replaceState(null, "", target);
    else window.history.pushState(null, "", target);
    window.dispatchEvent(new Event(directoryChanged));
  }
  function change(text: string, composing = false) {
    clearTimeout(timer.current);
    const origin = browserQuery();
    setEdit({ filter: origin, value: text, invalid: false });
    if (composing) return;
    if (!text.trim()) { navigate("", 1, true); return; }
    if (form.current && form.current.getBoundingClientRect().bottom + 200 > (window.visualViewport?.height ?? window.innerHeight)) showSearch();
    try {
      const { search: query } = parseSearch(new URLSearchParams({ search: text }));
      timer.current = setTimeout(() => {
        if (origin === browserQuery()) navigate(query, 1, true);
      }, 320);
    } catch { setEdit({ filter: origin, value: text, invalid: normalizeArmoryName(text).length > 1 }); }
  }
  function turnPage(nextPage: number) {
    navigate(search, nextPage);
    requestAnimationFrame(() => results.current?.scrollIntoView({ block: "start", behavior: "instant" }));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearTimeout(timer.current);
    try {
      const { search: query } = parseSearch(new URLSearchParams({ search: input.current?.value ?? draft }));
      setEdit({ filter: browserQuery(), value: query, invalid: false });
      navigate(query);
      if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
      showSearch();
    }
    catch { setEdit({ filter: browserQuery(), value: draft, invalid: true }); input.current?.focus(); }
  }
  const editing = normalizeArmoryName(draft) !== search;
  const invalidQuery = !editing && error === "invalid_request";
  const browsing = !search && !editing && page === "1";
  const waitingForName = editing && (invalid || normalizeArmoryName(draft).length < 2);
  const overview = previous?.demographics && <RealmOverview demographics={previous.demographics} language={language}/>;
  return <div className={`${styles.page} ${styles.directoryPage}`} data-native-pointer="">
    <div className={styles.directoryHero}>
      <header className={styles.hero}><p className={styles.eyebrow}>BLACKOUT-WOW</p><h1>{copy.title}</h1><p>{copy.intro}</p></header>
      <form id="armory-search" className={styles.search} onSubmit={submit} ref={form} role="search">
        <div>
          <label className={styles.inputWrap} htmlFor="armory-name">
            <MagnifyingGlass size={21} aria-hidden/>
            <input id="armory-name" ref={input} name="search" type="search" autoComplete="off" autoCapitalize="none"
              autoCorrect="off" spellCheck={false} enterKeyHint="search" value={draft} maxLength={64}
              onChange={event => change(event.target.value, (event.nativeEvent as InputEvent).isComposing)}
              onCompositionEnd={event => change(event.currentTarget.value)}
              aria-label={copy.search} placeholder={copy.placeholder} aria-describedby="armory-search-hint"
              aria-controls="armory-results" aria-invalid={invalid || invalidQuery}/>
          </label>
          <button className={styles.primary} type="submit">{copy.search}<ArrowRight size={18} aria-hidden/></button>
          {(draft || search || page !== "1") && <button type="button" className={styles.secondary} aria-label={copy.clear}
            onClick={() => { change(""); input.current?.focus({ preventScroll: true }); }}>
            <X size={18} aria-hidden/><span>{copy.clear}</span>
          </button>}
        </div>
        <p id="armory-search-hint" role="status" className={invalid || invalidQuery ? styles.invalid : styles.note}>{invalid || invalidQuery ? copy.invalid : copy.searchHint}</p>
      </form>
    </div>
    <div className={styles.realmStrip}>
      <section className={styles.totals} aria-label={copy.title}>
        <div><UsersThree size={26} weight="duotone" aria-hidden/><p><strong>{previous ? number(previous.accounts) : "—"}</strong><span>{copy.accounts}</span></p></div>
        <div><Sword size={26} weight="duotone" aria-hidden/><p><strong>{previous ? number(previous.characters) : "—"}</strong><span>{copy.characters}</span></p></div>
      </section>
      <LeaderboardLink/>
    </div>
    <div className={styles.directoryLayout} data-browsing={browsing}>
      <div className={styles.roster}>
        <section id="armory-results" ref={results} className={styles.directory} aria-busy={refreshing || (editing && !waitingForName)}>
          {waitingForName || invalidQuery ? null : editing || !data ? <Status error={editing ? undefined : error} retry={retry}/> : <>
            <div className={styles.sectionHeading}><h2>{search ? copy.result : copy.browse}</h2>{search && <span aria-live="polite">{number(data.matches)}</span>}</div>
            {!!data.results.length && <div className={styles.listHeading} aria-hidden="true"><span>{copy.name}</span><span>{copy.guild}</span><span>{copy.level}</span><span>{copy.gear}</span></div>}
            {data.results.length ? <ul className={styles.results}>{data.results.map(character => <li key={`${character.source}:${character.id}`}><Link href={`/armeria/personaje/${character.source}/${character.id}${filter}`} className={styles.characterLink}>
              <ClassMark classId={character.classId}/>
              <CharacterIdentity character={character}/><span className={styles.guild}>{character.guild || "—"}</span><span className={styles.level}><span className="sr-only">{copy.level} </span><strong>{character.level}</strong></span><span className={styles.inspect}>{copy.inspect}<ArrowRight size={19}/></span>
            </Link></li>)}</ul> : <div className={styles.status}><MagnifyingGlass size={30}/><h3>{copy.empty}</h3><p>{copy.emptyBody}</p></div>}
            {(data.matches > data.pageSize || data.page > 1) && <nav className={styles.pagination} aria-label={copy.page}><button className={styles.secondary} disabled={data.page <= 1} onClick={() => turnPage(data.page-1)}><ArrowLeft size={17}/>{copy.previous}</button><span>{copy.page} {number(data.page)} / {number(Math.max(1, Math.ceil(data.matches/data.pageSize)))}</span><button className={styles.secondary} disabled={data.page*data.pageSize >= data.matches} onClick={() => turnPage(data.page+1)}>{copy.next}<ArrowRight size={17}/></button></nav>}
          </>}
        </section>
        {data && !editing && (data.snapshot ? <SnapshotStatus snapshot={data.snapshot}/> : <RefreshStatus fetchedAt={data.fetchedAt} stale={!!error} retry={retry} refreshing={refreshing}/>)}
      </div>
      {overview}
    </div>
  </div>;
}

function Item({ slot, item, transmog }: { slot: number; item?: ArmoryItem; transmog?: ArmoryTransmog }) {
  const { copy, language } = useCopy();
  const SlotIcon = slot >= 15 && slot <= 17 ? Sword : [1,10,11,12,13].includes(slot) ? Diamond : Shield;
  const label = copy.slots[slot];
  if (!item) return <div className={`${styles.item} ${styles.emptyItem}`}><SlotIcon size={25}/><span><small>{label}</small><span>{copy.emptySlot}</span></span></div>;
  const quality = item.quality !== null && item.quality >= 0 && item.quality <= 7 ? item.quality : 1;
  const fullName = item.name || `${copy.unknownItem} #${item.entry}`;
  const prefix = fullName.match(/^Blackout-WoW\s+(?:(Donor)\s+)?(?:[-–]\s*)?(?=\S)/i);
  return <details className={styles.item} data-quality={quality}>
    <summary title={fullName}>
      <span className={styles.slotIcon}>{item.displayId ? <ItemIcon displayId={item.displayId} size={46}/> : <SlotIcon size={25} weight="duotone" aria-hidden/>}</span>
      <span>
        <small>{label}{prefix?.[1] && <span className={styles.tier}> · {prefix[1]}</span>}</small>
        <strong>{prefix && <span className={styles.brand}>{prefix[0]}</span>}{fullName.slice(prefix?.[0].length ?? 0)}</strong>
      </span>
      <CaretDown className={styles.caret} size={16}/>
    </summary>
    <div className={styles.itemBody}>
      {transmog && <div className={styles.transmogDetail}><ItemIcon displayId={transmog.displayId} size={40}/><p><small>{{ es: "Transfigurado a", en: "Transmogrified to", pt: "Transmogrificado para", ru: "Наложенный облик", it: "Aspetto applicato", de: "Vorlage", fr: "Transmogrifié en" }[language]}</small><span>{transmog.name || `${copy.unknownItem} #${transmog.appearanceEntry}`}</span></p></div>}
      <ItemAttributes item={item} language={language}/>
    </div>
  </details>;
}
function EquipmentSummary({ equipment }: { equipment: ArmoryItem[] }) {
  const { copy, language, number } = useCopy();
  const { armor, stats } = equipmentTotals(equipment);
  const labels = {
    es: ["Atributos del equipo", "Piezas equipadas", "Suma de los valores base disponibles. No incluye gemas, encantamientos ni efectos de conjunto."],
    en: ["Equipment stats", "Equipped items", "Sum of available base values. Gems, enchantments and set bonuses are excluded."],
    pt: ["Atributos dos equipamentos", "Itens equipados", "Soma dos valores básicos disponíveis. Não inclui gemas, encantamentos ou bônus de conjunto."],
    ru: ["Характеристики экипировки", "Надетые предметы", "Сумма базовых характеристик без камней, чар и бонусов комплекта."],
    it: ["Statistiche dell’equipaggiamento", "Oggetti equipaggiati", "Totale dei valori base, senza gemme, incantamenti e bonus del set."],
    de: ["Ausrüstungswerte", "Angelegte Gegenstände", "Grundwerte ohne Edelsteine, Verzauberungen und Setboni."],
    fr: ["Caractéristiques de l’équipement", "Objets équipés", "Somme des valeurs de base disponibles, hors gemmes, enchantements et bonus d’ensemble."],
  }[language];
  return <section className={`${styles.stats} ${styles.gearSummary}`}>
    <div className={styles.sectionHeading}><h2>{labels[0]}</h2><Shield size={23} weight="duotone" aria-hidden/></div>
    <dl><div><dt>{labels[1]}</dt><dd>{equipment.length} / 19</dd></div>
      {armor > 0 && <div><dt>{copy.statLabels.armor}</dt><dd>{number(armor)}</dd></div>}
      {stats.map(([type, value]) => <div key={type}><dt>{itemStatLabel(type, language)}</dt><dd>{number(value)}</dd></div>)}
    </dl>
    <p className={styles.note}>{equipment.length ? labels[2] : copy.emptySlot}</p>
  </section>;
}
export function ArmoryCharacterProfile({ guid, source, filter = "" }: { guid: string; source: "original" | "new"; filter?: string }) {
  const { copy, language, number } = useCopy();
  const { data, error, retry, refreshing } = useRemote<ArmoryProfile>(`/api/armory/${source}/${guid}?lang=${language}`);
  useEffect(() => { preparePortrait(); }, [source, guid]);
  return <div className={`${styles.page} ${styles.profilePage}`} data-native-pointer="">
    <div className={styles.profileLinks}>
      <Link href={filter ? `/armeria${filter}#armory-search` : "/armeria"} className={styles.back}><ArrowLeft size={18}/>{copy.back}</Link>
      <LeaderboardLink/>
    </div>
    {!data ? <Status error={error} retry={retry}/> : <>
      <header className={styles.profileHero}>
        <div>
          <h1 style={{ color: classColors[data.character.classId] || "#ecd5b9" }}>{data.character.name}</h1>
          <div className={styles.identityLine}>
            <p>{copy.classes[data.character.classId] || `${copy.characterClass} #${data.character.classId}`} · {copy.races[data.character.race] || `${copy.race} #${data.character.race}`} · {copy.level} {data.character.level}</p>
            {data.character.guild && <span className={styles.guildBadge}>{data.character.guild}</span>}
          </div>
        </div>
        {!data.snapshot && <RefreshStatus fetchedAt={data.fetchedAt} stale={!!error} retry={retry} refreshing={refreshing}/>}
      </header>
      {data.snapshot && <SnapshotStatus snapshot={data.snapshot}/>}
      <section className={styles.inspection} aria-label={copy.gear}>
        <div className={styles.sectionHeading}><h2>{copy.gear}</h2><p className={styles.note}>{copy.gearIntro}</p></div>
        <div className={styles.paperdoll}>
          <div className={styles.leftEquipment}>{[0,1,2,14,4,3,18,8].map(slot => <Item key={slot} slot={slot} item={data.equipment.find(item => item.slot === slot)} transmog={data.transmogs?.find(item => item.slot === slot)}/>)}</div>
          <div className={styles.modelColumn}>
            {data.appearance
              ? <CharacterViewer key={`${source}:${guid}`} appearance={data.appearance} transmogs={data.transmogs} name={data.character.name} language={language}/>
              : <EquipmentSummary equipment={data.equipment}/>}
            <div className={styles.weapons}>{[15,16,17].map(slot => <Item key={slot} slot={slot} item={data.equipment.find(item => item.slot === slot)} transmog={data.transmogs?.find(item => item.slot === slot)}/>)}</div>
          </div>
          <div className={styles.rightEquipment}>{[9,5,6,7,10,11,12,13].map(slot => <Item key={slot} slot={slot} item={data.equipment.find(item => item.slot === slot)} transmog={data.transmogs?.find(item => item.slot === slot)}/>)}</div>
        </div>
      </section>
      {!data.stats && data.appearance && <div className={styles.profileStats}><EquipmentSummary equipment={data.equipment}/></div>}
      {data.stats && <div className={styles.profileStats}>
        <aside className={styles.stats}><div className={styles.sectionHeading}><h2>{copy.stats}</h2><Shield size={23}/></div>
          <dl>{statKeys.map(key => <div key={key}><dt>{copy.statLabels[key]}</dt><dd>{data.stats?.[key] == null ? "—" : `${number(data.stats[key]!)}${key.endsWith("Pct") ? "%" : ""}`}</dd></div>)}</dl><p className={styles.note}>{copy.savedNote}</p>
        </aside>
      </div>}
    </>}
  </div>;
}
