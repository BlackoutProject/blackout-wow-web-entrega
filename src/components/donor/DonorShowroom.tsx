"use client";

import dynamic from "next/dynamic";
import { preparePortrait } from "@/components/armory/prepare-portrait";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowLeft, ArrowDown, MagnifyingGlass, Sword, Shield, Check, X, DiscordLogo, Plus, ArrowsClockwise, CaretDown, Stack } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage, type AppLanguage } from "@/i18n/settings";
import { characterName } from "@/lib/donor/roster";
import { accountSignal } from "@/lib/session-renewal";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { armoryCopy, classColors, itemStatLabel } from "@/lib/armory/copy";
import type { ArmoryListing, ArmoryProfile } from "@/lib/armory/types";
import { type DonorCatalogData, type DonorItem } from "@/lib/donor/catalog";
import { donorSets, fitSet, fittingSlots, compareOutfits, donorOutfit, matchesCharacter, optionsBySlot, togglePiece, showsOnModel, type FittingPiece, type CharacterChoice } from "@/lib/donor/showroom";
import { atelierCopy } from "@/lib/donor/atelier-copy";
import { showroomCopy } from "@/lib/donor/showroom-copy";
import { ItemIcon } from "@/components/armory/ItemIcon";
import { ItemAttributes } from "@/components/armory/ItemAttributes";
import styles from "./DonorShowroom.module.css";
import { fetchCharacters } from "./CharacterShortcut";

const CharacterViewer = dynamic(() => import("@/components/armory/CharacterViewer"), { ssr: false });
const fittingCopy = {
  es: { sets: "Probar set Donor", equipped: "Ya equipado", look: "Transfiguración", browse: "Catálogo Donor" },
  en: { sets: "Try a Donor set", equipped: "Already equipped", look: "Transmog", browse: "Donor catalog" },
  pt: { sets: "Provar conjunto Donor", equipped: "Já equipado", look: "Transmogrificação", browse: "Catálogo Donor" },
  ru: { sets: "Примерить комплект Donor", equipped: "Уже надето", look: "Трансмогрификация", browse: "Каталог Donor" },
  it: { sets: "Prova un set Donor", equipped: "Già equipaggiato", look: "Trasmogrificazione", browse: "Catalogo Donor" },
  de: { sets: "Donor-Set anprobieren", equipped: "Bereits angelegt", look: "Transmog", browse: "Donor-Katalog" },
  fr: { sets: "Essayer un ensemble Donor", equipped: "Déjà équipé", look: "Transmogrification", browse: "Catalogue Donor" },
};

const shortName = (name: string | null) => (name ?? "—").replace(/^Blackout-WoW\s+(?:Donor\s+)?/i, "");
async function publicJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal: accountSignal(20000, signal), cache: "no-store" });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

const roomCopy = {
  es: { mine: "Mis personajes de Blackout", lookup: "Buscar en la Armería", find: "Ver en 3D", example: "Nombre exacto", public: "Vista pública", missing: "Este personaje aún no tiene un modelo disponible. Puedes comparar los atributos del equipo.", noAccount: "No encontramos personajes de esta cuenta en el reino actual.", gear: "Equipo actual", noMatch: "No encontramos ese nombre en Blackout." },
  en: { mine: "My Blackout characters", lookup: "Search the Armory", find: "View in 3D", example: "Exact name", public: "Public preview", missing: "This character has no model available yet. You can still compare gear stats.", noAccount: "We couldn’t find any characters for this account on the current realm.", gear: "Current gear", noMatch: "No character with this name was found on Blackout." },
  pt: { mine: "Meus personagens de Blackout", lookup: "Buscar no Arsenal", find: "Ver em 3D", example: "Nome exato", public: "Prévia pública", missing: "Este personagem ainda não tem um modelo disponível. Você pode comparar os atributos dos itens.", noAccount: "Não encontramos personagens desta conta no reino atual.", gear: "Equipamento atual", noMatch: "Não encontramos esse nome em Blackout." },
  ru: { mine: "Мои персонажи Blackout", lookup: "Искать в Оружейной", find: "Посмотреть в 3D", example: "Точное имя", public: "Открытый просмотр", missing: "Для этого персонажа пока нет модели. Сравнение характеристик экипировки доступно.", noAccount: "На текущем сервере у аккаунта нет персонажей.", gear: "Текущая экипировка", noMatch: "На Blackout нет персонажа с таким именем." },
  it: { mine: "I miei personaggi di Blackout", lookup: "Cerca nell’Armeria", find: "Vedi in 3D", example: "Nome esatto", public: "Anteprima pubblica", missing: "Il modello non è ancora disponibile. Puoi comunque confrontare le statistiche degli oggetti.", noAccount: "Nessun personaggio trovato nel reame attuale per questo account.", gear: "Equipaggiamento attuale", noMatch: "Personaggio non trovato su Blackout." },
  de: { mine: "Meine Blackout-Charaktere", lookup: "Im Arsenal suchen", find: "In 3D ansehen", example: "Genauer Name", public: "Öffentliche Vorschau", missing: "Für diesen Charakter ist noch kein Modell verfügbar. Du kannst die Ausrüstungswerte trotzdem vergleichen.", noAccount: "Für dieses Konto wurden keine Charaktere auf dem aktuellen Realm gefunden.", gear: "Aktuelle Ausrüstung", noMatch: "Kein Charakter mit diesem Namen auf Blackout gefunden." },
  fr: { mine: "Mes personnages sur Blackout", lookup: "Recherche en armurerie", find: "Voir en 3D", example: "Nom exact", public: "Aperçu public", missing: "Ce personnage n’a pas encore de modèle. Tu peux quand même comparer les caractéristiques de son équipement.", noAccount: "Aucun personnage trouvé pour ce compte sur le royaume actuel.", gear: "Équipement actuel", noMatch: "Aucun personnage de ce nom sur Blackout." },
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
  const extra = useRef<HTMLDetailsElement>(null);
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
    extra.current?.removeAttribute("open");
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
        {choices?.map(choice => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
      </select>
    </label>
    <details ref={extra} className={styles.search}>
      <summary><MagnifyingGlass size={17}/>{t.lookup}</summary>
      <form className={styles.lookup} onSubmit={event => {event.preventDefault(); void findCharacter();}}>
        <label>{t.lookup}<input type="search" autoComplete="off" placeholder={t.example} value={query} maxLength={14}
          onChange={event => {lookup.current?.abort(); setSearch(null); setQuery(event.target.value);}}/></label>
        <button type="submit" className={styles.button} disabled={search === "searching"}><MagnifyingGlass size={16}/>{t.find}</button>
      </form>
    </details>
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
  const c = showroomCopy[language], a = armoryCopy[language], d = atelierCopy[language];
  const [choice, setChoice] = useState<Selected | null>(null);
  const [loaded, setLoaded] = useState<{profile: ArmoryProfile; language: AppLanguage} | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [retry, setRetry] = useState(0);
  const profile = loaded?.language === language && loaded.profile.character.id === choice?.id ? loaded.profile : null;
  const choose = useCallback((next: Selected) => {
    setChoice({...next});
    setLoaded(null);
    setProfileError(false);
  }, []);
  useEffect(() => {
    if (!choice) return;
    const controller = new AbortController();
    setProfileError(false);
    void publicJson<ArmoryProfile>(`/api/armory/new/${choice.id}?lang=${language}`, controller.signal).then(result => {
      if (result.character.source !== "new" || result.character.id !== choice.id || characterName(result.character.name) !== characterName(choice.name)) throw new Error("character_mismatch");
      if (!controller.signal.aborted) {
        setLoaded({profile: result, language});
      }
    }).catch(() => { if (!controller.signal.aborted) { setLoaded(null); setProfileError(true); } });
    preparePortrait();
    return () => controller.abort();
  }, [choice, language, retry]);

  return <section id="donor" className={styles.showroom} aria-labelledby="showroom-title">
    <header className={styles.top}>
      <div>
        <Link href="/cuenta"><ArrowLeft size={14}/>{d.home}</Link>
        <h1 id="showroom-title">Showroom <em>Donor</em></h1>
      </div>
      <CharacterPicker accessToken={accessToken} language={language} selected={choice} onSelect={choose}/>
      <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={styles.discord}>
        <DiscordLogo size={19}/>{d.discord}<ArrowUpRight size={15}/>
      </a>
    </header>
    {profile ? <Wardrobe key={"outfit-"+profile.character.id} profile={profile} language={language} preview={!!choice?.preview}
      catalog={catalog} catalogFailed={catalogFailed} retryCatalog={retryCatalog} retry={()=>setRetry(n=>n+1)}/>
      : <div className={styles.placeholder} role="status">
        <Image src="/warcraft/crest.webp" width={156} height={104} alt=""/>
        <h2>{choice?.name ?? c.choose}</h2>
        <p>{!choice ? d.chooseModel : profileError ? c.profileError : a.loading}</p>
        {profileError && <button className={styles.button} onClick={() => setRetry(n => n + 1)}>{a.retry}</button>}
      </div>}
    {catalog && <ItemLibrary key={"library-"+choice?.id} catalog={catalog} profile={profile} language={language}/>}
  </section>;
}

const labels = {
  es: {start:"Probar Donor", clear:"Quitar todo", all:"Todas las ranuras", instruct:"Elige una pieza o un set completo.", stats:"Comparar atributos", current:"Actual", stat:"Atributo", blank:"Sin equipo", full:"Set completo", accessory:"Solo atributos", note:"La columna Donor solo suma las piezas de la prueba. No incluye talentos, gemas, encantamientos ni efectos."},
  en: {start:"Try Donor", clear:"Remove all", all:"All slots", instruct:"Choose an item or a full set.", stats:"Compare stats", current:"Current", stat:"Stat", blank:"No gear", full:"Full set", accessory:"Stats only", note:"The Donor column includes only the pieces you try on. Talents, gems, enchants and effects are excluded."},
  pt: {start:"Provar Donor", clear:"Remover tudo", all:"Todos os espaços", instruct:"Escolha uma peça ou um conjunto completo.", stats:"Comparar atributos", current:"Atual", stat:"Atributo", blank:"Sem equipamento", full:"Conjunto completo", accessory:"Só atributos", note:"A coluna Donor soma apenas as peças em teste. Talentos, gemas, encantamentos e efeitos ficam de fora."},
  ru: {start:"Примерить Donor", clear:"Снять всё", all:"Все ячейки", instruct:"Выбери предмет или целый комплект.", stats:"Сравнение характеристик", current:"Сейчас", stat:"Характеристика", blank:"Без экипировки", full:"Весь комплект", accessory:"Только характеристики", note:"В столбце Donor учитываются только примеряемые предметы. Таланты, камни, чары и эффекты не учитываются."},
  it: {start:"Prova Donor", clear:"Togli tutto", all:"Tutti gli slot", instruct:"Scegli un oggetto o un set completo.", stats:"Confronta statistiche", current:"Attuale", stat:"Statistica", blank:"Senza equipaggiamento", full:"Set completo", accessory:"Solo statistiche", note:"La colonna Donor include solo i pezzi in prova. Talenti, gemme, incantamenti ed effetti sono esclusi."},
  de: {start:"Donor anprobieren", clear:"Alles ablegen", all:"Alle Plätze", instruct:"Wähle ein Teil oder ein ganzes Set.", stats:"Werte vergleichen", current:"Aktuell", stat:"Wert", blank:"Ohne Ausrüstung", full:"Ganzes Set", accessory:"Nur Werte", note:"Die Spalte Donor zählt nur die anprobierten Teile. Talente, Edelsteine, Verzauberungen und Effekte sind ausgenommen."},
  fr: {start:"Essayer le set Donor", clear:"Tout retirer", all:"Tous les emplacements", instruct:"Choisis une pièce ou un ensemble complet.", stats:"Comparer les caractéristiques", current:"Actuel", stat:"Caractéristique", blank:"Sans équipement", full:"Ensemble complet", accessory:"Caractéristiques seules", note:"La colonne Donor comprend uniquement les pièces essayées, hors talents, gemmes, enchantements et effets."},
};

type WardrobeProps = {
  language: AppLanguage;
  profile: ArmoryProfile;
  preview: boolean;
  catalog: DonorCatalogData | null;
  catalogFailed: boolean;
  retryCatalog: () => void;
  retry: () => void;
};

function Wardrobe({profile, language, preview, catalog, catalogFailed, retryCatalog, retry}: WardrobeProps) {
  const {character, equipment, transmogs} = profile;
  const a = armoryCopy[language], d = atelierCopy[language], c = showroomCopy[language];
  const t = roomCopy[language], f = fittingCopy[language], l = labels[language];
  const [side, setSide] = useState<"current"|"donor">("current");
  const [trial, setTrial] = useState<FittingPiece[]>([]);
  const [trying, setTrying] = useState(false);
  const [filter, setFilter] = useState(-1);
  const options = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const compatible = useMemo(() => (catalog?.items ?? []).filter(item => matchesCharacter(item,character)), [catalog,character]);
  const sets = useMemo(() => donorSets(compatible), [compatible]);
  const slots = useMemo(() => optionsBySlot(compatible,equipment), [compatible,equipment]);
  const outfit = useMemo(() => donorOutfit(profile,trial),[profile,trial]);
  const appearance = trying ? outfit.appearance : profile.appearance;
  const count = trial.length;
  const activeSet = sets.find(([,items]) => items.every(({slot,item}) =>
    trial.some(piece => piece.slot === slot && piece.item.entry === item.entry)));
  const trialLabel = count ? count+" "+(count === 1 ? d.fittingOne : d.fitting) : l.blank;
  const donorName = (item: DonorItem) => shortName(equipment.find(i=>i.entry===item.entry)?.name || item.name);
  const jump = () => {
    if (!window.matchMedia("(max-width: 930px)").matches) return;
    if ((stage.current?.getBoundingClientRect().top ?? 94) < 72) {
      stage.current?.scrollIntoView({block:"start",behavior:"instant"});
    }
  };
  function filterSlot(slot:number) {
    setFilter(slot);
    setSide("donor");
    options.current?.scrollTo({top:0,behavior:"instant"});
  }
  function showCurrent() {
    setTrying(false);
    setSide("current");
    setFilter(-1);
    jump();
  }
  function showTrial() {
    setTrying(true);
    setSide("donor");
    jump();
  }
  function pick(piece:FittingPiece) {
    setTrial(old => togglePiece(old,piece));
    showTrial();
  }
  function wearSet(name:string) {
    const set = sets.find(([key]) => key === name);
    if (!set) return;
    setTrial(old => fitSet(old,set[1]));
    filterSlot(-1);
    showTrial();
  }
  return <>
    <div className={styles.layout} data-side={side}>
      <section className={styles.current} aria-label={t.gear} id="donor-current">
        <h2 className={styles.panelTitle}><Shield size={21}/>{t.gear}<span>{equipment.length}</span></h2>
        <div className={styles.scroll}>
          {fittingSlots.map(slot => {
            const item = equipment.find(piece => piece.slot === slot);
            const look = transmogs?.find(piece => piece.slot === slot);
            const choices = slots.get(slot)?.length ?? 0;
            if (!item && !choices) return null;
            return <button key={slot} className={styles.row} disabled={!choices} data-slot={slot}
              aria-pressed={filter === slot} aria-controls="donor-catalog"
              onClick={event => {
                const reset = filter === slot && side === "donor";
                filterSlot(reset ? -1 : slot);
                const keyboard = event.detail === 0;
                requestAnimationFrame(() => {
                  const panel = options.current;
                  if (keyboard && !reset) panel?.querySelector("button")?.focus({preventScroll:true});
                  if (keyboard || window.matchMedia("(max-width: 930px)").matches) {
                    panel?.closest("section")?.scrollIntoView({block:"nearest",behavior:"instant"});
                  }
                });
              }}>
              <ItemIcon displayId={item?.displayId} size={38}/>
              <span className={styles.itemText}>
                <small>{a.slots[slot]}</small>
                <strong>{item ? item.name ? shortName(item.name) : "#"+item.entry : a.emptySlot}</strong>
                {look && <small className={styles.look} title={[f.look, look.name].filter(Boolean).join(" · ")}>
                  {look.name && !/^(?:Art Template |Monster - |Unused |Deprecated )|\bNYI\b/i.test(look.name)
                    ? shortName(look.name) : f.look+" #"+look.appearanceEntry}
                </small>}
              </span>
              {!!choices && <span className={styles.next} aria-hidden="true">›</span>}
            </button>;
          })}
          {!equipment.length && <p className={styles.notice}>{a.emptySlot}</p>}
        </div>
      </section>
      <div ref={stage} className={styles.stage} id="donor-model">
        <header className={styles.hero}>
          <Link href={"/armeria/personaje/new/"+character.id} style={{color:classColors[character.classId]}}>
            {character.name}<ArrowUpRight size={16}/>
          </Link>
          <p>{preview && t.public+" · "}{a.level} {character.level} · {a.races[character.race]} · {a.classes[character.classId]}</p>
        </header>
        <div className={styles.mode} role="group" aria-label={d.preview}>
          <button type="button" aria-pressed={!trying} aria-controls="donor-current donor-model" onClick={showCurrent}>
            <Shield size={17}/>{t.gear}
          </button>
          <button type="button" data-trial aria-pressed={trying} aria-controls="donor-catalog donor-model" onClick={showTrial} disabled={!catalog || !slots.size}>
            <Sword size={18}/>{count ? "Donor · "+count : l.start}
          </button>
        </div>
        {appearance ? <CharacterViewer showroom appearance={appearance} name={character.name}
          transmogs={trying ? undefined : transmogs} language={language}
          appearanceNote={trying && !count ? l.instruct : ""}/>
          : <p role="status" className={styles.notice}>{t.missing} <button className={styles.button} onClick={retry}>{a.retry}</button></p>}
        <div className={styles.tray} aria-live="polite">
          {count > 0 && trying && <>
            <a className={styles.reset} href="#donor-stats">{l.stats}<ArrowDown size={16} aria-hidden/></a>
            <button type="button" className={styles.reset} onClick={()=>{setTrial([]);setTrying(true);filterSlot(-1)}}>
              <ArrowsClockwise size={16}/>{l.clear}
            </button>
            <div className={styles.chips}>
              {trial.map(({slot,item})=><button key={slot} type="button" onClick={()=>pick({slot,item})}
                title={a.slots[slot]+" · "+donorName(item)}
                aria-label={d.remove+" · "+a.slots[slot]+" · "+donorName(item)}>
                <ItemIcon displayId={item.displayId} size={31}/><X size={12}/></button>)}
            </div>
          </>}
        </div>
      </div>
      <section className={styles.donor} id="donor-catalog" aria-label={f.browse}>
        <h2 className={styles.panelTitle}><Sword size={21}/>Donor<span>{count > 0 ? trialLabel : ""}</span></h2>
        {side === "donor" && !trying && <button type="button" className={styles.backToGear} onClick={showCurrent} aria-controls="donor-current">
          <ArrowLeft size={17} aria-hidden/>{t.gear}
        </button>}
        {!catalog ? <div className={styles.notice} role="status">{catalogFailed ? c.catalogError : a.loading}
          {catalogFailed && <button className={styles.button} onClick={retryCatalog}>{a.retry}</button>}</div>
          : !slots.size ? <p className={styles.notice}>{c.empty} · {c.compatible}</p> : <>
          <div className={styles.filters}>
            <select aria-label={c.slot} value={filter} onChange={event=>filterSlot(Number(event.target.value))}>
              <option value={-1}>{l.all}</option>
              {fittingSlots.filter(slot=>slots.has(slot)).map(slot=>
                <option key={slot} value={slot}>{a.slots[slot]} ({slots.get(slot)!.length})</option>)}
            </select>
            {sets.length===1 ? <button className={styles.set} onClick={()=>wearSet(sets[0][0])} aria-pressed={!!activeSet}>
              {activeSet ? <Check size={16}/> : <Stack size={16}/>}{l.full}
            </button> : sets.length>1 ? <select aria-label={f.sets} value={activeSet?.[0] ?? ""} onChange={event=>wearSet(event.target.value)}>
              <option value="" disabled>{l.full}</option>
              {sets.map(([name])=><option key={name}>{name}</option>)}
            </select> : null}
          </div>
          <div className={styles.scroll} ref={options}>
            {fittingSlots.filter(slot=>filter<0||filter===slot).flatMap(slot=>(slots.get(slot)??[]).map(item=>{
              const used = trial.some(t=>t.slot===slot && t.item.entry===item.entry);
              return <button key={slot+"-"+item.entry} className={styles.row} data-slot={slot} data-entry={item.entry}
                aria-pressed={used} aria-controls={count ? "donor-model donor-stats" : "donor-model"} onClick={()=>pick({slot,item})}>
                <ItemIcon displayId={item.displayId} size={38}/>
                <span className={styles.itemText}>
                  <small>{a.slots[slot]}{!showsOnModel(item,slot) && " · "+l.accessory}</small>
                  <strong>{donorName(item)}</strong>
                  {equipment.some(i=>i.entry===item.entry && i.slot===slot) && <small>{f.equipped}</small>}
                </span>
                <span className={styles.add} aria-hidden="true">{used ? <Check size={16} weight="bold"/> : <Plus size={16}/>}</span>
              </button>;
            }))}
          </div>
        </>}
      </section>
    </div>
    {count > 0 && <Comparison language={language} profile={profile} items={outfit.equipment}/>}
  </>;
}

function Comparison({profile, items, language}: {
  profile: ArmoryProfile; items: DonorItem[]; language: AppLanguage;
}) {
  const c = showroomCopy[language], l = labels[language], a = armoryCopy[language];
  const rows = compareOutfits(profile.equipment,items);
  const number = (value:number) => value.toLocaleString(language,{maximumFractionDigits:2});
  const incomplete = profile.equipment.some(item=>!item.name);
  return <section className={styles.comparison} id="donor-stats" aria-labelledby="donor-comparison">
    <h2 id="donor-comparison">{l.stats}</h2>
    <p>{incomplete ? c.cannotCompare : l.note}</p>
    {!rows.length ? <p>{c.emptyStats}</p> : <table>
      <thead><tr>
        <th scope="col">{l.stat}</th>
        <th scope="col">{l.current} ({profile.equipment.length})</th>
        <th scope="col">Donor ({items.length})</th>
        <th scope="col">{c.difference}</th>
      </tr></thead>
      <tbody>{rows.map(row=>{
        const label = row.statType !== undefined ? itemStatLabel(row.statType,language)
          : row.key === "armor" ? a.statLabels.armor : "DPS · "+a.slots[Number(row.key.slice(4))];
        const diff = Math.round(row.delta*100)/100;
        return <tr key={row.key} data-stat={row.key}>
          <th scope="row">{label}</th>
          <td>{incomplete ? "—" : number(row.current)}</td>
          <td>{number(row.candidate)}</td>
          <td className={incomplete || !diff ? styles.neutral : diff>0 ? styles.gain : styles.loss}>
            {incomplete ? "—" : (diff>0?"+":"")+number(diff)}
          </td>
        </tr>;
      })}</tbody>
    </table>}
  </section>;
}

// Keep item details and non-wearable items accessible outside the fitting controls.
function ItemLibrary({catalog,profile,language}: {catalog:DonorCatalogData;profile:ArmoryProfile|null;language:AppLanguage}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const c=showroomCopy[language], a=armoryCopy[language], f=fittingCopy[language];
  const items = open ? catalog.items.filter(item => (!profile || matchesCharacter(item,profile.character)) &&
    (item.name+" "+item.entry).toLowerCase().includes(query.trim().toLowerCase())) : [];
  return <details className={styles.library} onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{f.browse}<CaretDown size={16}/></summary>
    {open && <>
      <input type="search" aria-label={c.search} placeholder={c.search} value={query} onChange={event=>setQuery(event.target.value)}/>
      <div className={styles.entries}>
        {items.map(item=><details key={item.entry}>
          <summary><ItemIcon displayId={item.displayId} size={30}/>{shortName(item.name)}<CaretDown size={14}/></summary>
          <ItemAttributes item={item} language={language}/>
          {item.containerSlots>0 && <p>{c.bags} · {item.containerSlots}</p>}
          {item.effects.length>0 && <p>{c.effects} · {item.effects.map(effect=>"#"+effect.id).join(", ")}</p>}
          <small>{a.itemLevel} {item.itemLevel ?? "—"} · #{item.entry}</small>
        </details>)}
        {!items.length && <p>{c.empty}</p>}
      </div>
      <p>{c.requirements}</p>
    </>}
  </details>;
}
