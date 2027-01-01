"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { CaretDown, ChartBar, Crown, Shield, Sword, UsersThree } from "@phosphor-icons/react";
import { armoryCopy, classColors } from "@/lib/armory/copy";
import { startArmoryPolling } from "@/lib/armory/refresh";
import type { RealmDemographics } from "@/lib/armory/types";
import type { RealmStatusPayload } from "@/lib/realm-public";
import styles from "./RealmOverview.module.css";

const labels = {
  es: { title: "El reino en cifras", subtitle: "La comunidad de Blackout, por dentro.", alliance: "Alianza", horde: "Horda", unknown: "Otras razas", characters: "personajes", online: "En línea", offline: "Desconectado", unavailable: "Estado no disponible", loading: "Consultando reino…", details: "Ver razas y clases", races: "Razas", classes: "Clases", census: "Distribución de personajes", empty: "Todavía no hay personajes en este grupo.", checked: "Estado consultado", total: "Personajes registrados" },
  en: { title: "The realm in numbers", subtitle: "A closer look at the Blackout community.", alliance: "Alliance", horde: "Horde", unknown: "Other races", characters: "characters", online: "Online", offline: "Offline", unavailable: "Status unavailable", loading: "Checking realm…", details: "Explore races and classes", races: "Races", classes: "Classes", census: "Character distribution", empty: "There are no characters in this group yet.", checked: "Status checked", total: "Registered characters" },
  pt: { title: "O reino em números", subtitle: "A comunidade Blackout vista de perto.", alliance: "Aliança", horde: "Horda", unknown: "Outras raças", characters: "personagens", online: "Online", offline: "Offline", unavailable: "Estado indisponível", loading: "Consultando reino…", details: "Ver raças e classes", races: "Raças", classes: "Classes", census: "Distribuição de personagens", empty: "Ainda não há personagens neste grupo.", checked: "Estado consultado", total: "Personagens registrados" },
  ru: { title: "Сервер в цифрах", subtitle: "Сообщество Blackout в деталях.", alliance: "Альянс", horde: "Орда", unknown: "Другие расы", characters: "персонажей", online: "В сети", offline: "Не в игре", unavailable: "Статус недоступен", loading: "Проверка сервера…", details: "Расы и классы", races: "Расы", classes: "Классы", census: "Распределение персонажей", empty: "В этой группе пока нет персонажей.", checked: "Статус проверен", total: "Зарегистрированные персонажи" },
  it: { title: "Il reame in numeri", subtitle: "La community di Blackout nel dettaglio.", alliance: "Alleanza", horde: "Orda", unknown: "Altre razze", characters: "personaggi", online: "Online", offline: "Offline", unavailable: "Stato non disponibile", loading: "Verifica del reame…", details: "Esplora razze e classi", races: "Razze", classes: "Classi", census: "Distribuzione dei personaggi", empty: "Non ci sono ancora personaggi in questo gruppo.", checked: "Stato verificato", total: "Personaggi registrati" },
  de: { title: "Der Realm in Zahlen", subtitle: "Die Blackout-Community im Detail.", alliance: "Allianz", horde: "Horde", unknown: "Andere Völker", characters: "Charaktere", online: "Online", offline: "Offline", unavailable: "Status nicht verfügbar", loading: "Realm wird geprüft…", details: "Völker und Klassen entdecken", races: "Völker", classes: "Klassen", census: "Charakterverteilung", empty: "In dieser Gruppe gibt es noch keine Charaktere.", checked: "Status geprüft", total: "Registrierte Charaktere" },
  fr: { title: "Le royaume en chiffres", subtitle: "Découvre la communauté de Blackout.", alliance: "Alliance", horde: "Horde", unknown: "Autres races", characters: "personnages", online: "En ligne", offline: "Hors ligne", unavailable: "État indisponible", loading: "Vérification du royaume…", details: "Explorer les races et les classes", races: "Races", classes: "Classes", census: "Répartition des personnages", empty: "Aucun personnage dans ce groupe pour le moment.", checked: "État vérifié", total: "Personnages enregistrés" },
};

export function RealmOverview({ demographics, language }: { demographics: RealmDemographics; language: import("@/i18n/settings").AppLanguage }) {
  const [expanded, setExpanded] = useState(false);
  const [realm, setRealm] = useState<RealmStatusPayload | null | undefined>();
  useEffect(() => startArmoryPolling<RealmStatusPayload>(async signal => {
    const response = await fetch("/api/realm-status", { signal, cache: "no-store" });
    if (!response.ok) throw new Error("unavailable");
    return response.json();
  }, result => setRealm(result.ok ? result.data : null)), []);
  const copy = labels[language], names = armoryCopy[language], population = demographics.community;
  const number = (value: number) => value.toLocaleString(language);
  const percent = (value: number) => population.total ? value / population.total * 100 : 0;
  const percentage = (value: number) => `${percent(value).toLocaleString(language, { maximumFractionDigits: 1 })}%`;
  const factions = [
    { key: "alliance", label: copy.alliance, count: population.factions.alliance, color: "#79b9f4", Icon: Shield },
    { key: "horde", label: copy.horde, count: population.factions.horde, color: "#f18e87", Icon: Sword },
    ...(population.factions.unknown ? [{ key: "unknown", label: copy.unknown, count: population.factions.unknown, color: "#c5b794", Icon: Crown }] : []),
  ];
  const online = realm?.realmStatus === "ONLINE";
  return <section className={styles.overview} aria-labelledby="realm-overview-title" data-expanded={expanded}>
    <header className={styles.heading}>
      <div>
        <h2 id="realm-overview-title">
          <span>{copy.title}</span>
          <button type="button" aria-expanded={expanded} aria-controls="realm-population" onClick={()=>setExpanded(value=>!value)}>
            {copy.title}<CaretDown size={16} aria-hidden/>
          </button>
        </h2>
        <p>{copy.subtitle}</p>
      </div>
      <div className={styles.server} data-status={realm?.realmStatus || "unknown"}>
        <span className={styles.status}><i aria-hidden="true"/>{realm === undefined ? copy.loading : realm === null ? copy.unavailable : online ? copy.online : copy.offline}</span>
        {realm?.checkedAt && <time dateTime={realm.checkedAt}>{copy.checked} · {new Date(realm.checkedAt).toLocaleTimeString(language, {hour: "2-digit", minute: "2-digit"})}</time>}
      </div>
    </header>
    <div id="realm-population" className={styles.population}>
      <div className={styles.censusSummary}><p>{copy.census} <strong>{number(population.total)} {copy.characters}</strong></p></div>
      <div className={styles.factions}>
        {factions.map(({key, label, count, color, Icon}) => <article key={key} style={{"--faction": color} as CSSProperties} data-faction={key}>
          <Icon size={34} weight="duotone" aria-hidden="true"/><div><h3>{label}</h3><p><strong>{number(count)}</strong> <span>{copy.characters}</span></p></div><b>{percentage(count)}</b>
          <span className={styles.factionTrack} aria-hidden="true"><i style={{width: `${percent(count)}%`}}/></span>
        </article>)}
      </div>
      <details className={styles.details}>
        <summary><ChartBar size={20}/><span>{copy.details}</span><CaretDown size={18}/></summary>
        <div className={styles.distributions}>
          {(["races", "classes"] as const).map(kind => <section key={kind} aria-label={copy[kind]}><h3><UsersThree size={19}/>{copy[kind]}<span>{number(population.total)} {copy.characters}</span></h3>
            {population[kind].length ? <ul>{population[kind].map(row => <li key={row.id} style={{"--bar": kind === "classes" ? classColors[row.id] || "#d8b484" : [1,3,4,7,11].includes(row.id) ? "#79b9f4" : [2,5,6,8,10].includes(row.id) ? "#f18e87" : "#c5b794"} as CSSProperties}>
              <div><span>{names[kind][row.id] || `${kind === "classes" ? names.characterClass : names.race} #${row.id}`}</span><strong>{number(row.count)}</strong><small>{percentage(row.count)}</small></div>
              <span className={styles.bar} aria-hidden="true"><i style={{width: `${percent(row.count)}%`}}/></span>
            </li>)}</ul> : <p className={styles.note}>{copy.empty}</p>}
          </section>)}
        </div>
      </details>
    </div>
  </section>;
}
