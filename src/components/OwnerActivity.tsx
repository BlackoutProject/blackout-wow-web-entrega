"use client";

import {useEffect,useState} from "react";
import {ArrowClockwise, ChartBar, CaretLeft, CaretRight, LockKey, Globe, UserPlus, GameController, UsersThree} from "@phosphor-icons/react";
import {waitForVisit} from "./DailyVisit";
import {useAuth} from "@/context/AuthContext";
import {atUTC,dailyValue,datesFor,metrics,presets,summarize,trend,type Activity,type Metric,type Preset} from "@/lib/activity";
import {accountSignal} from "@/lib/session-renewal";
import css from "./OwnerActivity.module.css";

const copy = {
  es:{
    current:"Totales actuales", dailyTitle:"Altas y tráfico del período", setup:"Solo están disponibles los totales actuales de cuentas y personajes.",incomplete:"No se pudo consultar una parte del historial de visitas.",
    title:"Actividad de Blackout", only:"Privado", refresh:"Actualizar", reading:"Consultando registros…",
    failure:"No se pudieron cargar las estadísticas. Vuelve a intentarlo.", range:"Periodo", from:"Desde", to:"Hasta",
    error:"Elige un intervalo válido hasta hoy.", daily:"Detalle diario", date:"Día", updated:"Actualizado",
    presets:["Hoy","Ayer","3 días","5 días","7 días","Este mes","Mes anterior","1 mes","3 meses","Historial"],
    web:"Cuentas web", game:"Cuentas de juego", characters:"Personajes", visitors:"Visitas diarias", views:"Páginas vistas",
    monthly:"Evolución mensual", auto:"Actualización automática cada minuto", empty:"No hay datos para las fechas elegidas.", partial:"Las visitas y las páginas vistas solo cubren las fechas indicadas.",
    chart:"Evolución diaria", prev:"Días más recientes", next:"Días anteriores", first:"Datos desde", missing:"Sin registros",
    note:"Las visitas cuentan cada navegador una vez al día. Las páginas vistas incluyen recargas y cambios de página.",
    zone:"Días en UTC. Las cuentas de juego conservan la fecha del reino. El guion indica que no se medía ese dato.",
  },
  en:{
    current:"Current totals", dailyTitle:"Registrations and traffic for this period", setup:"Only current account and character totals are available.",incomplete:"Some visit history could not be loaded.",
    title:"Blackout activity", only:"Private", refresh:"Refresh", reading:"Loading activity…",
    failure:"We couldn’t load activity. Please try again.", range:"Period", from:"From", to:"To", error:"Choose a valid date range ending today or earlier.",
    daily:"Daily breakdown", date:"Day", updated:"Updated", presets:["Today","Yesterday","3 days","5 days","7 days","This month","Last month","1 month","3 months","History"],
    web:"Web accounts", game:"Game accounts", characters:"Characters", visitors:"Daily visits", views:"Page views",
    monthly:"Monthly trend", auto:"Auto-refreshes every minute", empty:"No data for the selected dates.", partial:"Visits and page views only cover the dates shown.",
    chart:"Daily trend", prev:"Newer days", next:"Earlier days", first:"Data since", missing:"No records",
    note:"Daily visits count each browser once per day. Page views include reloads and navigation between pages.",
    zone:"Days use UTC. Game accounts keep their realm registration date. A dash means tracking had not started.",
  },
  pt:{
    current:"Totais atuais", dailyTitle:"Cadastros e tráfego no período", setup:"Só estão disponíveis os totais atuais de contas e personagens.",incomplete:"Não foi possível consultar parte do histórico de visitas.",
    title:"Atividade do Blackout", only:"Privado", refresh:"Atualizar", reading:"Consultando registros…",
    failure:"Não foi possível carregar as estatísticas. Tente novamente.", range:"Período", from:"De", to:"Até", error:"Escolha um período válido que termine até hoje.",
    daily:"Detalhes por dia", date:"Dia", updated:"Atualizado", presets:["Hoje","Ontem","3 dias","5 dias","7 dias","Este mês","Mês anterior","1 mês","3 meses","Histórico"],
    web:"Contas do site", game:"Contas de jogo", characters:"Personagens", visitors:"Visitas diárias", views:"Visualizações",
    monthly:"Evolução mensal", auto:"Atualização automática a cada minuto", empty:"Sem dados para as datas selecionadas.", partial:"As visitas e visualizações cobrem apenas as datas indicadas.",
    chart:"Evolução diária", prev:"Dias mais recentes", next:"Dias anteriores", first:"Dados desde", missing:"Sem registros",
    note:"Cada navegador conta uma visita por dia. As visualizações incluem recargas e trocas de página.",
    zone:"Dias em UTC. As contas de jogo mantêm a data do reino. Um traço indica que a medição ainda não havia começado.",
  },
};
const icons = {web:UserPlus,game:GameController,characters:UsersThree,visitors:Globe,views:ChartBar};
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
  const c=copy[lang], today=data.checkedAt.slice(0,10);
  const first=Object.keys(data.days).sort()[0]||today;
  const visible:readonly Metric[]=data.current?["visitors","views"]:metrics;
  const current=data.current??summarize(data,first,today).totals;
  const [selected,setSelected]=useState<Preset|null>("7");
  const [custom,setCustom]=useState({from:first,to:today});
  const [choice,setMetric]=useState<Metric>("visitors");
  const [offset,setOffset]=useState(0);
  const {from,to}=selected?datesFor(selected,today,first):custom;
  const valid=!!from && !!to && from>="2000-01-01" && from<=to && to<=today;
  const report=summarize(data,valid?from:today,valid?to:today);
  const {totals}=report;
  const days=report.days.filter(day=>day>=first);
  const metric=visible.includes(choice) && dailyValue(data,to,choice)!==null
    ?choice:visible.find(m=>dailyValue(data,to,m)!==null)??visible[0];
  const start=Math.min(offset,Math.floor(Math.max(0,days.length-1)/size)*size);
  const fmt=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"});
  const brief=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short"});
  const date=(day:string)=>fmt.format(atUTC(day));
  const {monthly,bars}=trend(data,days,metric);
  const peak=Math.max(1,...bars.map(bar=>bar.value));
  const monthFormat=new Intl.DateTimeFormat(lang,{timeZone:"UTC",month:"short",year:"numeric"});
  const label=(day:string)=>monthly?monthFormat.format(atUTC(day)):date(day);
  const fmtNumber=(n:number|null)=>n===null?"—":n.toLocaleString(lang);
  return <>
    <div className={css.overview}>
      <h3>{c.current}</h3>
      <dl>
        {(["web","game","characters"] as const).map(key=>current[key]===undefined?null:
          <div key={key}><dt>{c[key]}</dt><dd>{fmtNumber(current[key])}</dd></div>)}
      </dl>
      {data.current && <p>{c.setup}</p>}
    </div>
    <h3 className={css.periodLabel}>{c.dailyTitle}</h3>
    {data.visitsIncomplete && <p role="alert">{c.incomplete}</p>}
    <div className={css.periods} role="group" aria-label={c.range}>
      {presets.map((period,i)=><button type="button" key={period} aria-pressed={selected===period}
        onClick={()=>{setSelected(period);setOffset(0)}}>{c.presets[i]}</button>)}
    </div>
    <div className={css.dates}>
      {(["from","to"] as const).map(field=><label key={field}>{c[field]}
        <input type="date" min="2000-01-01" max={today} value={field==="from"?from:to}
          onChange={event=>{setCustom({from,to,[field]:event.target.value});setSelected(null);setOffset(0)}}/></label>)}
    </div>
    {!valid ? <p role="alert">{c.error}</p> : <>
      <div className={css.range} aria-live="polite">
        <time dateTime={from}>{date(from)}</time>{from!==to && <> – <time dateTime={to}>{date(to)}</time></>}
      </div>
      <div className={css.tiles} data-compact={!!data.current} aria-label={c.chart} role="group">
        {visible.map(m=>{
          const Icon=icons[m], since=data.starts[m];
          const available=!!since && since<=to;
          return <button key={m} type="button" disabled={!available} aria-pressed={metric===m && available} onClick={()=>setMetric(m)}>
            <Icon aria-hidden="true" weight="duotone"/><span>{c[m]}</span>
            <strong>{fmtNumber(available ? totals[m] : null)}</strong>
            {!available ? <small>{since?c.first+" "+date(since):c.missing}</small>
              : (since>from || m==="visitors" || m==="views") && <small>{c.first+" "+date(since)}</small>}
          </button>;
        })}
      </div>
      <p>{c.note}</p>
      {(["visitors","views"] as const).some(m=>data.starts[m] && from<data.starts[m]) && <p className={css.coverage}>{c.partial}</p>}
      {bars.length>1 && <div className={css.chart}>
        <h3><ChartBar aria-hidden="true"/>{c[metric]} · {monthly?c.monthly:c.chart}</h3>
        <div className={css.bars} aria-hidden="true">
          {bars.map(({day,value})=><span key={day} title={label(day)+" · "+fmtNumber(value)}>
            <i style={{height:(value/peak)*100+"%"}}>{bars.length<=7 && <b>{fmtNumber(value)}</b>}</i>
          </span>)}
        </div>
        <div className={css.axis}><span>{label(bars[0].day)}</span><span>{label(bars[bars.length-1].day)}</span></div>
      </div>}
      {!bars.length ? <p role="status">{c.empty}</p> : <><div className={css.detail}>
        <h3>{c.daily}</h3>
        {days.length>size && <div><button aria-label={c.prev} disabled={!start} onClick={()=>setOffset(start-size)}><CaretLeft/></button>
          <span aria-live="polite">{1+start}–{Math.min(days.length,start+size)} / {days.length}</span>
          <button aria-label={c.next} disabled={start+size>=days.length} onClick={()=>setOffset(start+size)}><CaretRight/></button></div>}
      </div>
      <table className={css.table} aria-label={c.daily}>
        <thead><tr><th scope="col">{c.date}</th>{visible.map(m=><th key={m} scope="col" aria-label={c[m]}>{c[m]}</th>)}</tr></thead>
        <tbody>{days.slice(start,start+size).map(day=><tr key={day}>
          <th scope="row"><time dateTime={day} title={date(day)}>{brief.format(atUTC(day))}{from.slice(0,4)!==to.slice(0,4) && " "+day.slice(0,4)}</time></th>
          {visible.map(m=><td key={m} data-label={c[m]} data-active={m===metric}>{fmtNumber(dailyValue(data,day,m))}</td>)}
        </tr>)}</tbody>
      </table></>}
      <p>{c.zone}</p>
    </>}
    <footer>{c.updated} · <time dateTime={data.checkedAt}>{new Date(data.checkedAt).toLocaleString(lang,{timeZone:"UTC",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})} UTC</time> · {c.auto}</footer>
  </>;
}
