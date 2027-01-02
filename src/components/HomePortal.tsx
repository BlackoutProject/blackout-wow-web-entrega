"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import styles from "./HomePortal.module.css";

const copy = {
  es: {
    label: "Accesos rápidos",
    account: "Tu cuenta",
    vote: "Vota por Blackout",
    downloads: "Descargas",
    commands: "Comandos",
  },
  en: {
    label: "Quick links",
    account: "Your account",
    vote: "Vote for Blackout",
    downloads: "Downloads",
    commands: "Commands",
  },
  pt: {
    label: "Acesso rápido",
    account: "Sua conta",
    vote: "Vote no Blackout",
    downloads: "Downloads",
    commands: "Comandos",
  },
  ru: {
    label: "Быстрые ссылки",
    account: "Твой аккаунт",
    vote: "Голосуй за Blackout",
    downloads: "Загрузки",
    commands: "Команды",
  },
  it: {
    label: "Link rapidi",
    account: "Il tuo account",
    vote: "Vota per Blackout",
    downloads: "Download",
    commands: "Comandi",
  },
  de: {
    label: "Schnellzugriff",
    account: "Dein Konto",
    vote: "Für Blackout abstimmen",
    downloads: "Downloads",
    commands: "Befehle",
  },
  fr: {
    label: "Accès rapide",
    account: "Ton compte",
    vote: "Vote pour Blackout",
    downloads: "Téléchargements",
    commands: "Commandes",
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
        {links.map(({ href, icon, text }) => (
          <Link key={href} href={href} className={styles.link} data-native-pointer="">
            <span className={`${styles.icon} ${icon}`} aria-hidden="true" />
            <strong>{text}</strong>
          </Link>
        ))}
      </div>
    </nav>
  );
}
