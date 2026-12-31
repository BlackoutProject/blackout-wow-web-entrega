"use client";
import {useEffect, useRef, useState} from "react";
import {useTranslation} from "react-i18next";
import {useRouter} from "next/navigation";
import { isPublicPath } from "@/i18n/public-paths";
import {type AppLanguage, rememberLanguage, defaultLng, isSupportedLanguage, supportedLngs, languageNames, languageTag} from "@/i18n/settings";

const labels = {
  es: "Cambiar idioma", en: "Change language", pt: "Alterar idioma",
  ru: "Сменить язык", it: "Cambia lingua", de: "Sprache ändern", fr: "Changer de langue",
};
const total = supportedLngs.length;

function Flag({language}:{language:AppLanguage}) {
  return <svg className="language-flag" viewBox="0 0 24 16" aria-hidden="true">
    {language==="ru"?<><path fill="#fff" d="M0 0h24v16H0z"/><path fill="#164099" d="M0 5.33h24v5.34H0z"/><path fill="#d52b1e" d="M0 10.67h24V16H0z"/></>:
     language==="it"?<><path fill="#fff" d="M0 0h24v16H0z"/><path fill="#009246" d="M0 0h8v16H0z"/><path fill="#ce2b37" d="M16 0h8v16h-8z"/></>:
     language==="fr"?<><path fill="#fff" d="M0 0h24v16H0z"/><path fill="#002654" d="M0 0h8v16H0z"/><path fill="#ed2939" d="M16 0h8v16h-8z"/></>:
     language==="de"?<><path fill="#101010" d="M0 0h24v16H0z"/><path fill="#d00" d="M0 5.33h24v5.34H0z"/><path fill="#ffce00" d="M0 10.67h24V16H0z"/></>:
     language==="es"?<><path fill="#aa151b" d="M0 0h24v16H0z"/><path fill="#f1bf00" d="M0 4h24v8H0z"/></>:
     language==="en"?<><path fill="#17356d" d="M0 0h24v16H0z"/><path stroke="#fff" strokeWidth="4" d="m0 0 24 16M24 0 0 16"/><path stroke="#c8102e" strokeWidth="1.5" d="m0 0 24 16M24 0 0 16"/><path stroke="#fff" strokeWidth="6" d="M12 0v16M0 8h24"/><path stroke="#c8102e" strokeWidth="3" d="M12 0v16M0 8h24"/></>:
     <><path fill="#009739" d="M0 0h24v16H0z"/><path fill="#ffdf00" d="m12 2 10 6-10 6L2 8z"/><circle cx="12" cy="8" r="3.7" fill="#002776"/><path d="M8.5 6.8c2.3-.2 4.7.7 6.7 2.2" stroke="white" strokeWidth=".8" fill="none"/></>}
  </svg>;
}
export function LanguageSwitcher({menuId="language-options"}:{menuId?:string}) {
  const router=useRouter();
  const {i18n}=useTranslation();
  const language=isSupportedLanguage(i18n.language)?i18n.language:"es";
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const label=labels[language];
  useEffect(()=>{
    if(!open)return;
    const close=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
    document.addEventListener("pointerdown",close);
    return()=>document.removeEventListener("pointerdown",close);
  },[open]);
  const choose=(code:AppLanguage)=>{
    setOpen(false);trigger.current?.focus({preventScroll:true});
    if(code===language)return;
    rememberLanguage(code);
    void i18n.changeLanguage(code);
    // Preserve native section links when the server refreshes translated metadata.
    const url = new URL(window.location.href);
    if (isPublicPath(url.pathname)) {
      if (code === defaultLng) url.searchParams.delete("lang");
      else url.searchParams.set("lang", code);
    }
    window.history.replaceState(null, "", url.href);
    router.refresh();
  };
  const focusItem=(index:number)=>root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')[index]?.focus();
  // WebKit can leave focus on the page after a tap. Keep Escape and arrow
  // keys in this picker, including when it sits inside the mobile menu.
  return <div className="site-language language-picker" ref={root}
    onMouseDown={e=>{if(e.button===0)e.preventDefault();}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setOpen(false);}} onKeyDown={e=>{
    if(e.key==="Escape" && open){e.preventDefault();setOpen(false);trigger.current?.focus({preventScroll:true});}
  }}>
    <button ref={trigger} type="button" className="language-trigger" aria-label={label} aria-expanded={open} aria-haspopup="menu" aria-controls={menuId} onClick={e=>{
      e.currentTarget.focus({preventScroll:true});
      setOpen(value=>!value);
    }} onKeyDown={e=>{
      if(["ArrowDown","ArrowUp","Enter"," "].includes(e.key)){e.preventDefault();setOpen(true);requestAnimationFrame(()=>focusItem(e.key==="ArrowUp"?total-1:e.key==="ArrowDown"?0:supportedLngs.indexOf(language)));}
    }}><Flag language={language}/><span>{language.toUpperCase()}</span><span className="language-chevron" aria-hidden="true">⌄</span></button>
    <div className="language-options" id={menuId} role="menu" aria-label={label} hidden={!open}>
      {supportedLngs.map((code,index)=><button type="button" role="menuitemradio" aria-checked={language===code} key={code} onClick={()=>choose(code)} onKeyDown={e=>{
        const next=e.key==="ArrowDown"?(index+1)%total:e.key==="ArrowUp"?(index+total-1)%total:e.key==="Home"?0:e.key==="End"?total-1:null;
        if(next!==null){e.preventDefault();focusItem(next);}
      }}><Flag language={code}/><span lang={languageTag(code)}>{languageNames[code]}</span><span aria-hidden="true">{language===code?"✓":""}</span></button>)}
    </div>
  </div>;
}
