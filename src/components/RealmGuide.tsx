"use client";

import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { commandText } from "@/lib/realm-commands";
import { RealmCommands } from "./RealmCommands";
import { SiteShell } from "./SiteShell";
import styles from "./RealmGuide.module.css";

export function RealmGuide() {
  const { i18n } = useTranslation();
  const lang = resolveAppLanguage(i18n.language);
  const cmd = commandText(lang);

  return <SiteShell>
    <div className={styles.guide}>
      <header className={styles.hero}>
        <h1>{cmd("commands")}</h1>
        <p>{cmd("commandsIntro")}</p>
      </header>
      <RealmCommands lang={lang}/>
    </div>
  </SiteShell>;
}
