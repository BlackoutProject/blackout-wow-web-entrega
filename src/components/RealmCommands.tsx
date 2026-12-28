import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, MagnifyingGlass } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { commandText } from "@/lib/realm-commands";
import { storeShowcaseCopy } from "@/lib/store-showcase-copy";
import styles from "./RealmGuide.module.css";

const general = [
  [".mall","mall"], [".maxskill","skill"], [".chat","chat"], [".rai","reset"],
  [".buff","buff"], [".bank","bank"], [".rep","repair"], [".combat","combat"],
  ["/played","used"], ["/reload","reload"], ["/invite","invite"], ["/targetexact","locate"],
] as const;
const normalize = (s:string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim();

function CopyCommand({value,lang}:{value:string;lang:AppLanguage}) {
  const cmd = commandText(lang);
  const [status,setStatus] = useState<"copied"|"manual">();
  useEffect(()=>{
    if (status !== "copied") return;
    const timeout = setTimeout(()=>setStatus(undefined),2200);
    return ()=>clearTimeout(timeout);
  },[status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch { setStatus("manual"); }
  }
  const done = status === "copied";
  const Icon = done ? Check : Copy;
  const label = done ? cmd("copied") : cmd("copy");
  return <>
    <button type="button" aria-label={label+" "+value} title={label} onClick={copy} aria-live="polite">
      <Icon aria-hidden size={18}/><span>{label}</span>
    </button>
    {status==="manual" && <label>{cmd("manual")}<input readOnly value={value} onFocus={e=>e.target.select()}/></label>}
  </>;
}

export function RealmCommands({lang}:{lang:AppLanguage}) {
  const cmd = commandText(lang), vip = storeShowcaseCopy[lang];
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState(0);
  const options = [cmd("all"),cmd("general"),"VIP / VIP Plus"];
  const needle = normalize(query);
  const matches = [
    ...general.map(([command,key])=>({command,title:cmd(key),group:1})),
    {command:".vip",title:vip.vipMenu,group:2},
    {command:".vbuff",title:vip.vipBuff,group:2},
  ].filter(row=>(!filter || row.group===filter) &&
    normalize([row.command,row.title,options[row.group]].join(" ")).includes(needle));

  return <div className={styles.columns}>
    <section className={styles.card}>
      <h2>{cmd("commands")}</h2>
      <div className={styles.search}>
        <MagnifyingGlass size={20} aria-hidden/>
        <input aria-label={cmd("search")} placeholder={cmd("search")} type="search" maxLength={70}
          value={query} onChange={event=>setQuery(event.target.value)}/>
      </div>
      <div className={styles.filters} role="group" aria-label={cmd("commands")}>
        {options.map((label,i)=><button type="button" key={i} aria-pressed={i===filter}
          onClick={()=>setFilter(i)}>{label}</button>)}
      </div>
      <ul>
        {matches.map(row=><li key={row.command} className={styles.command}>
          <div><code>{row.command}</code><p>{row.title}</p></div>
          <CopyCommand value={row.command} lang={lang}/>
        </li>)}
      </ul>
      {!matches.length && <p role="status">{cmd("empty")}</p>}
    </section>
    <aside className={styles.card+" "+styles.benefits}>
      <h2>VIP</h2><p>{vip.vipIntro}</p><p>{vip.instanceText}</p>
      <div className={styles.membership}><h2>VIP Plus</h2><p>{vip.plusIntro}</p></div>
      <Link href="/cuenta">{cmd("account")} →</Link>
    </aside>
  </div>;
}
