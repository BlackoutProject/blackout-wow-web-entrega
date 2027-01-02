"use client";

import Link from "next/link";
import { ArrowRight, Coins, DownloadSimple, Scroll, User } from "@phosphor-icons/react";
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
      ? { href: "/votar", Icon: Coins, text: c.vote }
      : { href: "/login?next=%2Fcuenta", Icon: User, text: c.account },
    { href: "/como-conectarme", Icon: DownloadSimple, text: c.downloads },
    { href: "/guia", Icon: Scroll, text: c.commands },
  ];
  return (
    <nav className={styles.portal} aria-label={c.label}>
      <div className="wc-wrap">
        {links.map(({ href, Icon, text: title }) => (
          <Link key={href} href={href} className={styles.link} data-native-pointer="">
            <Icon className={styles.icon} size={29} aria-hidden="true" />
            <span className={styles.copy}><strong>{title}</strong></span>
            <ArrowRight size={18} className={styles.arrow} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}
