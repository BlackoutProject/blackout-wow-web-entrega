"use client";

import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import styles from "./HomePortal.module.css";

const copy = {
  es: {
    label: "Accesos rápidos",
    account: ["Tu cuenta", "Entra para ver tus personajes"],
    vote: ["Vota por Blackout", "Consulta los sitios disponibles"],
    downloads: ["Descargas", "Cliente, parches y conexión"],
    commands: ["Comandos", "Copia y pega en el chat del juego"],
  },
  en: {
    label: "Quick links",
    account: ["Your account", "Sign in to see your characters"],
    vote: ["Vote for Blackout", "See available voting sites"],
    downloads: ["Downloads", "Client, patches and setup"],
    commands: ["Commands", "Copy and paste into game chat"],
  },
  pt: {
    label: "Acesso rápido",
    account: ["Sua conta", "Entre para ver seus personagens"],
    vote: ["Vote no Blackout", "Confira os sites disponíveis"],
    downloads: ["Downloads", "Cliente, patches e conexão"],
    commands: ["Comandos", "Copie e cole no chat do jogo"],
  },
  ru: {
    label: "Быстрые ссылки",
    account: ["Твой аккаунт", "Войди, чтобы увидеть персонажей"],
    vote: ["Голосуй за Blackout", "Сайты для голосования"],
    downloads: ["Загрузки", "Клиент, патчи и подключение"],
    commands: ["Команды", "Скопируй и вставь в игровой чат"],
  },
  it: {
    label: "Link rapidi",
    account: ["Il tuo account", "Accedi per vedere i tuoi personaggi"],
    vote: ["Vota per Blackout", "Scopri i siti disponibili"],
    downloads: ["Download", "Client, patch e connessione"],
    commands: ["Comandi", "Copia e incolla nella chat di gioco"],
  },
  de: {
    label: "Schnellzugriff",
    account: ["Dein Konto", "Melde dich an, um deine Charaktere zu sehen"],
    vote: ["Für Blackout abstimmen", "Verfügbare Seiten ansehen"],
    downloads: ["Downloads", "Client, Patches und Einrichtung"],
    commands: ["Befehle", "Kopieren und im Spielchat einfügen"],
  },
  fr: {
    label: "Accès rapide",
    account: ["Ton compte", "Connecte-toi pour voir tes personnages"],
    vote: ["Vote pour Blackout", "Voir les sites de vote disponibles"],
    downloads: ["Téléchargements", "Client, correctifs et installation"],
    commands: ["Commandes", "À copier dans le chat du jeu"],
  },
} as const;

export function HomePortal() {
  const { i18n } = useTranslation();
  const { accessToken } = useAuth();
  const c = copy[resolveAppLanguage(i18n.language)];
  const links = [
    accessToken
      ? { href: "/votar", icon: styles.vote, text: c.vote }
      : { href: "/login?next=%2Fcuenta", icon: styles.account, text: c.account },
    { href: "/como-conectarme", icon: styles.downloads, text: c.downloads },
    { href: "/guia", icon: styles.commands, text: c.commands },
  ];
  return (
    <nav className={styles.portal} aria-label={c.label}>
      <div className="wc-wrap">
        {links.map(({ href, icon, text: [title, detail] }) => (
          <Link key={href} href={href} className={styles.link} data-native-pointer="">
            <span className={`${styles.icon} ${icon}`} aria-hidden="true" />
            <span className={styles.copy}><strong>{title}</strong><small>{detail}</small></span>
            <CaretRight size={17} weight="bold" className={styles.arrow} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}
