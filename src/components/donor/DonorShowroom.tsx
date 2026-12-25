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
import { donorSets, fitSet, compareItems, itemSlots, matchesCharacter, optionsBySlot, outfitEquipment, tryAppearance, tryOutfit, type FittingPiece, type CharacterChoice } from "@/lib/donor/showroom";
import { equipmentTotals } from "@/lib/armory/protocol";
import { atelierCopy } from "@/lib/donor/atelier-copy";
import { donorCopy } from "@/lib/donor/copy";
import { showroomCopy } from "@/lib/donor/showroom-copy";
import { ItemIcon } from "@/components/armory/ItemIcon";
import { ItemAttributes } from "@/components/armory/ItemAttributes";
import styles from "./DonorShowroom.module.css";
import { fetchCharacters } from "./CharacterShortcut";

const CharacterViewer = dynamic(() => import("@/components/armory/CharacterViewer"), { ssr: false });
const visibleSlots = new Set([0,2,3,4,5,6,7,8,9,14,15,16,17,18]);
const isVisual = (item: DonorItem, slot: number) => !!item.displayId && item.inventoryType !== 28 && visibleSlots.has(slot);
const gearCopy = {
  es: { intro: "Elige un personaje y combina piezas para comparar sus atributos.", title: "Tu combinación", reset: "Restaurar equipo", action: "Probar atributos", hint: "Añade una pieza para ver cómo cambian los atributos base de tu equipo.", note: "Solo se suman los atributos base disponibles. Tu personaje no cambia en el juego." },
  en: { intro: "Choose a character and combine items to compare their stats.", title: "Your loadout", reset: "Restore gear", action: "Try stats", hint: "Add an item to see how your equipment’s base stats change.", note: "Only available base stats are counted. Your character stays unchanged in game." },
  pt: { intro: "Escolha um personagem e combine peças para comparar seus atributos.", title: "Sua combinação", reset: "Restaurar equipamento", action: "Testar atributos", hint: "Adicione uma peça para ver como os atributos básicos do equipamento mudam.", note: "Somente os atributos básicos disponíveis são somados. Seu personagem não muda no jogo." },
  ru: { intro: "Выбери персонажа и сравни характеристики разных сочетаний предметов.", title: "Твой комплект", reset: "Вернуть экипировку", action: "Сравнить характеристики", hint: "Добавь предмет, чтобы увидеть изменения базовых характеристик.", note: "Учитываются только доступные базовые характеристики. В игре персонаж не изменится." },
  it: { intro: "Scegli un personaggio e combina gli oggetti per confrontarne le statistiche.", title: "Il tuo set", reset: "Ripristina equipaggiamento", action: "Confronta statistiche", hint: "Aggiungi un oggetto per vedere come cambiano le statistiche base.", note: "Si confrontano solo le statistiche di base disponibili. Il personaggio in gioco rimane invariato." },
  de: { intro: "Wähle einen Charakter und kombiniere Gegenstände, um Werte zu vergleichen.", title: "Dein Set", reset: "Ausrüstung zurücksetzen", action: "Werte vergleichen", hint: "Füge einen Gegenstand hinzu, um Änderungen der Grundwerte zu sehen.", note: "Nur verfügbare Grundwerte zählen. Dein Charakter im Spiel bleibt unverändert." },
};
const fittingCopy = {
  es: { sets: "Probar set Donor", equipped: "Ya equipado", guide: "Pulsa una pieza para ver todas las opciones Donor de esa ranura.", one: "opción Donor", many: "opciones Donor", same: "Ya llevas esta pieza. Sus atributos son los mismos.", equal: "Sin cambios en los atributos base.", look: "Transfiguración", total: "Equipo actual → Prueba", browse: "Catálogo Donor", changes: "Cambios en el conjunto", none: "Sin alternativa Donor" },
  en: { sets: "Try a Donor set", equipped: "Already equipped", guide: "Select an item to see all Donor options for that slot.", one: "Donor option", many: "Donor options", same: "You already wear this item. Its stats are identical.", equal: "No changes to base stats.", look: "Transmog", total: "Current gear → Preview", browse: "Donor catalog", changes: "Loadout changes", none: "No Donor alternative" },
  pt: { sets: "Provar conjunto Donor", equipped: "Já equipado", guide: "Selecione um item para ver todas as opções Donor desse espaço.", one: "opção Donor", many: "opções Donor", same: "Você já usa este item. Os atributos são os mesmos.", equal: "Sem alterações nos atributos básicos.", look: "Transmogrificação", total: "Equipamento atual → Prévia", browse: "Catálogo Donor", changes: "Alterações no conjunto", none: "Sem alternativa Donor" },
  ru: { sets: "Примерить комплект Donor", equipped: "Уже надето", guide: "Выбери предмет, чтобы увидеть все варианты Donor для этой ячейки.", one: "вариант Donor", many: "вариантов Donor", same: "Этот предмет уже надет. Характеристики совпадают.", equal: "Базовые характеристики не меняются.", look: "Трансмогрификация", total: "Сейчас → Примерка", browse: "Каталог Donor", changes: "Изменения комплекта", none: "Нет замены Donor" },
  it: { sets: "Prova un set Donor", equipped: "Già equipaggiato", guide: "Scegli un oggetto per vedere tutte le alternative Donor per quello slot.", one: "opzione Donor", many: "opzioni Donor", same: "Hai già questo oggetto equipaggiato. Le statistiche sono identiche.", equal: "Statistiche base invariate.", look: "Trasmogrificazione", total: "Attuale → Anteprima", browse: "Catalogo Donor", changes: "Modifiche al set", none: "Nessuna alternativa Donor" },
  de: { sets: "Donor-Set anprobieren", equipped: "Bereits angelegt", guide: "Wähle einen Gegenstand, um alle Donor-Optionen für diesen Platz zu sehen.", one: "Donor-Option", many: "Donor-Optionen", same: "Dieser Gegenstand ist bereits angelegt. Seine Werte sind identisch.", equal: "Grundwerte unverändert.", look: "Transmog", total: "Aktuell → Vorschau", browse: "Donor-Katalog", changes: "Setänderungen", none: "Keine Donor-Alternative" },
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
  const changed = rows.filter(row => row.delta !== 0);
  const f = fittingCopy[language];
  return <section className={styles.trial} aria-label={c.title}>
    <p role="status">{!fitting.length ? c.hint : changed.length ? f.total : f.equal}</p>
    <dl>{(changed.length ? changed : rows).map(row => <div key={row.id}><dt>{row.name}</dt>
      <dd>{row.delta !== 0 && <small>{(row.value - row.delta).toLocaleString(language)} →</small>}{row.value.toLocaleString(language)}{row.delta !== 0 && <span className={row.delta > 0 ? styles.gain : styles.loss}>
        {row.delta.toLocaleString(language, {signDisplay:"always"})}</span>}</dd>
    </div>)}</dl>
    {fitting.length > 0 && <p>{c.note}</p>}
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
  ru: { mine: "Мои персонажи Blackout", lookup: "Искать в Оружейной", find: "Посмотреть в 3D", example: "Точное имя", public: "Открытый просмотр", missing: "Для этого персонажа пока нет модели. Сравнение характеристик экипировки доступно.", noAccount: "На текущем сервере у аккаунта нет персонажей.", catalog: "Каталог", gear: "Текущая экипировка", guide: "Примерка и сравнение не меняют экипировку в игре.", noMatch: "На Blackout нет персонажа с таким именем.", stats: "Характеристики комплекта", name: "Персонаж" },
  it: { mine: "I miei personaggi di Blackout", lookup: "Cerca nell’Armeria", find: "Vedi in 3D", example: "Nome esatto", public: "Anteprima pubblica", missing: "Il modello non è ancora disponibile. Puoi comunque confrontare le statistiche degli oggetti.", noAccount: "Nessun personaggio trovato nel reame attuale per questo account.", catalog: "Catalogo", gear: "Equipaggiamento attuale", guide: "Prova oggetti e confronta le statistiche senza modificare il personaggio in gioco.", noMatch: "Personaggio non trovato su Blackout.", stats: "Statistiche del set", name: "Personaggio" },
  de: { mine: "Meine Blackout-Charaktere", lookup: "Im Arsenal suchen", find: "In 3D ansehen", example: "Genauer Name", public: "Öffentliche Vorschau", missing: "Für diesen Charakter ist noch kein Modell verfügbar. Du kannst die Ausrüstungswerte trotzdem vergleichen.", noAccount: "Für dieses Konto wurden keine Charaktere auf dem aktuellen Realm gefunden.", catalog: "Katalog", gear: "Aktuelle Ausrüstung", guide: "Probiere Gegenstände an und vergleiche Werte, ohne deine Ausrüstung im Spiel zu ändern.", noMatch: "Kein Charakter mit diesem Namen auf Blackout gefunden.", stats: "Setwerte", name: "Charakter" },
};
type Selected = CharacterChoice & { preview?: boolean };
function revealModel() {
  requestAnimationFrame(() => document.getElementById("donor-model")?.scrollIntoView({
    block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  }));
}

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
    void fetchCharacters(accessToken, controller.signal).then(roster => {

      if (controller.signal.aborted) return;
      setChoices(roster);
      if (!manual.current && roster.length) {
        const requested = new URLSearchParams(window.location.search).get("personaje");
        onSelect(roster.find(hero => String(hero.id) === requested) ?? roster[0]);
        if (requested) revealModel();
      }
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [accessToken, retry, onSelect]);

  const select = (choice: Selected) => {
    lookup.current?.abort();
    manual.current = true;
    setSearch(null);
    setQuery("");
    const url = new URL(window.location.href);
    if (choice.preview) url.searchParams.delete("personaje");
    else url.searchParams.set("personaje", String(choice.id));
    window.history.replaceState(null, "", url.pathname + url.search);
    onSelect(choice);
    revealModel();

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
    {(search || (!selected && (failed || choices?.length === 0))) && <div role="status" className={styles.rosterStatus}>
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
  const [detailView, setDetailView] = useState<"attributes"|"compare">("compare");
  const [panel, setPanel] = useState<"current"|"donor"|"slot">("current");
  const [reviewSet, setReviewSet] = useState(false);
  const [fitting, setFitting] = useState<FittingPiece[]>([]);
  const [targetSlot, setTargetSlot] = useState(-1);
  const details = useRef<HTMLDivElement>(null);
  const profile = loaded?.language === language && loaded.profile.character.id === choice?.id ? loaded.profile : null;
  const choose = useCallback((next: Selected) => {
    setChoice(next); setReviewSet(false); setLoaded(null); setPicked(null); setPanel("current"); setDetailView("compare"); setClassFilter(-1); setTargetSlot(-1); setFitting([]); setProfileError(false); setPage(1); setCategory("all"); setFilterSlot(-1); setQuery("");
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
  const slotOptions = useMemo(() => profile ? optionsBySlot(available, profile.equipment) : null, [available, profile]);
  const bySlot = panel === "slot" && !!profile;
  const sets = useMemo(() => profile ? donorSets(available) : [], [available, profile]);
  const selectedSet = reviewSet && sets.find(([, pieces]) =>
    pieces.every(p => fitting.some(t => t.slot === p.slot && t.item.entry === p.item.entry)))?.[0];
  const groupItems = useMemo(() => available.filter(item => category === "all" || item.category === category), [available, category]);
  const filtered = useMemo(() => groupItems.filter(item => (filterSlot < 0 || itemSlots(item).includes(filterSlot)) && ((item.name ?? "") + " " + item.entry).toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())), [groupItems, filterSlot, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 24)), currentPage = Math.min(page, pages);
  const shown = bySlot ? slotOptions?.get(filterSlot) ?? [] : filtered.slice((currentPage - 1) * 24, currentPage * 24);
  const candidate = shown.find(item => item.entry === picked) ?? shown[0] ?? null;
  const slots = candidate ? itemSlots(candidate) : [];
  const selectedSlot = slots.includes(targetSlot) ? targetSlot : slots.includes(filterSlot) ? filterSlot : slots[0] ?? -1;
  const equipped = profile?.equipment.find(item => item.slot === selectedSlot);
  const comparison = candidate ? compareItems(equipped, candidate) : null;
  const currentLook = profile?.transmogs?.find(change => change.slot === selectedSlot);
  const trial = useMemo(() => profile && candidate && isVisual(candidate, selectedSlot)
    ? tryAppearance(profile, candidate, selectedSlot) : null, [profile, candidate, selectedSlot]);
  const visualPieces = useMemo(() => fitting.filter(piece => isVisual(piece.item, piece.slot)), [fitting]);
  const appearance = useMemo(() => profile && visualPieces.length
    ? tryOutfit({ ...profile, transmogs: null }, visualPieces) ?? profile.appearance : profile?.appearance, [profile, visualPieces]);
  const transmogs = profile?.transmogs?.filter(change => !visualPieces.some(piece => piece.slot === change.slot));
  const trying = !!candidate && fitting.some(piece => piece.slot === selectedSlot && piece.item.entry === candidate.entry);
  const g = gearCopy[language], t = roomCopy[language];
  const f = fittingCopy[language];
  const canCompare = !!profile && selectedSlot >= 0;
  const showStats = !appearance || !!fitting.length;
  const scrollToPanel = (panel: HTMLElement | null) => {
    if (!matchMedia("(max-width: 1180px)").matches && panel && panel.getBoundingClientRect().top >= 80) return;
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
    setReviewSet(false);
    setPicked(item.entry); setTargetSlot(-1); setDetailView("compare");
    scrollToPanel(details.current);
  };
  const compareSlot = (slot: number) => {
    setReviewSet(false);
    setPanel("slot");
    setDetailView("compare");
    setCategory("all");
    setQuery("");
    setFilterSlot(slot);
    changePage();
    scrollToPanel(document.getElementById("donor-catalog"));
  };
  const showCatalog = () => {
    setReviewSet(false);
    setPanel("donor"); setQuery(""); setFilterSlot(-1); setCategory("all"); changePage();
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
      <a onClick={() => setPanel("current")} href="#donor-catalog"><Sword size={16}/>{profile ? a.gear : t.catalog}</a>
      <a href="#donor-item"><Shield size={16}/>{d.compare}</a>
    </nav>
    <div className={styles.workbench}>
      <div className={styles.catalog} id="donor-catalog">
        {profile ? <div className={styles.wardrobeTabs} role="group" aria-label={a.gear}>
          <button aria-pressed={panel === "current"} onClick={() => setPanel("current")}>{t.gear}</button>
          <button aria-pressed={panel !== "current"} onClick={showCatalog}>{f.browse}</button>
        </div> : <div className={styles.panelHeading}><h2><Sword size={18}/>{t.catalog}</h2>{catalog && <span aria-live="polite">{filtered.length}</span>}</div>}
        {profile && panel === "current" ? <>
          {!!sets.length && <div className={styles.sets}>
            <span>{f.sets}</span>
            {sets.map(([name, pieces]) => {
              const worn = pieces.every(p => profile.equipment.some(g => g.slot === p.slot && g.entry === p.item.entry));
              const active = pieces.every(p => fitting.some(t => t.slot === p.slot && t.item.entry === p.item.entry));
              return <button key={name} aria-pressed={active} onClick={() => {
                setFitting(previous => active ? previous.filter(t => !pieces.some(p => p.slot === t.slot)) : fitSet(previous, pieces));
                setReviewSet(!active);
                revealModel();
              }}>{active ? <Check size={16}/> : <Shield size={16}/>}{name} · {worn ? f.equipped : pieces.length + " " + c.count}</button>;
            })}
          </div>}
          <p className={styles.slotHelp}>{f.guide}</p>
          <div className={styles.grid + " " + styles.worn} key={profile.character.id}>
            {profile.equipment.map(gear => {
              const look = profile.transmogs?.find(change => change.slot === gear.slot);
              const count = slotOptions?.get(gear.slot)?.length ?? 0;
              return <button key={gear.slot} className={styles.card} disabled={!count} aria-controls="donor-catalog"
                aria-pressed={!selectedSet && selectedSlot === gear.slot} onClick={() => compareSlot(gear.slot)}>
                <ItemIcon displayId={gear.displayId} size={40}/>
                <span><small>{a.slots[gear.slot]}</small>
                  <strong>{gear.name ? shortName(gear.name) : "#" + gear.entry}</strong>
                  {look && <small className={styles.transmog}>{f.look} · {look.name ? shortName(look.name) : "#" + look.appearanceEntry}</small>}
                  {catalog && !count && <small>{f.none}</small>}
                </span>
                {!!count && <span className={styles.optionCount} title={count + " " + (count === 1 ? f.one : f.many)}>
                  {count}<span className={styles.srOnly}> {count === 1 ? f.one : f.many}</span><span aria-hidden="true">›</span>
                </span>}
              </button>;
            })}
            {!profile.equipment.length && <p className={styles.slotHelp}>{a.emptySlot}</p>}
          </div>
          <button className={styles.browse} onClick={showCatalog}><Sword size={17}/>{f.browse}<ArrowUpRight size={14}/></button>
        </> : !catalog ? <div className={styles.notice} role="status">{catalogFailed ? c.catalogError : a.loading}

          {catalogFailed && <button className={styles.button} onClick={retryCatalog}>{a.retry}</button>}
        </div> : <>
        {bySlot ? <div className={styles.slotSummary} aria-live="polite">
          <h2>{a.slots[filterSlot]}</h2>
          <span>{shown.length} {shown.length === 1 ? f.one : f.many}</span>
          {equipped && <p>{t.gear} · <strong>{shortName(equipped.name)}</strong></p>}
        </div> : <>
        <div className={styles.searchBox}><MagnifyingGlass size={16}/><input aria-label={c.search} type="search" value={query} onChange={event => {setQuery(event.target.value);changePage();}} placeholder={dc.placeholder}/></div>
        <div className={styles.categories} role="group" aria-label={d.category}><button aria-pressed={category === "all"} onClick={() => {setCategory("all");setFilterSlot(-1);changePage();}}>{d.all}</button>{donorCategories.filter(group=>available.some(item=>item.category===group)).map(group=><button key={group} aria-pressed={category === group} onClick={() => {setCategory(group);setFilterSlot(-1);changePage();}}>{dc.categories[group]}</button>)}</div>
        <div className={styles.filters}>
          {!profile && <label>{dc.class}<select value={classFilter} onChange={event=>{setClassFilter(Number(event.target.value));changePage();}}><option value={-1}>{c.allClasses}</option>{Object.entries(a.classes).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
          <label>{c.slot}<select value={filterSlot} onChange={event=>{setFilterSlot(Number(event.target.value));changePage();}}><option value={-1}>{d.all}</option>{a.slots.map((slot,index)=>groupItems.some(item => itemSlots(item).includes(index)) && <option key={index} value={index}>{slot}</option>)}</select></label>
        </div>
        </>}
        <div ref={itemList} className={styles.grid} aria-label={bySlot ? a.slots[filterSlot] : f.browse} role="group">
          {shown.map(item => {
            const slots = itemSlots(item);
            const slot = slots.includes(filterSlot) ? filterSlot : slots[0];
            const current = profile?.equipment.some(gear => gear.entry === item.entry && (!bySlot || gear.slot === slot));
            const primary = bySlot ? item.stats.filter(stat => [3,4,5,6].includes(stat.type)).slice(0,2) : [];
            return <button key={item.entry} className={styles.card} aria-pressed={candidate?.entry === item.entry}
              aria-controls="donor-item" onClick={()=>selectItem(item)}>
              <ItemIcon displayId={item.displayId} size={40}/>
              <span>
                <strong>{shortName(item.name)}</strong>
                {bySlot ? <>
                  {primary.length > 0 && <small className={styles.primaryStats}>{primary.map(stat =>
                    itemStatLabel(stat.type,language) + " " + number(stat.value)).join(" · ")}</small>}
                  <small>#{item.entry} · {current ? f.equipped : d.compare}</small>
                </> : <small>{slots.length ? a.slots[slot] : dc.categories[item.category]} · {current ? c.current : a.level + " " + (item.requiredLevel ?? "—")}</small>}
              </span>
              {candidate?.entry === item.entry ? <Check className={styles.cardArrow} size={15}/> : <span className={styles.cardArrow}>›</span>}
            </button>;
          })}
        </div>
        {!shown.length && <div className={styles.emptySearch}><MagnifyingGlass size={25}/><p>{c.empty}</p><small>{d.noResult}</small><button className={styles.button} onClick={()=>{setClassFilter(-1);showCatalog();}}>{d.clear}</button></div>}
        {bySlot ? <button className={styles.browse} onClick={() => setPanel("current")}>
          <ArrowLeft size={16}/>{t.gear}
        </button> : <div className={styles.catalogFooter}>{pages>1 ? <div className={styles.pager}><button aria-label={a.previous} disabled={currentPage===1} onClick={()=>changePage(currentPage-1)}>←</button><span>{currentPage} / {pages}</span><button aria-label={a.next} disabled={currentPage===pages} onClick={()=>changePage(currentPage+1)}>→</button></div> : <span>{filtered.length} {filtered.length === 1 ? ({es:"objeto",en:"item",pt:"item", ru: "предмет", it: "oggetto", de: "Gegenstand"}[language]) : c.count}</span>}<small>{profile ? c.compatible : c.all}</small></div>}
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
              : transmogs?.length ? undefined : t.gear}/>
            : <div role="status" className={styles.notice}>{t.missing}
              <button className={styles.button} onClick={() => setRetry(value => value + 1)}>{a.retry}</button>
            </div>}

          {fitting.length > 0 && <div className={styles.fitting}>
            <div>{fitting.map(piece => <button key={piece.slot} onClick={() => setFitting(previous => previous.filter(value => value.slot !== piece.slot))}
              aria-label={d.remove + " · " + shortName(piece.item.name) + " · " + a.slots[piece.slot]} title={a.slots[piece.slot] + " · " + shortName(piece.item.name)}>
              <ItemIcon displayId={piece.item.displayId} size={28}/>{a.slots[piece.slot]}<X size={12}/>
            </button>)}</div>
            {!selectedSet && <button className={styles.restore} onClick={() => { setFitting([]); setReviewSet(false); revealModel(); }}><ArrowsClockwise size={14}/>{g.reset}</button>}
          </div>}
          {selectedSet ? <a href="#donor-item" className={styles.setLink}>{f.changes} · {selectedSet} <ArrowUpRight size={14}/></a> :
          <details key={fitting.map(p => p.slot + "-" + p.item.entry).join(",")} className={styles.totals} open={showStats} id="donor-stats">
            <summary>{fitting.length ? f.changes : t.stats}</summary>
            <GearTrial profile={profile} fitting={fitting} language={language}/>
          </details>}
        </> : <div className={styles.placeholder} role="status">
          <Image src="/warcraft/crest.webp" width={200} height={133} alt=""/>
          {choice ? <><h3>{choice.name}</h3><p>{profileError ? c.profileError : a.loading}</p>
            {profileError && <button className={styles.button} onClick={() => setRetry(value => value + 1)}>{a.retry}</button>}</>
            : <><h3>{d.character}</h3><p>{d.chooseModel}</p></>}
        </div>}
      </div>
      <div className={styles.details} ref={details} id="donor-item">
        {profile && selectedSet ? <>
          <div className={styles.panelHeading}><h2><Shield size={18}/>{f.changes}</h2></div>
          <div className={styles.itemHeading}><div><span className={styles.rarity}>Donor</span><h3>{selectedSet}</h3></div></div>
          <div id="donor-stats"><GearTrial profile={profile} fitting={fitting} language={language}/></div>
          <div className={styles.itemActions}><button className={styles.primary} onClick={() => {setFitting([]); setReviewSet(false); revealModel();}}>
            <ArrowsClockwise size={16}/>{g.reset}
          </button></div>
          <a className={styles.mobileBack} onClick={bySlot ? undefined : showCatalog} href="#donor-catalog"><ArrowLeft size={14}/>{bySlot ? a.slots[filterSlot] + " · " + (shown.length === 1 ? f.one : f.many) : d.back}</a>
        </> : <>
        <div className={styles.panelHeading}><h2><Shield size={18}/>{candidate && canCompare ? a.slots[selectedSlot] + " · Donor" : d.inspect}</h2><span>{candidate ? `#${candidate.entry}` : "DONOR"}</span></div>
        {!candidate ? <div className={styles.placeholder}><Shield size={44}/><h3>{a.gear}</h3><p>{catalog ? c.select : catalogFailed ? c.catalogError : a.loading}</p></div> : <>
          <div className={styles.itemHeading}><ItemIcon displayId={candidate.displayId} size={56}/><div><span className={styles.rarity}>{dc.quality[candidate.quality ?? 4]} · {dc.categories[candidate.category]}</span><h3>{shortName(candidate.name)}</h3></div></div>
          <div className={styles.itemActions}>
            {canCompare && !bySlot && slots.length > 1 && <label>{c.compare}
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
            : <div className={styles.comparison}>
                <p className={styles.equipped}><ItemIcon displayId={equipped?.displayId} size={36}/>
                  <span><small>{c.current} · {a.slots[selectedSlot]}</small>{equipped ? shortName(equipped.name) : a.emptySlot}
                    {currentLook && <small className={styles.transmog}>{f.look} · {shortName(currentLook.name)}</small>}
                  </span>
                </p>
                {comparison === null ? <p className={styles.notice}>{c.cannotCompare}</p>
                  : equipped?.entry === candidate.entry ? <p className={styles.same}>{f.same}</p>
                  : comparison.length ? <>
                    <div className={styles.legend}><span>{c.current} → {c.candidate}</span><span>{c.difference}</span></div>
                    <dl className={styles.deltas}>{comparison.map(row => <div key={row.key}>
                      <dt>{row.statType === undefined ? row.key === "armor" ? a.statLabels.armor : "DPS" : itemStatLabel(row.statType,language)}</dt>
                      <dd><span>{number(row.current)} → <b>{number(row.candidate)}</b></span>
                        <strong className={row.delta > 0 ? styles.gain : row.delta < 0 ? styles.loss : styles.neutral}>
                          {row.delta > 0 ? "+" : ""}{number(row.delta)}
                        </strong>
                      </dd>
                    </div>)}</dl>
                  </> : <p>{c.emptyStats}</p>}
                <p className={styles.muted}>{c.compareNote}</p>
              </div>}
          </div>
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={styles.itemContact}><DiscordLogo size={15}/>{d.contactItem}<ArrowUpRight size={13}/></a>
          <a className={styles.mobileBack} onClick={bySlot ? undefined : showCatalog} href="#donor-catalog"><ArrowLeft size={14}/>{bySlot ? a.slots[filterSlot] + " · " + (shown.length === 1 ? f.one : f.many) : d.back}</a>
        </>}
        </>}
      </div>
    </div>
    <p className={styles.requirementNote}><Shield size={14}/>{c.requirements}</p>
    <section className={styles.donate}><div className={styles.discordEmblem} aria-hidden="true"><DiscordLogo size={35} weight="duotone"/></div><div><p className={styles.kicker}>{d.support}</p><h2>{d.donate}</h2><p>{d.donateBody}</p></div><a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{d.discord}<ArrowUpRight size={18} aria-hidden="true"/></a></section>
    {catalog && <p className={styles.updated}>{c.updated} · <time dateTime={catalog.exportedAt}>{new Date(catalog.exportedAt).toLocaleDateString(language,{timeZone:"UTC"})}</time></p>}
  </section>;
}
