"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, ArrowClockwise, CaretDown, Diamond, MagnifyingGlass, Shield, Sword, UsersThree, WarningCircle } from "@phosphor-icons/react";
import { resolveAppLanguage } from "@/i18n/settings";
import { armoryCopy, classColors, refreshCopy, itemStatLabel } from "@/lib/armory/copy";
import { startArmoryPolling } from "@/lib/armory/refresh";
import { equipmentTotals, parseSearch } from "@/lib/armory/protocol";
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
      <ArrowClockwise size={17} aria-hidden/>{({ es: "Actualizar", en: "Refresh", pt: "Atualizar", ru: "Обновить", it: "Aggiorna", de: "Aktualisieren" })[language]}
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

function CharacterIdentity({ character }: { character: ArmoryCharacter }) {
  const { copy } = useCopy();
  return <span className={styles.identity}><strong style={{ color: classColors[character.classId] || "#e2c29f" }}>{character.name}</strong><span>{copy.classes[character.classId] || `${copy.characterClass} #${character.classId}`} · {copy.races[character.race] || `${copy.race} #${character.race}`}</span></span>;
}
export function ArmoryDirectory() {
  const { copy, language, number } = useCopy();
  const params = useSearchParams();
  const search = params.get("search") || "", page = params.get("page") || "1";
  const [draft, setDraft] = useState(search);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const [invalid, setInvalid] = useState(false);
  const url = `/api/armory?${new URLSearchParams({ search, page, lang: language })}`;
  const { data, previous, error, retry, refreshing } = useRemote<ArmoryListing>(url);
  useEffect(() => {
    function restore() {
      clearTimeout(timer.current);
      setDraft(new URLSearchParams(window.location.search).get("search") || "");
      setInvalid(false);
    }
    window.addEventListener("popstate", restore);
    return () => { clearTimeout(timer.current); window.removeEventListener("popstate", restore); };
  }, []);
  function navigate(query: string, nextPage = 1, replace = false) {
    clearTimeout(timer.current);
    if (query === search && page === String(nextPage)) {
      if (!replace) retry();
      return;
    }
    const target = new URL(window.location.href);
    if (query) target.searchParams.set("search", query);
    else target.searchParams.delete("search");
    if (nextPage !== 1) target.searchParams.set("page", String(nextPage));
    else target.searchParams.delete("page");
    if (replace) window.history.replaceState(null, "", target);
    else window.history.pushState(null, "", target);
  }
  function change(text: string) {
    clearTimeout(timer.current);
    setDraft(text);
    setInvalid(false);
    if (!text.trim()) { navigate("", 1, true); return; }
    try {
      const { search: query } = parseSearch(new URLSearchParams({ search: text }));
      timer.current = setTimeout(() => navigate(query, 1, true), 320);
    } catch { setInvalid(text.trim().length > 1); }
  }
  function turnPage(nextPage: number) {
    navigate(search, nextPage);
    form.current?.scrollIntoView({ block: "start" });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearTimeout(timer.current);
    try {
      const { search: query } = parseSearch(new URLSearchParams({ search: draft }));
      setInvalid(false);
      navigate(query);
      form.current?.scrollIntoView({ block: "start" });
    }
    catch { setInvalid(true); }
  }
  const editing = draft.trim().normalize("NFC") !== search;
  const invalidQuery = !editing && error === "invalid_request";
  const overview = previous?.demographics && <RealmOverview demographics={previous.demographics} language={language}/>;
  return <div className={styles.page}>
    <div className={styles.directoryHero}>
    <header className={styles.hero}><p className={styles.eyebrow}>BLACKOUT-WOW</p><h1>{copy.title}</h1><p>{copy.intro}</p></header>
    <section className={styles.totals} aria-label={copy.title}>
      <div><UsersThree size={30} weight="duotone"/><p><strong>{previous ? number(previous.accounts) : "—"}</strong><span>{copy.accounts}</span></p></div>
      <div><Sword size={30} weight="duotone"/><p><strong>{previous ? number(previous.characters) : "—"}</strong><span>{copy.characters}</span></p></div>
    </section></div>
    <LeaderboardLink/>
      <form className={styles.search} onSubmit={submit} ref={form} role="search">
        <label htmlFor="armory-name">{copy.search}</label>
        <div><span className={styles.inputWrap}><MagnifyingGlass size={21}/><input id="armory-name" name="search" type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} value={draft} onChange={event => change(event.target.value)} maxLength={12} placeholder={copy.placeholder} aria-describedby="armory-search-hint" aria-invalid={invalid || invalidQuery}/></span><button className={styles.primary} type="submit">{copy.search}<ArrowRight size={18}/></button>{(draft || search || page !== "1") && <button type="button" className={styles.secondary} onClick={() => { change(""); document.getElementById("armory-name")?.focus(); }}>{copy.clear}</button>}</div>
        <p id="armory-search-hint" className={invalid || invalidQuery ? styles.invalid : styles.note}>{invalid || invalidQuery ? copy.invalid : copy.searchHint}</p>
      </form>
    {!search && !editing && page === "1" && overview}
    <section className={styles.directory} aria-busy={refreshing}>
      {editing ? <div role="status" className={styles.status}><p>{invalid || draft.trim().length < 2 ? copy.searchHint : copy.loading}</p></div> : !data ? invalidQuery ? <div className={styles.status}><p>{copy.invalid}</p></div> : <Status error={error} retry={retry}/> : <>
        <div className={styles.sectionHeading}><h2>{search ? copy.result : copy.browse}</h2>{search && <span aria-live="polite">{number(data.matches)}</span>}</div>
        {!!data.results.length && <div className={styles.listHeading} aria-hidden="true"><span>{copy.name}</span><span>{copy.guild}</span><span>{copy.level}</span><span>{copy.gear}</span></div>}
        {data.results.length ? <ul className={styles.results}>{data.results.map(character => <li key={`${character.source}:${character.id}`}><Link href={`/armeria/personaje/${character.source}/${character.id}`} className={styles.characterLink}>
          <span className={styles.characterMark} style={{ "--class-color": classColors[character.classId] || "#d2b18e" } as CSSProperties}><Shield size={25} weight="duotone"/></span>
          <CharacterIdentity character={character}/><span className={styles.guild}>{character.guild || "—"}</span><span className={styles.level}>{copy.level}<strong>{character.level}</strong></span><span className={styles.inspect}>{copy.inspect}<ArrowRight size={19}/></span>
        </Link></li>)}</ul> : <div className={styles.status}><MagnifyingGlass size={30}/><h3>{copy.empty}</h3><p>{copy.emptyBody}</p></div>}
        {(data.matches > data.pageSize || data.page > 1) && <nav className={styles.pagination} aria-label={copy.page}><button className={styles.secondary} disabled={data.page <= 1} onClick={() => turnPage(data.page-1)}><ArrowLeft size={17}/>{copy.previous}</button><span>{copy.page} {number(data.page)} / {number(Math.max(1, Math.ceil(data.matches/data.pageSize)))}</span><button className={styles.secondary} disabled={data.page*data.pageSize >= data.matches} onClick={() => turnPage(data.page+1)}>{copy.next}<ArrowRight size={17}/></button></nav>}
      </>}
    </section>
    {data && !editing && (data.snapshot ? <SnapshotStatus snapshot={data.snapshot}/> : <RefreshStatus fetchedAt={data.fetchedAt} stale={!!error} retry={retry} refreshing={refreshing}/>)}
    {(search || editing || page !== "1") && overview}
  </div>;
}

function Item({ slot, item, transmog }: { slot: number; item?: ArmoryItem; transmog?: ArmoryTransmog }) {
  const { copy, language } = useCopy();
  const SlotIcon = slot >= 15 && slot <= 17 ? Sword : [1,10,11,12,13].includes(slot) ? Diamond : Shield;
  const label = copy.slots[slot];
  if (!item) return <div className={`${styles.item} ${styles.emptyItem}`}><SlotIcon size={25}/><span><small>{label}</small><span>{copy.emptySlot}</span></span></div>;
  const quality = item.quality !== null && item.quality >= 0 && item.quality <= 7 ? item.quality : 1;
  return <details className={styles.item} data-quality={quality}>
    <summary><span className={styles.slotIcon}>{item.displayId ? <ItemIcon displayId={item.displayId} size={34}/> : <SlotIcon size={25} weight="duotone" aria-hidden/>}</span><span><small>{label}</small><strong>{item.name || `${copy.unknownItem} #${item.entry}`}</strong></span><CaretDown className={styles.caret} size={16}/></summary>
    <div className={styles.itemBody}>
      {transmog && <div className={styles.transmogDetail}><ItemIcon displayId={transmog.displayId} size={30}/><p><small>{{ es: "Transfigurado a", en: "Transmogrified to", pt: "Transmogrificado para", ru: "Наложенный облик", it: "Aspetto applicato", de: "Vorlage" }[language]}</small><span>{transmog.name || `${copy.unknownItem} #${transmog.appearanceEntry}`}</span></p></div>}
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
export function ArmoryCharacterProfile({ guid, source }: { guid: string; source: "original" | "new" }) {
  const { copy, language, number } = useCopy();
  const { data, error, retry, refreshing } = useRemote<ArmoryProfile>(`/api/armory/${source}/${guid}?lang=${language}`);
  return <div className={styles.page}>
    <Link href="/armeria" className={styles.back}><ArrowLeft size={18}/>{copy.back}</Link>
    <LeaderboardLink/>
    {!data ? <Status error={error} retry={retry}/> : <>
      <header className={styles.profileHero}>
        <div><p className={styles.eyebrow}>{copy.title} · BLACKOUT</p><h1 style={{ color: classColors[data.character.classId] || "#ecd5b9" }}>{data.character.name}</h1><p>{copy.classes[data.character.classId] || `${copy.characterClass} #${data.character.classId}`} · {copy.races[data.character.race] || `${copy.race} #${data.character.race}`} · {copy.level} {data.character.level}</p>{data.character.guild && <span className={styles.guildBadge}>{data.character.guild}</span>}</div>
        <Image src="/warcraft/crest.webp" width={210} height={156} loading="eager" alt="" className={styles.crest}/>
      </header>
      {data.snapshot ? <SnapshotStatus snapshot={data.snapshot}/> : <RefreshStatus fetchedAt={data.fetchedAt} stale={!!error} retry={retry} refreshing={refreshing}/>}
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
