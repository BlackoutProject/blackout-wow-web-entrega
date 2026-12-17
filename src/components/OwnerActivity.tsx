"use client";

import {Fragment,useEffect,useState} from "react";
import {ArrowClockwise, CaretDown, LockKey, DownloadSimple, Eye, UserPlus, ShieldPlus} from "@phosphor-icons/react";
import {waitForVisit} from "./DailyVisit";
import {useAuth} from "@/context/AuthContext";
import {activityCSV,calendarMonths,activityColumns as columns,atUTC,dailyValue,datesFor,firstReportedDay,periodReport,presets,type Activity,type Preset} from "@/lib/activity";
import {accountSignal} from "@/lib/session-renewal";
import css from "./OwnerActivity.module.css";

const copy = {
  es:{
    title:"Actividad de Blackout", only:"Privado", refresh:"Actualizar", reading:"Consultando registros…",
    failure:"No se pudo actualizar la actividad. Vuelve a intentarlo.", range:"Período", from:"Desde", to:"Hasta",
    error:"Elige un intervalo válido hasta hoy.", date:"Día", updated:"Actualizado",
    presets:{today:"Hoy",yesterday:"Ayer","3":"Últimos 3 días","5":"Últimos 5 días","7":"Últimos 7 días",thisMonth:"Este mes",previous:"Mes anterior",month:"Último mes",quarter:"Últimos 3 meses",all:"Todo el historial",custom:"Elegir fechas"},
    web:"Cuentas",characters:"Personajes",visitsShort:"Visitas",views:"Visitas web",total:"Total",
    empty:"Sin datos para estas fechas.",month:"Mes",csv:"Descargar CSV",since:"Desde el",unavailable:"Sin datos",
    registered:"Nuevas cuentas web",recruits:"Nuevos personajes",grouped:"Abre un mes para ver cada día.",auto:"Se actualiza cada minuto",
    visits:"Las visitas incluyen aperturas y recargas. Solo se cuentan los personajes del reino actual.",missing:"El guion indica que aún no se medía ese dato.",
    detail:"Detalle diario",
  },
  en:{
    title:"Blackout activity", only:"Private", refresh:"Refresh", reading:"Loading activity…",
    failure:"Couldn’t refresh activity. Please try again.", range:"Period", from:"From", to:"To",
    error:"Choose a valid date range ending today or earlier.",date:"Day",updated:"Updated",
    presets:{today:"Today",yesterday:"Yesterday","3":"Last 3 days","5":"Last 5 days","7":"Last 7 days",thisMonth:"This month",previous:"Previous calendar month",month:"Past month",quarter:"Past 3 months",all:"All time",custom:"Choose dates"},
    web:"Accounts",characters:"Characters",visitsShort:"Visits",views:"Web visits",total:"Total",
    empty:"No data for these dates.",month:"Month",csv:"Download CSV",since:"Since",unavailable:"No data",
    registered:"New web accounts",recruits:"New characters",grouped:"Open a month to see each day.",auto:"Refreshes every minute",
    visits:"Visits include page loads and reloads. Only characters on the current realm count.",missing:"A dash means tracking hadn’t started yet.",
    detail:"Daily breakdown",
  },
  pt:{
    title:"Atividade do Blackout",only:"Privado",refresh:"Atualizar",reading:"Consultando registros…",
    failure:"Não foi possível atualizar a atividade. Tente novamente.",range:"Período",from:"De",to:"Até",
    error:"Escolha um período válido que termine até hoje.",date:"Dia",updated:"Atualizado",
    presets:{today:"Hoje",yesterday:"Ontem","3":"Últimos 3 dias","5":"Últimos 5 dias","7":"Últimos 7 dias",thisMonth:"Este mês",previous:"Mês anterior",month:"Último mês",quarter:"Últimos 3 meses",all:"Todo o histórico",custom:"Escolher datas"},
    web:"Contas",characters:"Personagens",visitsShort:"Visitas",views:"Visitas ao site",total:"Total",
    empty:"Sem dados nestas datas.",month:"Mês",csv:"Baixar CSV",since:"Desde",unavailable:"Sem dados",
    registered:"Novas contas do site",recruits:"Novos personagens",grouped:"Abra um mês para ver cada dia.",auto:"Atualização a cada minuto",
    visits:"As visitas incluem aberturas e recargas de páginas. Só contam os personagens do reino atual.",missing:"O traço indica que a medição ainda não havia começado.",
    detail:"Detalhes por dia",
  },
};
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
    let busy=false, queued=false;
    async function read() {
      if(busy || request.signal.aborted) return;
      busy=true;
      try {
        const pending=await waitForVisit();
        // Reconcile exactly once if the visit finished after this read started.
        if (pending) void pending.late.then(()=>{
          if(request.signal.aborted) return;
          if(busy) queued=true;
          else refreshVisible();
        });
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
      } finally {
        busy=false;
        if(queued) {queued=false;refreshVisible()}
      }
    }
    function refreshVisible() { if(document.visibilityState==="visible") void read() }
    void read();
    const timer=setInterval(refreshVisible,60_000);
    document.addEventListener("visibilitychange",refreshVisible);
    window.addEventListener("online",refreshVisible);
    return ()=>{
      request.abort();
      clearInterval(timer);
      window.removeEventListener("online",refreshVisible);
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
  const first=firstReportedDay(data);
  const [selected,setSelected]=useState<Preset|"custom">("today");
  const [expanded,setExpanded]=useState<string|null>(null);
  const [custom,setCustom]=useState({from:first,to:today});
  const {from,to}=selected==="custom"?custom:datesFor(selected,today,first);
  const valid=[from,to].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)) && from>="2000-01-01" && from<=to && to<=today;
  const {days,columns:summary}=periodReport(data,valid?from:today,valid?to:today);
  const fmt=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"});
  const brief=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:from.slice(0,4)!==to.slice(0,4)?"numeric":undefined});
  const monthFormat=new Intl.DateTimeFormat(lang,{timeZone:"UTC",month:"short",year:from.slice(0,4)!==to.slice(0,4)?"numeric":undefined});
  const labels=[c.views,c.registered,c.recruits];
  const icons=[Eye,UserPlus,ShieldPlus];
  const number=(n:number|null)=>n===null?"—":n.toLocaleString(lang);
  const partial=summary.some(item=>!item || item.from>from);
  const grouped=days.length>31;
  const months=grouped?calendarMonths(data,days):[];
  function download() {
    const file=activityCSV(data,days,[c.date+" UTC",...labels],lang==="en"?",":";");
    const url=URL.createObjectURL(new Blob([file],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");
    a.href=url;
    a.download="Blackout-"+from+"-"+to+".csv";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function dailyRows(list:string[]) {
    return list.map(day=><tr key={day} data-today={day===today}>
      <th scope="row"><time dateTime={day} title={fmt.format(atUTC(day))}>{brief.format(atUTC(day))}</time></th>
      {columns.map(m=>{
        const count=dailyValue(data,day,m);
        return <td key={m} data-missing={count===null} title={count===null?c.unavailable:undefined}>{number(count)}</td>;
      })}
    </tr>);
  }
  return <>
    <div className={css.filters}>
      <label className={css.select}>
        <select value={selected} aria-label={c.range} onChange={event=>{
          const next=event.target.value as Preset|"custom";
          if(next==="custom")setCustom({from,to});
          setExpanded(null);
          setSelected(next);
        }}>
          {[...presets,"custom" as const].map(p=><option key={p} value={p}>{c.presets[p]}</option>)}
        </select>
        <CaretDown aria-hidden="true"/>
      </label>
      {selected==="custom" ? <div className={css.dates}>
        {(["from","to"] as const).map(field=><label key={field}>{c[field]}
          <input type="date" min="2000-01-01" max={today} value={custom[field]}
            onChange={event=>{setExpanded(null);setCustom({...custom,[field]:event.target.value})}}/></label>)}
      </div> : <span aria-live="polite">{fmt.formatRange(atUTC(from),atUTC(to))}</span>}
    </div>
    {!valid ? <p role="alert">{c.error}</p> : summary.every(item=>!item) ?
      <p role="status">{c.empty}</p> : <>
      <dl className={css.totals} aria-label={c.total} aria-live="polite">
        {summary.map((entry,i)=>{
          const Icon=icons[i];
          const start=data.starts[columns[i]];
          const limited=!entry || entry.from>from;
          return <div key={columns[i]} data-metric={columns[i]}>
            <dt><Icon weight="duotone" aria-hidden="true"/>{labels[i]}</dt>
            <dd>
              <strong>{number(entry?.total??null)}</strong>
              {partial && <small data-limited={limited}>
                {limited && start ? c.since+" "+(start.slice(0,4)!==to.slice(0,4)?fmt:brief).format(atUTC(start)) :
                  entry ? brief.formatRange(atUTC(entry.from),atUTC(entry.to)) : c.unavailable}
              </small>}
            </dd>
          </div>;
        })}
      </dl>
      <p className={css.note}>{c.visits} {partial && c.missing}</p>
      {days.length>1 && <>
        <div className={css.tools}>
          <strong>{grouped?c.grouped:c.detail}</strong>
          <button type="button" onClick={download}><DownloadSimple aria-hidden="true"/>{c.csv}</button>
        </div>
        <div key={from+"-"+to} className={css.rows} data-scroll={!grouped && days.length>7}
          role="region" aria-label={c.detail} tabIndex={!grouped && days.length>7?0:undefined}>
          <table className={css.table} aria-label={c.title}>
            <thead><tr><th scope="col">{grouped?c.month:c.date} <small>UTC</small></th>
              {columns.map((m,i)=><th key={m} scope="col" title={labels[i]} aria-label={labels[i]}>
                <span className={css.wide}>{labels[i]}</span><span className={css.short}>{m==="views"?c.visitsShort:c[m]}</span>
              </th>)}
            </tr></thead>
            <tbody>
              {!grouped ? dailyRows(days) : months.map(month=>{
                const open=expanded===month.key;
                return <Fragment key={month.key}>
                  <tr className={css.month} data-open={open}>
                    <th scope="row">
                      <button type="button" aria-expanded={open} onClick={()=>setExpanded(open?null:month.key)}>
                        <CaretDown aria-hidden="true"/>{monthFormat.format(atUTC(month.days[0]))}
                      </button>
                    </th>
                    {month.columns.map((entry,i)=><td key={columns[i]} data-missing={!entry}>
                      {number(entry?.total??null)}
                      {entry && entry.from>month.days[month.days.length-1] &&
                        <small>{c.since} {brief.format(atUTC(entry.from))}</small>}
                    </td>)}
                  </tr>
                  {open && dailyRows(month.days)}
                </Fragment>;
              })}
            </tbody>
          </table>
        </div>
      </>}
    </>}
    <footer><span>{c.updated} · <time dateTime={data.checkedAt}>{new Date(data.checkedAt).toLocaleString(lang,{timeZone:"UTC",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})} UTC</time></span>
      <span>{c.auto}</span></footer>
  </>;
}
