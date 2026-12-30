"use client";

import dynamic from "next/dynamic";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {usePathname} from "next/navigation";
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
  const help={es:"Ayuda",en:"Help",pt:"Ajuda", ru: "Помощь", it: "Aiuto", de: "Hilfe", fr: "Aide"}[language];
  // Keep the launcher in the header across screen sizes, including after navigation.
  const path=usePathname();
  const [slot,setSlot]=useState<HTMLElement|null>();
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>setSlot(document.getElementById("mobile-help-slot")));
    return ()=>cancelAnimationFrame(frame);
  },[path]);
  const launcher=<button className={"blackout-engineer "+styles.launcher} type="button" aria-haspopup="dialog" aria-expanded={opened}
      aria-label={help+" · Blackout WoW"} onClick={()=>{setMounted(true);setOpened(true)}}>
      <span className={styles.portrait} aria-hidden="true"/>
      <span className={styles.badge}>{help}<ChatCircleDots size={19} aria-hidden="true" weight="duotone"/></span>
    </button>;
  return <>
    {slot ? createPortal(launcher,slot) : slot === null && launcher}
    {mounted && <Workshop opened={opened} language={language} onClose={()=>setOpened(false)}/>}
  </>;
}
