"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, MagnifyingGlass, Shield } from "@phosphor-icons/react";
import { resolveAppLanguage } from "@/i18n/settings";
import { armoryCopy } from "@/lib/armory/copy";
import type { ArmoryProfile } from "@/lib/armory/types";
import styles from "./ArmorySpotlight.module.css";

const Viewer = dynamic(() => import("./armory/CharacterViewer"), {
  ssr: false, loading: () => <Shield size={32} aria-hidden />,
});
const heroes = [
  { id: 10, name: "Druidmasters" },
  { id: 3, name: "Pewpewpain" },
  { id: 20, name: "Earthshatter" },
];
const labels = {
  es: ["Explora el equipo y las transfiguraciones de los personajes de Blackout.", "Ver ficha", "Ver todos los personajes"],
  en: ["Explore the gear and transmogs of Blackout characters.", "View profile", "View all characters"],
  pt: ["Conheça os equipamentos e as transmogrificações dos personagens de Blackout.", "Ver perfil", "Ver todos os personagens"],
  ru: ["Посмотри экипировку и облики персонажей Blackout.", "Профиль", "Все персонажи"],
  it: ["Scopri l’equipaggiamento e le trasmogrificazioni dei personaggi di Blackout.", "Vedi profilo", "Tutti i personaggi"],
  de: ["Entdecke die Ausrüstung und Transmogrifikationen der Charaktere auf Blackout.", "Zum Profil", "Alle Charaktere"],
};

export function ArmorySpotlight() {
  const { i18n } = useTranslation();
  const lang = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const a = armoryCopy[lang];
  const [intro, inspect, all] = labels[lang];
  const [id, select] = useState(heroes[0].id);
  const root = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [request, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; profile?: ArmoryProfile }>();
  const url = "/api/armory/new/" + id + "?lang=" + lang;
  const key = url + ":" + request;
  const current = result?.key === key ? result : undefined;
  const profile = current?.profile;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setVisible(true);
      observer.disconnect();
    }, { rootMargin: "160px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw Error();
        const data: ArmoryProfile = await response.json();
        if (data.character.id !== id || !data.appearance) throw Error();
        if (active) setResult({ key, profile: data });
      })
      .catch(() => { if (active) setResult({ key }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [visible, url, key, id]);

  return <section ref={root} id="armeria" aria-labelledby="armory-title" className={styles.spotlight}>
    <div className={`wc-wrap ${styles.layout}`}>
      <div className={styles.copy}>
        <p className="wc-kicker">Blackout · {a.characters}</p>
        <h2 id="armory-title">{a.title}</h2>
        <p>{intro}</p>
        <div className={styles.roster} role="group" aria-label={a.characters}>
          {heroes.map(hero => <button key={hero.id} type="button" aria-pressed={hero.id === id}
            onClick={() => { select(hero.id); setVisible(true); }}>
            {hero.id === id && profile ? profile.character.name : hero.name}
          </button>)}
        </div>
        <div className={styles.details} aria-live="polite">
          {profile && <><strong>{profile.character.name}</strong>
            <span>{a.classes[profile.character.classId]} · {a.level} {profile.character.level}</span></>}
          <Link href={"/armeria/personaje/new/" + id} prefetch={false}>{inspect} <ArrowUpRight size={16} aria-hidden /></Link>
        </div>
        <form action="/armeria" role="search" aria-label={a.title}>
          <MagnifyingGlass size={21} aria-hidden />
          <input type="search" name="search" required minLength={2} maxLength={12}
            pattern="[\p{L}\p{M}]{2,12}" placeholder={a.search} aria-label={a.search} autoComplete="off" />
          <button type="submit" aria-label={a.search}><ArrowRight size={20} aria-hidden /></button>
        </form>
        <Link className={styles.all} href="/armeria" prefetch={false}>{all} <ArrowRight size={16} aria-hidden /></Link>
      </div>
      <div className={styles.display} data-visible={visible}>
        {profile ? <Viewer key={id} appearance={profile.appearance} transmogs={profile.transmogs}
          language={lang} name={profile.character.name} spotlight />
          : current ? <div role="status">{a.unavailable}<button type="button" onClick={() => retry(n => n + 1)}>{a.retry}</button></div>
          : <div role="status"><Shield size={28} aria-hidden />{a.loading}</div>}
      </div>
    </div>
  </section>;
}
