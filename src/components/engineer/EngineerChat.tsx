"use client";

import dynamic from "next/dynamic";
import {useState} from "react";
import {ChatCircleDots} from "@phosphor-icons/react";
import {useTranslation} from "react-i18next";
import {resolveAppLanguage} from "@/i18n/settings";
import styles from "./EngineerChat.module.css";

const Workshop=dynamic(()=>import("./Workshop"),{ssr:false});

export function EngineerChat(){
  const {i18n}=useTranslation();
  const language=resolveAppLanguage(i18n.language);
  const [opened,setOpened]=useState(false);
  const [mounted,setMounted]=useState(false);
  const help={es:"Ayuda",en:"Help",pt:"Ajuda"}[language];
  return <>
    <button className={"blackout-engineer "+styles.launcher} type="button" aria-haspopup="dialog" aria-expanded={opened}
      aria-label={help+" · Blackout WoW"} onClick={()=>{setMounted(true);setOpened(true)}}>
      <span className={styles.portrait} aria-hidden="true"/>
      <span className={styles.badge}>{help}<ChatCircleDots size={19} aria-hidden="true" weight="duotone"/></span>
    </button>
    {mounted && <Workshop opened={opened} language={language} onClose={()=>setOpened(false)}/>}
  </>;
}
