"use client";

import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {ArrowUpRight, ArrowRight, ArrowCounterClockwise, Wrench, Copy, Check, X, PaperPlaneTilt,
  MagnifyingGlass, Trophy, Crown, Coins, UserCircle, Scroll, Compass, Translate, SquaresFour} from "@phosphor-icons/react";
import {languageNames,resolveAppLanguage, supportedLngs,type AppLanguage} from "@/i18n/settings";
import {guide,langIndex,subjects,initialTopics,type Answer,type Topic} from "@/lib/engineer/guide";
import {answerFor} from "@/lib/engineer/intent";
import {probeFor,type Probe} from "@/lib/engineer/probe";
import {LiveAnswer,LiveOptions,useRealm} from "./LiveAnswers";
import {rankingCopy} from "@/lib/rankings/copy";
import css from "./EngineerChat.module.css";

const labels={
  es:{subtitle:"Ingeniero gnomo · IA",close:"Cerrar",reset:"Nueva conversación",locale:"Idioma del chat",send:"Enviar",
    ask:"Escribe tu pregunta…",private:"No compartas contraseñas ni códigos.",copy:"Copiar",done:"Copiado",manual:"Selecciona la línea para copiarla",hidden:"Mensaje privado oculto",topics:"Temas"},
  en:{subtitle:"Gnome engineer · AI",close:"Close",reset:"New conversation",locale:"Chat language",send:"Send",
    ask:"Ask a question…",private:"Keep passwords and codes private.",copy:"Copy",done:"Copied",manual:"Select the line to copy it",hidden:"Private message hidden",topics:"Topics"},
  pt:{subtitle:"Engenheiro gnomo · IA",close:"Fechar",reset:"Nova conversa",locale:"Idioma do chat",send:"Enviar",
    ask:"Digite sua pergunta…",private:"Não compartilhe senhas ou códigos.",copy:"Copiar",done:"Copiado",manual:"Selecione a linha para copiar",hidden:"Mensagem privada oculta",topics:"Temas"},
  ru: {subtitle:"Гном-инженер · ИИ",close:"Закрыть",reset:"Новый диалог",locale:"Язык чата",send:"Отправить",
    ask:"Задай вопрос…",private:"Не сообщай пароли и коды.",copy:"Копировать",done:"Скопировано",manual:"Выдели строку, чтобы скопировать",hidden:"Личное сообщение скрыто",topics:"Темы"},
  it: {subtitle:"Gnomo ingegnere · IA",close:"Chiudi",reset:"Nuova conversazione",locale:"Lingua della chat",send:"Invia",
    ask:"Fai una domanda…",private:"Non condividere password o codici.",copy:"Copia",done:"Copiato",manual:"Seleziona la riga per copiarla",hidden:"Messaggio privato nascosto",topics:"Argomenti"},
  de: {subtitle:"Gnomingenieur · KI",close:"Schließen",reset:"Neues Gespräch",locale:"Chatsprache",send:"Senden",
    ask:"Stell eine Frage…",private:"Behalte Passwörter und Codes für dich.",copy:"Kopieren",done:"Kopiert",manual:"Zeile zum Kopieren auswählen",hidden:"Private Nachricht ausgeblendet",topics:"Themen"},
  fr: {subtitle:"Ingénieur gnome · IA",close:"Fermer",reset:"Nouvelle conversation",locale:"Langue du chat",send:"Envoyer",
    ask:"Pose ta question…",private:"Ne partage jamais tes mots de passe ni tes codes.",copy:"Copier",done:"Copié",manual:"Sélectionne la ligne pour la copier",hidden:"Message privé masqué",topics:"Sujets"}
};
const finder=["Buscar personaje","Find a character","Buscar personagem"];
const podium=["Clasificaciones","Rankings","Classificações"];
const icons={connect:Wrench,donate:Crown,votes:Coins,account:UserCircle,server:Compass,rules:Scroll};
type Turn={id:number; topic:Topic; text?:string; probe?:Probe};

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
  const [browsing,setBrowsing]=useState(false);
  const [draft,setDraft]=useState("");
  const latest=browsing?undefined:turns.at(-1), topic=latest?.topic??"greet";
  const realm=useRealm(opened,lang);
  const probe=latest?.probe;
  const suggestions:Topic[]=probe ? (probe.kind==="status"?["stuck","realm","discord"]:probe.kind==="character"?["armory","showroom"]:[]) : answers[topic].next;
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
    if(!recent){scroll.scrollTop=0;return}
    const reveal=()=>{
      const start=isMenu ? scroll.querySelector<HTMLElement>("[data-menu-start]")??recent : recent;
      scroll.scrollTop=Math.min(start.offsetTop-12,scroll.scrollHeight-scroll.clientHeight);
    };
    reveal();
    const observer=new ResizeObserver(reveal);
    observer.observe(recent);
    return ()=>observer.disconnect();
  },[opened,latest,lang,isMenu]);

  function lookup(p:Probe,text?:string){
    const caption=p.kind==="character"?p.name:p.kind==="board"?rankingCopy[lang].categories[p.metric]:
      p.kind==="askName"?finder[idx]:p.kind==="status"?subjects.server[idx]:podium[idx];
    if(p.kind==="status")realm.refresh();
    choose(p.kind==="status"?"server":p.kind==="character"||p.kind==="askName"?"armory":"ranking",text??caption,p);
    if(p.kind==="askName")input.current?.focus({preventScroll:true});
  }
  function choose(id:Topic,text?:string,probe?:Probe){
    setBrowsing(false);
    const turn={id:++seq.current,topic:id,probe,text:id==="sensitive"?undefined:text};
    setTurns(prev=>[...prev.slice(-19),turn]);
    setDraft("");
    if(text && !probe && matchMedia("(pointer:fine)").matches)input.current?.focus({preventScroll:true});
  }
  function submit(e:FormEvent){
    e.preventDefault();
    const query=draft.trim();
    if(!query)return;
    const intent=answerFor(query,topic,suggestions);
    const target=intent!=="sensitive"?probeFor(query,probe):undefined;
    if(target)lookup(target,query);
    else choose(intent,query);
  }

  return <dialog ref={modal} className={"blackout-engineer "+css.dialog} lang={lang} aria-labelledby="engineer-name"
    onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className={css.frame}>
      <header className={css.header}>
        <div className={css.name}>
          <p>{c.subtitle}</p>
          <h2 id="engineer-name">Blackout WoW</h2>
          <button type="button" className={css.signal} data-state={realm.status} onClick={()=>lookup({kind:"status"})}>
            <i aria-hidden="true"/>{realm.label}</button>
        </div>
        <div className={css.topTools}>
        <label className={css.lang}>
          <Translate aria-hidden="true"/><span>{lang.toUpperCase()}</span>
          <select aria-label={c.locale} value={lang} onChange={e=>setOverride(resolveAppLanguage(e.target.value))}>
            {supportedLngs.map(key=><option key={key} value={key}>{languageNames[key]}</option>)}
          </select>
        </label>
        <button type="button" aria-label={c.close} onClick={onClose}><X weight="bold"/></button></div>
      </header>
      <div className={css.thread} ref={log}>
        <div role="log" aria-live="polite" aria-relevant="additions">
          {!latest && <p className={css.welcome}>{answers.greet.text}</p>}
          {turns.map(turn=><div key={turn.id} hidden={browsing} className={css.turn} data-latest={turn===latest}>
            <p className={css.question} dir="auto">{turn.topic==="sensitive"?c.hidden:turn.text??subjects[turn.topic][idx]}</p>
            {turn.probe?<LiveAnswer probe={turn.probe} lang={lang} close={onClose} opened={opened} status={realm.status}/>:
              <ResponseCard answer={answers[turn.topic]} lang={lang} close={onClose}/>}
          </div>)}
        </div>
        {isMenu && <div className={css.instruments} data-menu-start>
          <button onClick={()=>lookup({kind:"askName"})}><MagnifyingGlass weight="bold"/>{finder[idx]}</button>
          <button onClick={()=>lookup({kind:"chooseBoard"})}><Trophy weight="duotone"/>{podium[idx]}</button>
        </div>}
        {probe && <LiveOptions probe={probe} choose={lookup} close={onClose} lang={lang}/>}
        <div className={isMenu?css.menu:css.options}>
          {suggestions.map(key=>{
            const Icon=icons[key as keyof typeof icons];
            return <button type="button" key={key} onClick={()=>key==="ranking"?lookup({kind:"chooseBoard"}):choose(key)}>
              {isMenu && Icon && <Icon aria-hidden="true" weight="duotone"/>}{subjects[key][idx]}
            </button>;
          })}
        </div>
      </div>
      <footer className={css.footer}>
        {turns.length>0 && <div className={css.tools}>
          <button type="button" onClick={()=>setBrowsing(!browsing)} disabled={!browsing && isMenu}>
            <SquaresFour/>{browsing?["Volver al chat","Back to chat","Voltar ao chat"][idx]:c.topics}
          </button>
          <button type="button" onClick={()=>{setBrowsing(false);setTurns([]);setDraft("")}}><ArrowCounterClockwise/>{c.reset}</button>
        </div>}
        <form onSubmit={submit}>
          <input ref={input} value={draft} maxLength={320} placeholder={probe?.kind==="askName"?["Nombre del personaje","Character name","Nome do personagem"][idx]:c.ask} aria-label={c.ask} autoComplete="off"
            enterKeyHint="send" onChange={e=>setDraft(e.target.value)}/>
          <button aria-label={c.send} type="submit" disabled={!draft.trim()}><PaperPlaneTilt weight="fill" aria-hidden="true"/></button>
        </form>
        <small>{c.private}</small>
      </footer>
    </div>
  </dialog>;
}
