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
  const help={es:"Ayuda",en:"Help",pt:"Ajuda"}[language];
  // Keep the help button off figures and controls on compact screens.
  const path=usePathname();
  const [slot,setSlot]=useState<HTMLElement|null>(null);
  useEffect(()=>{
    const compact=window.matchMedia("(max-width:1180px)");
    const place=()=>setSlot(compact.matches ? document.getElementById("mobile-help-slot") : null);
    place();
    compact.addEventListener("change",place);
    return ()=>compact.removeEventListener("change",place);
  },[path]);
  const launcher=<button className={"blackout-engineer "+styles.launcher} type="button" aria-haspopup="dialog" aria-expanded={opened}
      aria-label={help+" · Blackout WoW"} onClick={()=>{setMounted(true);setOpened(true)}}>
      <span className={styles.portrait} aria-hidden="true"/>
      <span className={styles.badge}>{help}<ChatCircleDots size={19} aria-hidden="true" weight="duotone"/></span>
    </button>;
  return <>
    {slot ? createPortal(launcher,slot) : launcher}
    {mounted && <Workshop opened={opened} language={language} onClose={()=>setOpened(false)}/>}
  </>;
}
