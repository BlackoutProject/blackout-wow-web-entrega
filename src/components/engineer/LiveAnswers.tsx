import {useEffect,useState} from "react";
import {ArrowRight,ArrowClockwise,UserCircle,Trophy} from "@phosphor-icons/react";
import type {AppLanguage} from "@/i18n/settings";
import {armoryCopy,classColors} from "@/lib/armory/copy";
import type {ArmoryListing} from "@/lib/armory/types";
import {playedTime,type MonthlyRanking} from "@/lib/rankings/protocol";
import {rankingCopy} from "@/lib/rankings/copy";
import {langIndex,subjects} from "@/lib/engineer/guide";
import {probePath,rankingPath,type Probe} from "@/lib/engineer/probe";
import css from "./EngineerChat.module.css";

const lines={
  es:{loading:"Consultando el reino…",error:"No pude leer el registro de Blackout. Puedes volver a consultarlo.",retry:"Reintentar",none:"No encontré ese nombre en Blackout. Prueba con las primeras letras.",name:"Escribe el nombre o parte de él, de 2 a 12 letras. Te mostraré el nivel, la clase y un enlace al equipo en 3D.",rank:"¿Qué podio quieres ver? Puedo comparar el mes actual con el histórico. Para ver los votos, entra en tu cuenta.",empty:"Todavía no hay resultados para este periodo.",partial:"Provisional · El registro del periodo está incompleto.",top:"Ver top 10",all:"Histórico",now:"Este mes",byAccount:"Por cuenta",inspect:"Ver equipo",ready:"El reino está en línea. Si te quedas en «Connecting», revisa primero el realmlist y los parches.",down:"El reino figura desconectado. Consulta los avisos en Discord antes de cambiar tu instalación.",unknown:"No he podido confirmar el estado del reino.",status:["Comprobando…","Reino en línea","Reino desconectado","Consultar estado"]},
  en:{loading:"Checking the realm…",error:"I couldn’t read the Blackout records. You can try again.",retry:"Retry",none:"I couldn’t find that name on Blackout. Try the first few letters.",name:"Enter 2 to 12 letters of a character’s name. I’ll show their level, class and a link to their gear in 3D.",rank:"Which leaders should I look up? Choose this month or all time. Sign in to view voting ranks.",empty:"No results for this period yet.",partial:"Provisional · Records for this period are incomplete.",top:"View top 10",all:"All time",now:"This month",byAccount:"By account",inspect:"Inspect gear",ready:"The realm is online. If you’re stuck on “Connecting”, check your realmlist and patches first.",down:"The realm is reporting offline. Check Discord announcements before changing your installation.",unknown:"I couldn’t confirm the realm status.",status:["Checking…","Realm online","Realm offline","Check status"]},
  pt:{loading:"Consultando o reino…",error:"Não consegui ler os registros do Blackout. Você pode tentar de novo.",retry:"Tentar de novo",none:"Não encontrei esse nome no Blackout. Tente as primeiras letras.",name:"Digite de 2 a 12 letras do nome do personagem. Vou mostrar o nível, a classe e o link para ver o equipamento em 3D.",rank:"Qual pódio quer ver? Escolha o mês atual ou o histórico. Entre na sua conta para ver os votos.",empty:"Ainda não há resultados para esse período.",partial:"Provisório · Os registros do período estão incompletos.",top:"Ver top 10",all:"Histórico",now:"Este mês",byAccount:"Por conta",inspect:"Ver equipamento",ready:"O reino está online. Se a conexão travar em “Connecting”, confira o realmlist e os patches primeiro.",down:"O reino aparece offline. Confira os avisos no Discord antes de alterar sua instalação.",unknown:"Não consegui confirmar o estado do reino.",status:["Verificando…","Reino online","Reino offline","Verificar status"]},
  ru: {loading:"Проверяем сервер…",error:"Не удалось загрузить данные Blackout. Попробуй ещё раз.",retry:"Повторить",none:"Я не смог найти это имя в Блэкуте, попробуйте первые буквы.",name:"Введи от 2 до 12 букв имени персонажа. Я покажу его уровень, класс и ссылку на экипировку в 3D.",rank:"Выбирай в этом месяце или все время, подписывай, чтобы посмотреть на депутатские звания.",empty:"Результаты за этот период пока отсутствуют.",partial:"Предварительные данные · История за этот период неполная.",top:"Вид Верхний 10",all:"За всё время",now:"В этом месяце",byAccount:"По аккаунту",inspect:"Посмотреть экипировку",ready:"Сервер в сети.",down:"Сервер не в сети. Проверь объявления в Discord, прежде чем менять файлы игры.",unknown:"Не удалось проверить статус сервера.",status:["Проверяю…","Сервер в сети","Сервер отключён","Проверить статус"]},
  it: {loading:"Verifica del reame…",error:"Non riesco a leggere i dati di Blackout. Riprova.",retry:"Riprova",none:"Non riuscivo a trovare quel nome su Blackout. Provare le prime lettere.",name:"Inserisci da 2 a 12 lettere del nome del personaggio. Ti mostrerò livello, classe e un link all’equipaggiamento in 3D.",rank:"Quali leader dovrei cercare? Scegli questo mese o tutto il tempo. Accedi per visualizzare i gradi di voto.",empty:"Nessun risultato per questo periodo ancora.",partial:"Dati provvisori · Storico incompleto per questo periodo.",top:"Visualizza top 10",all:"Dall’inizio",now:"Questo mese",byAccount:"Per account",inspect:"Esamina equipaggiamento",ready:"Il reame è online.",down:"Il reame è offline. Controlla gli avvisi su Discord prima di modificare l’installazione.",unknown:"Non riesco a verificare lo stato del reame.",status:["Controllo…","Reame online","Reame offline","Verifica stato"]},
  de: {loading:"Realm wird geprüft…",error:"Die Blackout-Daten konnten nicht geladen werden. Versuche es erneut.",retry:"Wiederholen",none:"Ich konnte diesen Namen nicht auf Blackout finden.",name:"Gib 2 bis 12 Buchstaben eines Charakternamens ein. Ich zeige dir Stufe, Klasse und einen Link zur 3D-Ausrüstung.",rank:"Welche Führer soll ich nach oben suchen? Wählen Sie diesen Monat oder die ganze Zeit. Melden Sie sich an, um Abstimmungsreihen anzuzeigen.",empty:"Noch keine Ergebnisse für diesen Zeitraum.",partial:"Vorläufig · Für diesen Zeitraum fehlen Daten.",top:"Ansicht oben 10",all:"Gesamter Zeitraum",now:"Diesen Monat",byAccount:"Nach Konto",inspect:"Ausrüstung ansehen",ready:"Der Realm ist online.",down:"Der Realm ist offline. Prüfe die Hinweise auf Discord, bevor du deine Installation änderst.",unknown:"Ich konnte den Realmstatus nicht prüfen.",status:["Überprüft…","Realm online","Realm offline","Status prüfen"]},
  fr: {loading:"Vérification du royaume…",error:"Impossible de consulter les données de Blackout. Tu peux réessayer.",retry:"Réessayer",none:"Je n’ai pas trouvé ce nom sur Blackout. Essaie les premières lettres.",name:"Saisis entre 2 et 12 lettres du nom du personnage. Je te montrerai son niveau, sa classe et un lien vers son équipement en 3D.",rank:"Quel classement veux-tu consulter ? Choisis le mois en cours ou l’historique. Connecte-toi pour voir le classement des votes.",empty:"Aucun résultat pour cette période.",partial:"Provisoire · Les données de cette période sont incomplètes.",top:"Voir le top 10",all:"Depuis le début",now:"Ce mois-ci",byAccount:"Par compte",inspect:"Inspecter l’équipement",ready:"Le royaume est en ligne. Si tu restes bloqué à la connexion, vérifie d’abord ton fichier realmlist et tes correctifs.",down:"Le royaume est hors ligne. Consulte les annonces sur Discord avant de modifier ton installation.",unknown:"Je n’ai pas pu vérifier l’état du royaume.",status:["Vérification…","Royaume en ligne","Royaume hors ligne","Vérifier l’état"]}
};

function readPublic(path:string,signal:AbortSignal){
  return fetch(path,{signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"})
    .then(res=>{if(!res.ok)throw Error();return res.json()});
}

export function useRealm(opened:boolean,lang:AppLanguage){
  const [stamp,setStamp]=useState(0);
  const [status,setStatus]=useState(0);
  useEffect(()=>{
    if(!opened)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),8000);
    let active=true;
    readPublic("/api/realm-status",controller.signal).then(result=>{
      if(active)setStatus(result.realmStatus==="ONLINE"?1:result.realmStatus==="OFFLINE"?2:3);
    }).catch(()=>{if(active)setStatus(3)}).finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);controller.abort()};
  },[opened,stamp]);
  return {status,label:lines[lang].status[status],refresh:()=>{setStatus(0);setStamp(v=>v+1)}};
}

export function LiveOptions({probe,lang,choose,close}:{probe:Probe;lang:AppLanguage;choose:(p:Probe)=>void;close:()=>void}){
  const c=lines[lang], labels=rankingCopy[lang].categories;
  if(probe.kind!=="chooseBoard"&&probe.kind!=="board")return null;
  const lifetime=probe.kind==="board"&&probe.lifetime;
  return <div className={css.options}>
    {probe.kind==="board" && <button onClick={()=>choose({...probe,lifetime:!lifetime})}>{lifetime?c.now:c.all}</button>}
    {(["pvp","creatures","playtime"] as const).map(metric=>probe.kind==="board"&&metric===probe.metric?null:
      <button key={metric} onClick={()=>choose({kind:"board",metric,lifetime})}>{labels[metric]}</button>)}
    <a onClick={close} href="/armeria/clasificaciones?category=votes">{labels.votes}<ArrowRight/></a>
  </div>;
}

export function LiveAnswer({probe,lang,opened,close,status}:{probe:Probe;lang:AppLanguage;opened:boolean;close:()=>void;status:number}){
  const c=lines[lang], armory=armoryCopy[lang];
  const [data,setData]=useState<ArmoryListing|MonthlyRanking|"error"|null>(null);
  const path=probe.kind==="status"?null:probePath(probe);
  useEffect(()=>{
    if(!opened||!path||data)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),9500);
    let active=true;
    readPublic(path,controller.signal).then(result=>{
      if(!active)return;
      if(probe.kind==="character" && Array.isArray(result?.results) ||
        probe.kind==="board" && result?.metric===probe.metric && Array.isArray(result.entries)
        && result.entries.every((e:{score:string})=>/^\d+$/.test(e.score)))setData(result);
      else setData("error");
    }).catch(()=>{if(active)setData("error")}).finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);controller.abort()};
  },[opened,path,data,probe]);
  function content(){
    if(probe.kind==="status")return <p>{[c.loading,c.ready,c.down,c.unknown][status]}</p>;
    if(probe.kind==="askName")return <p>{c.name}</p>;
    if(probe.kind==="chooseBoard")return <p>{c.rank}</p>;
    if(!data)return <p role="status">{c.loading}</p>;
    if(data==="error")return <><p>{c.error}</p><div className={css.options}><button onClick={()=>setData(null)}><ArrowClockwise/>{c.retry}</button></div></>;
    if("results" in data && probe.kind==="character"){
      const profiles=data.results.filter(ch=>ch.source==="new"&&Number.isSafeInteger(ch.id)).slice(0,3);
      return profiles.length?<><h3><UserCircle/>{subjects.armory[langIndex(lang)]} · {c.inspect}</h3>
        {profiles.map(ch=><a key={ch.id} onClick={close} href={"/armeria/personaje/new/"+ch.id} className={css.record}>
          <div><strong style={{color:classColors[ch.classId]}}>{ch.name}</strong>
          <small>{armory.level} {ch.level} · {armory.classes[ch.classId]}{ch.guild?" · "+ch.guild:""}</small></div>
          <ArrowRight/></a>)}</>:<p>{c.none}</p>;
    }
    if("entries" in data && probe.kind==="board"){
      const label=probe.lifetime?c.all:new Date(data.month+"-01T00:00:00Z").toLocaleDateString(lang,{month:"long",year:"numeric",timeZone:"UTC"});
      const partial=data.state==="partial"||data.entries.some(e=>e.minimum);
      return <><h3><Trophy/>{rankingCopy[lang].categories[probe.metric]} · {label}</h3>
        {data.groupBy==="account" && <small>{c.byAccount}</small>}
        {data.entries.length?data.entries.slice(0,3).map(e=>{
          const name=<><span>#{e.rank}</span><strong>{e.name}</strong>
            <b>{probe.metric==="playtime"?playedTime(e.score,lang):BigInt(e.score).toLocaleString(lang)}</b></>;
          return e.guid&&/^\d+$/.test(e.guid)?<a key={e.rank} onClick={close} className={css.record} href={"/armeria/personaje/new/"+e.guid}>{name}</a>:
            <div key={e.rank} className={css.record}>{name}</div>;
        }):<p>{c.empty}</p>}
        {partial&&<small>{c.partial}</small>}
        <div className={css.links}><a href={"/armeria/clasificaciones"+rankingPath(probe.metric,probe.lifetime)} onClick={close}>{c.top}<ArrowRight/></a></div>
      </>;
    }
    return <p>{c.error}</p>;
  }
  return <div className={css.answer}>{content()}</div>;
}
