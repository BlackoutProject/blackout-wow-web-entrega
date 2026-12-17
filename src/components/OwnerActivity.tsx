"use client";

import {useEffect,useState} from "react";
import {ArrowClockwise, CaretDown, CaretLeft, CaretRight, LockKey} from "@phosphor-icons/react";
import {waitForVisit} from "./DailyVisit";
import {useAuth} from "@/context/AuthContext";
import {atUTC,dailyValue,datesFor,presets,summarize,type Activity,type Preset} from "@/lib/activity";
import {accountSignal} from "@/lib/session-renewal";
import css from "./OwnerActivity.module.css";

const copy = {
  es:{
    title:"Actividad de Blackout", only:"Privado", refresh:"Actualizar", reading:"Consultando registros…",
    failure:"No se pudo actualizar la actividad. Vuelve a intentarlo.", range:"Período", from:"Desde", to:"Hasta",
    error:"Elige un intervalo válido hasta hoy.", date:"Día", updated:"Actualizado",
    presets:{today:"Hoy",yesterday:"Ayer","3":"Últimos 3 días","5":"Últimos 5 días","7":"Últimos 7 días",thisMonth:"Este mes",previous:"Mes anterior",month:"Último mes hasta hoy",quarter:"Últimos 3 meses",all:"Todo el historial",custom:"Elegir fechas"},
    web:"Cuentas web nuevas",characters:"Personajes nuevos",visitors:"Visitas web",total:"Total",
    prev:"Días más recientes",next:"Días anteriores",empty:"Sin datos para estas fechas.",
    visits:"Cada navegador cuenta una vez al día.",since:"Visitas desde el",missing:"El guion indica que no hay datos.",
    incomplete:"Faltan datos de visitas. Pulsa Actualizar para reintentar.",
  },
  en:{
    title:"Blackout activity", only:"Private", refresh:"Refresh", reading:"Loading activity…",
    failure:"Couldn’t refresh activity. Please try again.", range:"Period", from:"From", to:"To",
    error:"Choose a valid date range ending today or earlier.",date:"Day",updated:"Updated",
    presets:{today:"Today",yesterday:"Yesterday","3":"Last 3 days","5":"Last 5 days","7":"Last 7 days",thisMonth:"This month",previous:"Previous calendar month",month:"Last 1 month",quarter:"Past 3 months",all:"Full history",custom:"Choose dates"},
    web:"New web accounts",characters:"New characters",visitors:"Web visits",total:"Total",
    prev:"Newer days",next:"Earlier days",empty:"No data for these dates.",
    visits:"Each browser counts once a day.",since:"Visits tracked since",missing:"A dash means no data.",
    incomplete:"Some visits are missing. Select Refresh to try again.",
  },
  pt:{
    title:"Atividade do Blackout",only:"Privado",refresh:"Atualizar",reading:"Consultando registros…",
    failure:"Não foi possível atualizar a atividade. Tente novamente.",range:"Período",from:"De",to:"Até",
    error:"Escolha um período válido que termine até hoje.",date:"Dia",updated:"Atualizado",
    presets:{today:"Hoje",yesterday:"Ontem","3":"Últimos 3 dias","5":"Últimos 5 dias","7":"Últimos 7 dias",thisMonth:"Este mês",previous:"Mês anterior",month:"Último mês até hoje",quarter:"Últimos 3 meses",all:"Todo o histórico",custom:"Escolher datas"},
    web:"Novas contas do site",characters:"Novos personagens",visitors:"Visitas ao site",total:"Total",
    prev:"Dias mais recentes",next:"Dias anteriores",empty:"Sem dados nestas datas.",
    visits:"Cada navegador conta uma vez por dia.",since:"Visitas desde",missing:"Um traço indica que não há dados.",
    incomplete:"Faltam dados de visitas. Selecione Atualizar para tentar de novo.",
  },
};
const columns=["visitors","web","characters"] as const;
const size=7;
type Language = keyof typeof copy;

export default function OwnerActivity({token,language}:{token:string;language:string}) {
  const {refreshSession}=useAuth();
  const lang:Language=language.startsWith("pt")?"pt":language.startsWith("en")?"en":"es";
  const c=copy[lang];
  const [data,setData] = useState<Activity|null>(null);
  const [state,setState]=useState<"loading"|"ready"|"failed"|"denied">("loading");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const request=new AbortController();
    let busy=false;
    async function read() {
      if(busy || request.signal.aborted) return;
      busy=true;
      try {
        await waitForVisit();
        if(request.signal.aborted) return;
        const res=await fetch("/api/account/activity",{
          headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:accountSignal(18000,request.signal)
        });
        if(request.signal.aborted) return;
        if([401,403,409].includes(res.status)){
          setData(null);
          setState("denied");
          request.abort();
          if(res.status===401) await refreshSession(token);
          return;
        }
        if(!res.ok) throw new Error();
        const result:Activity=await res.json();
        if(request.signal.aborted) return;
        setData(result);
        setState("ready");
      } catch {
        if(!request.signal.aborted) setState("failed");
      } finally {busy=false}
    }
    function refreshVisible() { if(document.visibilityState==="visible") void read() }
    void read();
    const timer=setInterval(refreshVisible,60_000);
    document.addEventListener("visibilitychange",refreshVisible);
    return ()=>{
      request.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refreshVisible);
    };
  },[token,attempt,refreshSession]);
  useEffect(()=>{
    if(location.hash==="#actividad")document.getElementById("actividad")?.scrollIntoView({block:"start"});
  },[]);
  if(state==="denied") return null;
  return <section id="actividad" className={css.panel} aria-labelledby="activity-title" aria-busy={state==="loading"}>
    <header className={css.heading}>
      <div><small><LockKey weight="fill" aria-hidden="true"/>{c.only}</small>
        <h2 id="activity-title">{c.title}</h2></div>
      <button onClick={()=>{setState("loading");setAttempt(v=>v+1)}} disabled={state==="loading"}>
        <ArrowClockwise aria-hidden="true"/>{c.refresh}</button>
    </header>
    {state==="loading" && !data && <p role="status">{c.reading}</p>}
    {state==="failed" && <p role="alert">{c.failure}</p>}
    {data && <Report data={data} lang={lang}/>}
  </section>;
}

function Report({data,lang}:{data:Activity;lang:Language}) {
  const c=copy[lang],today=data.checkedAt.slice(0,10);
  const first=Object.keys(data.days).sort()[0]||today;
  const [selected,setSelected]=useState<Preset|"custom">("7");
  const [custom,setCustom]=useState({from:first,to:today});
  const [offset,setOffset]=useState(0);
  const {from,to}=selected==="custom"?custom:datesFor(selected,today,first);
  const valid=[from,to].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)) && from>="2000-01-01" && from<=to && to<=today;
  const {days,totals}=summarize(data,valid?from:today,valid?to:today);
  const start=Math.min(offset,Math.floor((days.length-1)/size)*size);
  const fmt=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"});
  const brief=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:from.slice(0,4)!==to.slice(0,4)?"numeric":undefined});
  const date=(day:string)=>fmt.format(atUTC(day));
  const number=(n:number|null)=>n===null?"—":n.toLocaleString(lang);
  const since=data.starts.visitors;
  const missing=columns.some(m=>!data.starts[m] || from<data.starts[m]);
  return <>
    <div className={css.filters}>
      <label className={css.select}>
        <select value={selected} aria-label={c.range} onChange={event=>{
          const next=event.target.value as Preset|"custom";
          if(next==="custom")setCustom({from,to});
          setSelected(next);setOffset(0);
        }}>
          {[...presets,"custom" as const].map(p=><option key={p} value={p}>{c.presets[p]}</option>)}
        </select>
        <CaretDown aria-hidden="true"/>
      </label>
      {selected==="custom" ? <div className={css.dates}>
        {(["from","to"] as const).map(field=><label key={field}>{c[field]}
          <input type="date" min="2000-01-01" max={today} value={custom[field]}
            onChange={event=>{setCustom({...custom,[field]:event.target.value});setOffset(0)}}/></label>)}
      </div> : <span aria-live="polite">{fmt.formatRange(atUTC(from),atUTC(to))}</span>}
    </div>
    {data.visitsIncomplete && <p role="alert">{c.incomplete}</p>}
    {!valid ? <p role="alert">{c.error}</p> : columns.every(m=>dailyValue(data,to,m)===null) ?
      <p role="status">{c.empty}</p> : <>
      <table className={css.table} aria-label={c.title}>
        <thead><tr><th scope="col">{c.date}</th>{columns.map(m=><th key={m} scope="col">{c[m]}</th>)}</tr></thead>
        <tbody>
          {days.length>1 && <tr className={css.total}>
            <th scope="row">{c.total}</th>
            {columns.map(m=><td key={m}>{number(dailyValue(data,to,m)===null?null:totals[m])}</td>)}
          </tr>}
          {days.slice(start,start+size).map(day=><tr key={day}>
            <th scope="row"><time dateTime={day} title={date(day)}>{brief.format(atUTC(day))}</time></th>
            {columns.map(m=><td key={m}>{number(dailyValue(data,day,m))}</td>)}
          </tr>)}
        </tbody>
      </table>
      {days.length>size && <div className={css.pages}>
        <button aria-label={c.prev} disabled={!start} onClick={()=>setOffset(start-size)}><CaretLeft aria-hidden="true"/></button>
        <span aria-live="polite">{1+start}–{Math.min(days.length,start+size)} / {days.length}</span>
        <button aria-label={c.next} disabled={start+size>=days.length} onClick={()=>setOffset(start+size)}><CaretRight aria-hidden="true"/></button>
      </div>}
      <p>{c.visits}{since && from<since && " "+c.since+" "+date(since)+"."}{missing && " "+c.missing}</p>
    </>}
    <footer>{c.updated} · <time dateTime={data.checkedAt}>{new Date(data.checkedAt).toLocaleString(lang,{timeZone:"UTC",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})} UTC</time></footer>
  </>;
}
