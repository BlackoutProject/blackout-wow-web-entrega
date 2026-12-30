"use client";
import { resolveAppLanguage } from "@/i18n/settings";

import {Fragment,useEffect,useState} from "react";
import {ArrowClockwise, CaretDown, LockKey, DownloadSimple, Eye, UserPlus, ShieldPlus, Info} from "@phosphor-icons/react";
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
    web:"Cuentas", characters:"Personajes", views:"Páginas vistas", short:"Vistas", total:"Total",
    empty:"Sin datos para estas fechas.",month:"Mes",csv:"Descargar CSV",unavailable:"Sin registro",
    registered:"Cuentas web nuevas",recruits:"Personajes nuevos",detail:"Actividad por fecha",
    coverage:"Registramos las páginas vistas desde el",since:"Desde",info:"Cómo se mide",
    help:"Cada apertura o recarga suma una vista. Contamos las altas de la web y los personajes de Blackout. «Desde» indica cuándo empezó el registro. Un guion significa que no hay datos.",
  },
  en:{
    title:"Blackout activity", only:"Private", refresh:"Refresh", reading:"Loading activity…",
    failure:"Couldn’t refresh activity. Please try again.", range:"Period", from:"From", to:"To",
    error:"Choose a valid date range ending today or earlier.",date:"Day",updated:"Updated",
    presets:{today:"Today",yesterday:"Yesterday","3":"Last 3 days","5":"Last 5 days","7":"Last 7 days",thisMonth:"This month",previous:"Last calendar month",month:"Past month",quarter:"Past 3 months",all:"All time",custom:"Choose dates"},
    web:"Accounts", characters:"Characters", views:"Page views", short:"Views", total:"Total",
    empty:"No data for these dates.",month:"Month",csv:"Download CSV",unavailable:"No data",
    registered:"New web accounts",recruits:"New characters",detail:"Activity by date",
    coverage:"Page view tracking began on",since:"Since",info:"How it works",
    help:"Each page load or reload counts as a view. We count website signups and Blackout characters. “Since” marks the start of tracking. A dash means there’s no data.",
  },
  pt:{
    title:"Atividade do Blackout",only:"Privado",refresh:"Atualizar",reading:"Consultando registros…",
    failure:"Não foi possível atualizar a atividade. Tente novamente.",range:"Período",from:"De",to:"Até",
    error:"Escolha um período válido que termine até hoje.",date:"Dia",updated:"Atualizado",
    presets:{today:"Hoje",yesterday:"Ontem","3":"Últimos 3 dias","5":"Últimos 5 dias","7":"Últimos 7 dias",thisMonth:"Este mês",previous:"Mês anterior",month:"Último mês",quarter:"Últimos 3 meses",all:"Todo o histórico",custom:"Escolher datas"},
    web:"Contas", characters:"Personagens", views:"Páginas vistas", short:"Vistas", total:"Total",
    empty:"Sem dados nestas datas.",month:"Mês",csv:"Baixar CSV",unavailable:"Sem dados",
    registered:"Novas contas do site",recruits:"Novos personagens",detail:"Atividade por data",
    coverage:"As visualizações são registradas desde",since:"Desde",info:"Como funciona",
    help:"Cada abertura ou recarga conta como uma visualização. Contamos os cadastros no site e os personagens de Blackout. “Desde” indica o início do registro. Um traço indica que não há dados.",
  },
  ru: {
    title:"Активность Blackout", only:"Личные данные", refresh:"Обновить", reading:"Загрузка статистики…",
    failure:"Не удалось обновить данные. Попробуй ещё раз.", range:"Период", from:"С", to:"По",
    error:"Выберите действительный диапазон дат, заканчивающийся сегодня или раньше.",date:"День",updated:"Обновлено",
    presets:{today:"Сегодня",yesterday:"Вчера","3":"Последние 3 дня","5":"Последние 5 дней","7":"Последние 7 дней",thisMonth:"В этом месяце",previous:"Прошлый месяц",month:"За месяц",quarter:"За 3 месяца",all:"За всё время",custom:"Выбрать даты"},
    web:"Аккаунты", characters:"Персонажи", views:"Просмотры страниц", short:"Просмотры", total:"Всего",
    empty:"За этот период данных нет.",month:"Месяц",csv:"Скачать CSV",unavailable:"Нет данных",
    registered:"Новые веб-аккаунты",recruits:"Новые персонажи",detail:"Активность по дням",
    coverage:"Просмотры учитываются с",since:"С",info:"Как считаем",
    help:"Каждое открытие и обновление страницы считается просмотром. Регистрации на сайте и создание персонажей учитываются отдельно. «С» обозначает начало сбора данных, прочерк — их отсутствие.",
  },
  it: {
    title:"Attività di Blackout", only:"Privato", refresh:"Aggiorna", reading:"Caricamento delle statistiche…",
    failure:"Impossibile aggiornare i dati. Riprova.", range:"Periodo", from:"Dal", to:"Al",
    error:"Scegli un intervallo di date valido che termina oggi o prima.",date:"Giorno",updated:"Aggiornato",
    presets:{today:"Oggi",yesterday:"Ieri","3":"Ultimi 3 giorni","5":"Ultimi 5 giorni","7":"Ultimi 7 giorni",thisMonth:"Questo mese",previous:"Mese precedente",month:"Ultimo mese",quarter:"Ultimi 3 mesi",all:"Dall’inizio",custom:"Scegli le date"},
    web:"Account", characters:"Personaggi", views:"Visualizzazioni di pagina", short:"Visite", total:"Totale",
    empty:"Nessun dato per questo periodo.",month:"Mese",csv:"Scarica CSV",unavailable:"Nessun dato",
    registered:"Nuovi account web",recruits:"Nuovi personaggi",detail:"Attività giornaliera",
    coverage:"Visualizzazioni registrate dal",since:"Dal",info:"Come funziona",
    help:"Ogni apertura o ricarica di una pagina conta come una visualizzazione. Contiamo le registrazioni sul sito e i personaggi di Blackout. «Dal» indica l’inizio della raccolta, un trattino indica dati mancanti.",
  },
  de: {
    title:"Blackout-Aktivität", only:"Privat", refresh:"Aktualisieren", reading:"Statistik wird geladen…",
    failure:"Aktualisierung fehlgeschlagen. Versuche es erneut.", range:"Zeitraum", from:"Von", to:"Bis",
    error:"Wählen Sie einen gültigen Datumsbereich, der heute oder früher endet.",date:"Tag",updated:"Aktualisiert",
    presets:{today:"Heute",yesterday:"Gestern","3":"Letzte 3 Tage","5":"Letzte 5 Tage","7":"Letzte 7 Tage",thisMonth:"Diesen Monat",previous:"Vormonat",month:"Letzter Monat",quarter:"Letzte 3 Monate",all:"Gesamter Zeitraum",custom:"Zeitraum wählen"},
    web:"Konten", characters:"Charaktere", views:"Seitenaufrufe", short:"Aufrufe", total:"Insgesamt",
    empty:"Für diesen Zeitraum liegen keine Daten vor.",month:"Monat",csv:"CSV herunterladen",unavailable:"Keine Daten",
    registered:"Neue Webkonten",recruits:"Neue Charaktere",detail:"Tagesübersicht",
    coverage:"Seitenaufrufe erfasst seit",since:"Seit",info:"So funktioniert’s",
    help:"Jeder Seitenaufruf zählt, auch beim Neuladen. Registrierungen und neue Charaktere werden getrennt gezählt. „Seit“ markiert den Beginn der Erfassung. Ein Strich bedeutet, dass Daten fehlen.",
  },
  fr: {
    title:"Activité de Blackout", only:"Privé", refresh:"Actualiser", reading:"Chargement des données…",
    failure:"Impossible d’actualiser les données. Réessaie.", range:"Période", from:"Du", to:"Au",
    error:"Choisis une période valide qui se termine au plus tard aujourd’hui.",date:"Jour",updated:"Mise à jour",
    presets:{today:"Aujourd’hui",yesterday:"Hier","3":"3 derniers jours","5":"5 derniers jours","7":"7 derniers jours",thisMonth:"Ce mois-ci",previous:"Mois civil précédent",month:"Dernier mois",quarter:"3 derniers mois",all:"Depuis le début",custom:"Choisir les dates"},
    web:"Comptes", characters:"Personnages", views:"Pages vues", short:"Vues", total:"Total",
    empty:"Aucune donnée pour ces dates.",month:"Mois",csv:"Télécharger le CSV",unavailable:"Aucune donnée",
    registered:"Nouveaux comptes web",recruits:"Nouveaux personnages",detail:"Activité par date",
    coverage:"Début du suivi des pages vues le",since:"Depuis le",info:"Mode de calcul",
    help:"Chaque chargement ou actualisation de page compte pour une vue. Le tableau recense les inscriptions au site et les personnages créés sur Blackout. « Depuis le » indique le début du suivi. Un tiret signale une donnée indisponible.",
  },
};
type Language = keyof typeof copy;

export default function OwnerActivity({token,language}:{token:string;language:string}) {
  const {refreshSession}=useAuth();
  const lang:Language=resolveAppLanguage(language);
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
      <h2 id="activity-title"><LockKey weight="duotone" aria-label={c.only} role="img"/>{c.title}</h2>
      <button type="button" aria-label={c.refresh} title={c.refresh}
        onClick={()=>{setState("loading");setAttempt(v=>v+1)}} disabled={state==="loading"}>
        <ArrowClockwise aria-hidden="true" size={19}/></button>
    </header>
    {state==="loading" && !data && <p role="status">{c.reading}</p>}
    {state==="failed" && <p role="alert">{c.failure}</p>}
    {data && <Report data={data} lang={lang}/>}
  </section>;
}

const periodKey="blackout.activity.period";
function initialPeriod():Preset {
  try {
    const saved=sessionStorage.getItem(periodKey);
    return presets.find(p=>p===saved)??"all";
  } catch {return "all"}
}

function Report({data,lang}:{data:Activity;lang:Language}) {
  const c=copy[lang],today=data.checkedAt.slice(0,10);
  const first=firstReportedDay(data);
  const [selected,setSelected]=useState<Preset|"custom">(initialPeriod);
  const [expanded,setExpanded]=useState<string|null>(null);
  const [custom,setCustom]=useState({from:first,to:today});
  const {from,to}=selected==="custom"?custom:datesFor(selected,today,first);
  const valid=[from,to].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)) && from>="2000-01-01" && from<=to && to<=today;
  const {days,columns:summary}=periodReport(data,valid?from:today,valid?to:today);
  const fmt=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"});
  const brief=new Intl.DateTimeFormat(lang,{timeZone:"UTC",day:"numeric",month:"short",year:from.slice(0,4)!==to.slice(0,4)?"numeric":undefined});
  const monthFormat=new Intl.DateTimeFormat(lang,{timeZone:"UTC",month:"short",year:from.slice(0,4)!==to.slice(0,4)?"numeric":undefined});
  const fullMonth=new Intl.DateTimeFormat(lang,{timeZone:"UTC",month:"long",year:from.slice(0,4)!==to.slice(0,4)?"numeric":undefined});
  const labels=[c.views,c.registered,c.recruits];
  const icons=[Eye,UserPlus,ShieldPlus];
  const number=(n:number|null)=>n===null?"—":n.toLocaleString(lang);
  const single=from===to;
  const hasData=valid && days.length>0;
  const viewsStart=data.starts.views;
  const showCoverage=hasData && viewsStart && viewsStart>to;
  const dateRange=()=>typeof fmt.formatRange==="function"?fmt.formatRange(atUTC(from),atUTC(to)):
    [from,to].map(day=>fmt.format(atUTC(day))).join(" – ");
  const shortDay=(day:string)=>brief.format(atUTC(day)).replace(/ de /g," ").replaceAll(".","");
  const grouped=days.length>31 && days[0].slice(0,7)!==days[days.length-1].slice(0,7);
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
  function cells(values:(number|null)[],entries?:typeof summary) {
    return values.map((value,i)=>{
      // Coverage dates stay visible in the sticky totals row as months expand.
      const first=entries?.[i]?.from;
      const start=first && first>from?first:undefined;
      return <td key={columns[i]} data-missing={value===null}
        title={value===null?c.unavailable:undefined}>
        {number(value)}
        {start && <small className={css.since}>{c.since} <time dateTime={start}>{shortDay(start)}</time></small>}
      </td>;
    });
  }
  function dailyRows(list:string[]) {
    return list.map(day=><tr key={day} data-today={day===today}>
      <th scope="row"><time dateTime={day} title={fmt.format(atUTC(day))}>{shortDay(day)}</time></th>
      {cells(columns.map(metric=>dailyValue(data,day,metric)))}
    </tr>);
  }
  return <>
    <div className={css.filters}>
      <label className={css.select}>
        <select value={selected} aria-label={c.range} onChange={event=>{
          const next=event.target.value as Preset|"custom";
          if(next==="custom")setCustom({from,to});
          try {
            if(next==="custom")sessionStorage.removeItem(periodKey);
            else sessionStorage.setItem(periodKey,next);
          } catch { /* Storage is optional in private browsing. */ }
          setExpanded(null);
          setSelected(next);
        }}>
          {[...presets,"custom" as const].map(p=><option key={p} value={p}>{c.presets[p]}</option>)}
        </select>
        <CaretDown aria-hidden="true"/>
      </label>
      {selected!=="custom" && !single && <span className={css.range} aria-live="polite">{dateRange()}</span>}
      {hasData && <button className={css.download} type="button" aria-label={c.csv} title={c.csv} onClick={download}>
        <DownloadSimple size={17} aria-hidden="true"/>CSV</button>}
    </div>
    {selected==="custom" && <div className={css.dates}>
        {(["from","to"] as const).map(field=><label key={field}>{c[field]}
          <input type="date" min="2000-01-01" max={today} value={custom[field]}
            onChange={event=>{setExpanded(null);setCustom({...custom,[field]:event.target.value})}}/></label>)}
    </div>}
    {!valid ? <p role="alert">{c.error}</p> : !hasData ?
      <p role="status">{c.empty}</p> : <>
      {showCoverage && <div className={css.coverage}>{c.coverage} {fmt.format(atUTC(viewsStart))}.</div>}
      <div key={from+"-"+to} className={css.rows} role="region" aria-label={c.detail}
        tabIndex={days.length>7?0:undefined}>
        <table className={css.table} aria-label={c.title}>
          <thead>
            <tr>
              <th scope="col">{grouped?c.month:c.date} <small>UTC</small></th>
              {columns.map((metric,i)=>{
                const Icon=icons[i];
                return <th key={metric} scope="col" title={labels[i]} aria-label={labels[i]}>
                  <Icon weight="duotone" aria-hidden="true" size={19}/>
                  <span className={css.wide}>{labels[i]}</span>
                  <span className={css.short}>{metric==="views"?c.short:c[metric]}</span>
                </th>;
              })}
            </tr>
            {!single && <tr className={css.total}><th scope="row">{c.total}</th>{cells(summary.map(x=>x?.total??null),summary)}</tr>}
          </thead>
          <tbody>
            {!grouped ? dailyRows(days) : months.map(month=>{
              const open=expanded===month.key;
              return <Fragment key={month.key}>
                <tr className={css.month} data-open={open}>
                  <th scope="row">
                    <button type="button" aria-expanded={open} onClick={()=>setExpanded(open?null:month.key)}>
                      <CaretDown aria-hidden="true"/>
                      <span className={css.wide}>{fullMonth.format(atUTC(month.days[0]))}</span>
                      <span className={css.short}>{monthFormat.format(atUTC(month.days[0]))}</span>
                    </button>
                  </th>
                  {cells(month.columns.map(x=>x?.total??null))}
                </tr>
                {open && dailyRows(month.days)}
              </Fragment>;
            })}
          </tbody>
        </table>
      </div>
    </>}
    <footer className={css.footer}>
      <details>
        <summary><Info size={16} aria-hidden="true"/>{c.info}</summary>
        <p>{c.help}</p>
      </details>
      <time dateTime={data.checkedAt} title={fmt.format(new Date(data.checkedAt))}>
        {c.updated} {new Date(data.checkedAt).toLocaleTimeString(lang,{timeZone:"UTC",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})} UTC
      </time>
    </footer>
  </>;
}
