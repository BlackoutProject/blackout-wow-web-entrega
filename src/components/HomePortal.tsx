"use client";

import Link from "next/link";
import { ArrowRight, Coins, Compass, DownloadSimple, Shield, UserCircle } from "@phosphor-icons/react";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import styles from "./HomePortal.module.css";

const copy = {
  es: { label: "Tu aventura en Blackout", items: [["Armería", "Explora los personajes del reino"], ["Vota por Blackout", "Apoya al reino con tu voto"], ["Empieza a jugar", "Cliente, parches y conexión"], ["Guía del reino", "Jefes, equipo, PvP y comandos"]] },
  en: { label: "Your Blackout adventure", items: [["Armory", "Explore the realm's characters"], ["Vote for Blackout", "Support the realm with your vote"], ["Start playing", "Client, patches and connection"], ["Realm guide", "Bosses, gear, PvP and commands"]] },
  pt: { label: "Sua aventura no Blackout", items: [["Arsenal", "Explore os personagens do reino"], ["Vote no Blackout", "Apoie o reino com seu voto"], ["Comece a jogar", "Cliente, patches e conexão"], ["Guia do reino", "Chefes, equipamento, PvP e comandos"]] },
  ru: { label: "Мир Blackout", items: [["Оружейная", "Найди персонажей сервера"], ["Голосуй за Blackout", "Поддержи сервер своим голосом"], ["Начать играть", "Клиент, патчи и подключение"], ["Гид по серверу", "Боссы, экипировка, PvP и команды"]] },
  it: { label: "La tua avventura su Blackout", items: [["Armeria", "Esplora i personaggi del reame"], ["Vota per Blackout", "Sostieni il reame con il tuo voto"], ["Inizia a giocare", "Client, patch e connessione"], ["Guida al reame", "Boss, equipaggiamento, PvP e comandi"]] },
  de: { label: "Dein Blackout-Abenteuer", items: [["Arsenal", "Charaktere des Realms entdecken"], ["Für Blackout abstimmen", "Unterstütze den Realm mit deiner Stimme"], ["Jetzt spielen", "Client, Patches und Verbindung"], ["Realm-Guide", "Bosse, Ausrüstung, PvP und Befehle"]] },
};
const destinations = ["/armeria", "/votar", "/como-conectarme", "/guia"];
const icons = [Shield, Coins, DownloadSimple, Compass];

export function HomePortal() {
  const { i18n } = useTranslation();
  const { accessToken } = useAuth();
  const language = resolveAppLanguage(i18n.language), c = copy[language];
  const account = { es:["Tu cuenta", "Entra para ver tus personajes"], en:["Your account", "Sign in to see your characters"], pt:["Sua conta", "Entre para ver seus personagens"], ru: ["Твой аккаунт", "Войди, чтобы увидеть своих персонажей"], it: ["Il tuo account", "Accedi per vedere i tuoi personaggi"], de: ["Dein Konto", "Melde dich an, um deine Charaktere zu sehen"] }[language];
  return <nav className={styles.portal} aria-label={c.label}><div className="wc-wrap">
    {c.items.map((item, i) => { const guestAccount = i === 1 && !accessToken; const [title, detail] = guestAccount ? account : item; const Icon = guestAccount ? UserCircle : icons[i]; return <Link key={destinations[i]} href={guestAccount ? "/login?next=%2Fcuenta" : destinations[i]} className={styles.link}>
      <Icon className={styles.icon} size={27} weight="duotone" aria-hidden="true"/>
      <span><strong>{title}</strong><small>{detail}</small></span><ArrowRight size={19} className={styles.arrow} aria-hidden="true"/>
    </Link>; })}
  </div></nav>;
}
