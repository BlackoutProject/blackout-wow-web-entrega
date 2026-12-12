"use client";

import Link from "next/link";
import { ArrowUpRight, Coins, DownloadSimple, Shield, UserCircle } from "@phosphor-icons/react";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import styles from "./HomePortal.module.css";

const copy = {
  es: { label: "Tu aventura en Blackout", items: [["Armería", "Explora los personajes del reino"], ["Vota por Blackout", "Apoya al reino con tu voto"], ["Empieza a jugar", "Cliente, parches y conexión"]] },
  en: { label: "Your Blackout adventure", items: [["Armory", "Explore the realm's characters"], ["Vote for Blackout", "Support the realm with your vote"], ["Start playing", "Client, patches and connection"]] },
  pt: { label: "Sua aventura no Blackout", items: [["Armaria", "Explore os personagens do reino"], ["Vote no Blackout", "Apoie o reino com seu voto"], ["Comece a jogar", "Cliente, patches e conexão"]] },
};
const destinations = ["/armeria", "/votar", "/como-conectarme"];
const icons = [Shield, Coins, DownloadSimple];

export function HomePortal() {
  const { i18n } = useTranslation();
  const { accessToken } = useAuth();
  const language = resolveAppLanguage(i18n.language), c = copy[language];
  const account = { es:["Tu cuenta", "Entra y gestiona tu aventura"], en:["Your account", "Sign in and manage your adventure"], pt:["Sua conta", "Entre e gerencie sua aventura"] }[language];
  return <nav className={styles.portal} aria-label={c.label}><div className="wc-wrap">
    {c.items.map((item, i) => { const guestAccount = i === 1 && !accessToken; const [title, detail] = guestAccount ? account : item; const Icon = guestAccount ? UserCircle : icons[i]; return <Link key={destinations[i]} href={guestAccount ? "/login?next=%2Fcuenta" : destinations[i]} className={styles.link}>
      <Icon className={styles.icon} size={27} weight="duotone" aria-hidden="true"/>
      <span><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight size={17} className={styles.arrow} aria-hidden="true"/>
    </Link>; })}
  </div></nav>;
}
