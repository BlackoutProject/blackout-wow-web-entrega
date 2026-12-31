"use client";

import Link from "next/link";
import { ArrowUpRight, ShieldChevron } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { armoryCopy } from "@/lib/armory/copy";
import { showroomCopy } from "@/lib/donor/showroom-copy";
import { accountSignal } from "@/lib/session-renewal";
import { accountCharacters, type CharacterChoice } from "@/lib/donor/showroom";
import styles from "./CharacterShortcut.module.css";

const copy = {
  es: { title: "Mis personajes de Blackout", open: "Probar equipo Donor", empty: "No hay personajes vinculados en el reino actual." },
  en: { title: "My Blackout characters", open: "Try on Donor gear", empty: "No characters linked on the current realm." },
  pt: { title: "Meus personagens de Blackout", open: "Experimentar itens Donor", empty: "Nenhum personagem vinculado no reino atual." },
  ru: { title: "Мои персонажи Blackout", open: "Примерить Donor", empty: "На этом сервере нет привязанных персонажей." },
  it: { title: "I miei personaggi di Blackout", open: "Prova equipaggiamento Donor", empty: "Nessun personaggio collegato nel reame attuale." },
  de: { title: "Meine Blackout-Charaktere", open: "Donor-Ausrüstung anprobieren", empty: "Keine verknüpften Charaktere auf diesem Realm." },
  fr: { title: "Mes personnages sur Blackout", open: "Essayer l’équipement Donor", empty: "Aucun personnage lié sur le royaume actuel." },
};

const showroomTitle = {
  es: "Probador Donor", en: "Donor showroom", pt: "Provador Donor",
  ru: "Примерочная Donor", it: "Showroom Donor", de: "Donor-Anprobe", fr: "Cabine d’essayage Donor",
};

export async function fetchCharacters(accessToken: string, signal: AbortSignal) {
  const response = await fetch("/api/donor/characters", {
    headers: { Authorization: "Bearer " + accessToken }, cache: "no-store",
    signal: accountSignal(18000, signal),
  });
  if (!response.ok) throw new Error("account_roster");
  return accountCharacters(await response.json());
}

export function CharacterShortcut({ accessToken, onCount }: {
  accessToken: string; onCount: (roster: { token: string; count: number }) => void;
}) {
  const { i18n } = useTranslation();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const c = copy[language], a = armoryCopy[language];
  const [roster, setRoster] = useState<CharacterChoice[] | null>(null);
  const [choice, setChoice] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCharacters(accessToken, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRoster(result);
      onCount({ token: accessToken, count: result.length });
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [accessToken, attempt, onCount]);

  const selected = roster?.find(hero => hero.id === choice) ?? roster?.[0];
  return <section id="donor" className={styles.bar} aria-labelledby="donor-title">
    <h2 id="donor-title"><ShieldChevron size={28} weight="duotone" aria-hidden/>{showroomTitle[language]}</h2>
    {selected ? <label>
      {c.title}
      <select value={selected.id} onChange={event => setChoice(Number(event.target.value))}>
        {roster?.map(hero => <option key={hero.id} value={hero.id}>{hero.name} · {a.level} {hero.level}</option>)}
      </select>
    </label> : <div role="status">{failed ? showroomCopy[language].characterError : roster ? c.empty : a.loading}
      {(failed || roster) && <button onClick={() => {setFailed(false); setRoster(null); setAttempt(value => value + 1);}}>{a.retry}</button>}
    </div>}
    <Link href={selected ? "/cuenta/showroom?personaje=" + selected.id : "/cuenta/showroom"}>
      {c.open}<ArrowUpRight size={17} aria-hidden/>
    </Link>
  </section>;
}
