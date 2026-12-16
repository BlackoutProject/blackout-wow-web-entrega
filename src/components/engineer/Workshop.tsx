"use client";

import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {ArrowUpRight, ArrowRight, ArrowCounterClockwise, Wrench, Copy, Check, X, PaperPlaneTilt,
  GearSix, Crown, Coins, UserCircle, Scroll, Compass, Translate, SquaresFour} from "@phosphor-icons/react";
import {resolveAppLanguage, supportedLngs,type AppLanguage} from "@/i18n/settings";
import {guide,langIndex,subjects,initialTopics,type Answer,type Topic} from "@/lib/engineer/guide";
import {answerFor} from "@/lib/engineer/intent";
import css from "./EngineerChat.module.css";

const labels={
  es:{subtitle:"Gnomo ingeniero · Guía IA",close:"Cerrar",reset:"Nueva conversación",locale:"Idioma del chat",send:"Enviar",
    ask:"¿Qué necesitas?",private:"No compartas contraseñas ni códigos.",copy:"Copiar",done:"Copiado",manual:"Selecciona la línea para copiarla",hidden:"Mensaje privado oculto",topics:"Temas"},
  en:{subtitle:"Gnome engineer · AI guide",close:"Close",reset:"New conversation",locale:"Chat language",send:"Send",
    ask:"What do you need?",private:"Keep passwords and codes private.",copy:"Copy",done:"Copied",manual:"Select the line to copy it",hidden:"Private message hidden",topics:"Topics"},
  pt:{subtitle:"Gnomo engenheiro · Guia IA",close:"Fechar",reset:"Nova conversa",locale:"Idioma do chat",send:"Enviar",
    ask:"Como posso ajudar?",private:"Não compartilhe senhas ou códigos.",copy:"Copiar",done:"Copiado",manual:"Selecione a linha para copiar",hidden:"Mensagem privada oculta",topics:"Temas"}
};
const icons={connect:Wrench,donate:Crown,votes:Coins,account:UserCircle,server:Compass,rules:Scroll};
type Turn={id:number; topic:Topic; text?:string};

function Command({line,lang}:{line:string;lang:AppLanguage}){
  const [state,setState]=useState<"copy"|"done"|"manual">("copy");
  async function copy(){
    try{await navigator.clipboard.writeText(line);setState("done")}
    catch{setState("manual")}
  }
  return <div className={css.command}>
    <code dir="ltr">{line}</code>
    <button type="button" onClick={copy} aria-live="polite">
      {state==="done"?<Check/>:<Copy/>}{labels[lang][state]}
    </button>
  </div>;
}

function ResponseCard({answer,lang,close}:{answer:Answer;lang:AppLanguage;close:()=>void}){
  return <div className={css.answer}>
    <p>{answer.text}</p>
    {answer.steps && <ol>{answer.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>}
    {answer.command && <Command line={answer.command} lang={lang}/>}
    {answer.links && <div className={css.links}>
      {answer.links.filter(l=>l.href).map(({label,href})=>href.startsWith("/")?
        <a key={href} href={href} onClick={close}>{label}<ArrowRight/></a>:
        <a key={href} href={href} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight/></a>)}
    </div>}
  </div>;
}

export default function Workshop({opened,language,onClose}:{opened:boolean;language:AppLanguage;onClose:()=>void}){
  const [override,setOverride]=useState<AppLanguage>();
  const lang=override??language, c=labels[lang], idx=langIndex(lang);
  const answers=useMemo(()=>guide(lang),[lang]);
  const modal=useRef<HTMLDialogElement>(null);
  const log=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const seq=useRef(0);
  const [turns,setTurns]=useState<Turn[]>([]);
  const [draft,setDraft]=useState("");
  const latest=turns.at(-1), topic=latest?.topic??"greet";
  const suggestions=answers[topic].next;
  const isMenu=suggestions===initialTopics;

  useEffect(()=>{
    const dialog=modal.current;
    if(!opened || !dialog)return;
    const viewport=window.visualViewport;
    const resize=()=>{
      dialog.style.setProperty("--chat-height",(viewport?.height??innerHeight)+"px");
      dialog.style.setProperty("--chat-top",(viewport?.offsetTop??0)+"px");
    };
    resize();
    dialog.showModal();
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    viewport?.addEventListener("resize",resize);
    viewport?.addEventListener("scroll",resize);
    if(matchMedia("(pointer:fine)").matches) input.current?.focus({preventScroll:true});
    return ()=>{
      viewport?.removeEventListener("resize",resize);
      viewport?.removeEventListener("scroll",resize);
      dialog.close();
      document.body.style.overflow=previous;
    };
  },[opened]);

  useEffect(()=>{
    if(!opened)return;
    const scroll=log.current;
    if(!scroll)return;
    const recent=scroll.querySelector<HTMLElement>("[data-latest=true]");
    scroll.scrollTop=recent?Math.min(recent.offsetTop-12,scroll.scrollHeight-scroll.clientHeight):0;
  },[opened,latest,lang]);

  function choose(id:Topic,text?:string){
    const turn={id:++seq.current,topic:id,text:id==="sensitive"?undefined:text};
    setTurns(prev=>[...prev.slice(-19),turn]);
    setDraft("");
    if(matchMedia("(pointer:fine)").matches)input.current?.focus({preventScroll:true});
  }
  function submit(e:FormEvent){
    e.preventDefault();
    const query=draft.trim();
    if(query)choose(answerFor(query,topic,suggestions),query);
  }

  return <dialog ref={modal} className={css.dialog} lang={lang} aria-labelledby="engineer-name"
    onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className={css.frame}>
      <header className={css.header}>
        <GearSix className={css.gear} weight="duotone" aria-hidden="true"/>
        <div className={css.portrait} aria-hidden="true"/>
        <div className={css.name}><h2 id="engineer-name">Blackout WoW</h2><p>{c.subtitle}</p></div>
        <label className={css.lang}>
          <Translate aria-hidden="true"/><span>{lang.toUpperCase()}</span>
          <select aria-label={c.locale} value={lang} onChange={e=>setOverride(resolveAppLanguage(e.target.value))}>
            {supportedLngs.map(key=><option key={key} value={key}>{{es:"Español",en:"English",pt:"Português"}[key]}</option>)}
          </select>
        </label>
        <button type="button" aria-label={c.close} onClick={onClose}><X weight="bold"/></button>
      </header>
      <div className={css.thread} ref={log}>
        <div role="log" aria-live="polite" aria-relevant="additions">
          <ResponseCard answer={answers.greet} lang={lang} close={onClose}/>
          {turns.map(turn=><div key={turn.id} className={css.turn} data-latest={turn===latest}>
            <p className={css.question} dir="auto">{turn.topic==="sensitive"?c.hidden:turn.text??subjects[turn.topic][idx]}</p>
            <ResponseCard answer={answers[turn.topic]} lang={lang} close={onClose}/>
          </div>)}
        </div>
        <div className={isMenu?css.menu:css.options}>
          {suggestions.map(key=>{
            const Icon=icons[key as keyof typeof icons];
            return <button type="button" key={key} onClick={()=>choose(key)}>
              {isMenu && Icon && <Icon aria-hidden="true" weight="duotone"/>}{subjects[key][idx]}
            </button>;
          })}
        </div>
      </div>
      <footer className={css.footer}>
        <div className={css.tools}>
          <button type="button" onClick={()=>choose("greet")} disabled={isMenu}><SquaresFour/>{c.topics}</button>
          <button type="button" onClick={()=>{setTurns([]);setDraft("")}} disabled={!turns.length && !draft}><ArrowCounterClockwise/>{c.reset}</button>
        </div>
        <form onSubmit={submit}>
          <input ref={input} value={draft} maxLength={320} placeholder={c.ask} aria-label={c.ask} autoComplete="off"
            enterKeyHint="send" onChange={e=>setDraft(e.target.value)}/>
          <button aria-label={c.send} type="submit" disabled={!draft.trim()}><PaperPlaneTilt weight="fill" aria-hidden="true"/></button>
        </form>
        <small>{c.private}</small>
      </footer>
    </div>
  </dialog>;
}
