"use client";

import { useState } from "react";
import { ArrowClockwise, ArrowUpRight, CaretDown, Copy, PlugsConnected } from "@phosphor-icons/react";
import { voteDirectory, type VoteDirectoryKey } from "@/lib/voting/directory";
import { connectionOptions, type ConnectionState } from "@/lib/voting/connection-options";
import styles from "./OwnerVoting.module.css";

const labels = {
  es: {
    title:"Conexiones de voto", private:"Solo tú", reload:"Actualizar", open:"Abrir panel del sitio",
    loading:"Consultando los sitios…", fail:"No se pudo completar la operación. Actualiza el panel y vuelve a intentarlo.",
    live:"Voto confirmado", configured:"Configurado", pilot:"En prueba", off:"Sin conectar", support:"Solo apoyo",
    start:"Guarda esta dirección en la ficha de Blackout. Después, prepara la prueba aquí.",
    callback:"Dirección de confirmación", copy:"Copiar", copied:"Copiada", generate:"Crear dirección privada", keep:"Pégala solo en el sitio indicado. Al cerrar el panel se oculta la clave.",
    key:"Clave de confirmación del sitio", id:"ID de la ficha", prepare:"Preparar prueba",
    invalid:"Revisa los datos. Usa una clave distinta por sitio, de 24 a 512 caracteres.",
    trial:"Solo tú puedes probar la recompensa. Vota desde Blackout cuando el sitio lo permita. La primera confirmación válida activará los puntos para todos.",
    vote:"Probar desde Votar", remove:"Desconectar", confirm:"Confirmar desconexión", cancel:"Cancelar",
    api:"GamesTop200 comprueba el voto de la ficha 937 al volver con la misma conexión.",
    signed:"X100Top requiere su clave privada en el servidor de Blackout. Consulta las opciones de la ficha.",
    manual:"La votación mensual de este sitio no ofrece una confirmación individual que Blackout pueda comprobar.",
    verified:"Primera confirmación", managed:"Esta conexión se administra desde el servidor.",
    stale:"La conexión cambió. Actualiza antes de continuar.",
  },
  en: {
    title:"Vote connections", private:"Only you", reload:"Refresh", open:"Open site dashboard",
    loading:"Checking sites…", fail:"Couldn’t complete the request. Refresh the panel and try again.",
    live:"Vote confirmed", configured:"Configured", pilot:"Testing", off:"Not connected", support:"Support only",
    start:"Save this address in Blackout’s listing. Then set up the test here.",
    callback:"Callback address", copy:"Copy", copied:"Copied", generate:"Create private address", keep:"Paste it only on this site. Closing the panel hides the key.",
    key:"Site verification key", id:"Listing ID", prepare:"Set up test", invalid:"Check the fields. Use a different key for each site, 24–512 characters long.",
    trial:"Only you can test the reward. Vote from Blackout when the site allows it. The first valid confirmation enables points for everyone.",
    vote:"Test from Vote", remove:"Disconnect", confirm:"Confirm disconnection", cancel:"Cancel",
    api:"GamesTop200 checks votes for listing 937 when players return on the same connection.",
    signed:"X100Top needs its private key on the Blackout server. See the listing options.",
    manual:"This monthly poll doesn’t provide individual vote confirmations that Blackout can verify.",
    verified:"First confirmation", managed:"This connection is managed on the server.",
    stale:"The connection has changed. Refresh before continuing.",
  },
  pt: {
    title:"Conexões de voto", private:"Só você", reload:"Atualizar", open:"Abrir painel do site",
    loading:"Consultando os sites…", fail:"Não foi possível concluir a operação. Atualize o painel e tente novamente.",
    live:"Voto confirmado", configured:"Configurado", pilot:"Em teste", off:"Sem conexão", support:"Apenas apoio",
    start:"Salve este endereço na página do Blackout. Depois, prepare o teste aqui.",
    callback:"Endereço de confirmação", copy:"Copiar", copied:"Copiado", generate:"Criar endereço privado", keep:"Cole apenas no site indicado. Ao fechar o painel, a chave fica oculta.",
    key:"Chave de confirmação do site", id:"ID da página", prepare:"Preparar teste", invalid:"Confira os dados. Use uma chave diferente para cada site, com 24 a 512 caracteres.",
    trial:"Só você pode testar a recompensa. Vote pelo Blackout quando o site permitir. A primeira confirmação válida libera os pontos para todos.",
    vote:"Testar em Votar", remove:"Desconectar", confirm:"Confirmar desconexão", cancel:"Cancelar",
    api:"GamesTop200 verifica o voto da página 937 quando o jogador volta pela mesma conexão.",
    signed:"O X100Top precisa da chave privada no servidor do Blackout. Consulte as opções da página.",
    manual:"A votação mensal deste site não fornece confirmações individuais que o Blackout possa verificar.",
    verified:"Primeira confirmação", managed:"Esta conexão é gerenciada pelo servidor.",
    stale:"A conexão mudou. Atualize antes de continuar.",
  },
};

type CopyText = typeof labels.es;
type Change = { action:"prepare"|"remove"; key:VoteDirectoryKey; generation?:string; secret?:string; serverId?:string };

function Setup({site,c,busy,save,language}:{site:ConnectionState; c:CopyText; busy:boolean; save:(value:Change)=>void;language:string}) {
  const {mode,panel,field} = connectionOptions[site.key];
  const [key,setKey] = useState("");
  const [remove,setRemove] = useState(false);
  const [copied,setCopied] = useState(false);
  const [copyError,setCopyError] = useState(false);
  const address = "https://blackout-wow.com/api/voting/callback/" + site.key + (mode === "url" ? "?key=" + key : "");
  return <div className={styles.setup}>
    <a target="_blank" rel="noopener noreferrer" href={panel}>{c.open} <ArrowUpRight aria-hidden/></a>
    {site.managed ? <p>{mode === "api" ? c.api : c.managed}</p> :
      mode === "support" ? <p>{c.manual}</p> :
      mode === "signed" ? <p>{c.signed}</p> :
      site.status === "off" ? <form autoComplete="off" onSubmit={event=>{
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        save({action:"prepare",key:site.key,secret:mode==="url" ? key : String(fields.get("secret")??""),serverId:String(fields.get("serverId")??"")});
      }}>
        <p>{c.start}</p><strong>{field}</strong>
        {mode==="url" && !key ? <button type="button" onClick={()=>setKey(Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join(""))}>{c.generate}</button> :
          <>
            <label>{c.callback}
              <span className={styles.copy}>
                <input readOnly value={address} onFocus={e=>e.target.select()} autoComplete="off" spellCheck={false}/>
                <button type="button" onClick={async()=>{
                  try {await navigator.clipboard.writeText(address); setCopied(true); setCopyError(false);}
                  catch {setCopyError(true);}
                }}><Copy aria-hidden/>{copied?c.copied:c.copy}</button>
              </span>
            </label>
            {copyError && <p role="alert">{c.fail}</p>}
            {mode==="url" ? <small>{c.keep}</small> : <>
              {mode==="listing" && <label>{c.id}<input required name="serverId" inputMode="numeric" pattern="[1-9][0-9]{0,18}"/></label>}
              <label>{c.key}<input type="password" autoComplete="new-password" spellCheck={false} required name="secret" minLength={24} maxLength={512}/></label>
            </>}
            <button type="submit" disabled={busy}>{c.prepare}</button>
          </>}
      </form> : <>
        {site.verifiedAt ? <p>{c.verified} · {new Date(site.verifiedAt).toLocaleString(language,{timeZone:"UTC"})} UTC</p> :
          <><p>{c.trial}</p><a href={"/votar#vote-"+site.key} target="_blank" rel="noopener noreferrer">{c.vote} <ArrowUpRight aria-hidden/></a></>}
        <div className={styles.actions}>
          {remove ? <>
            <button type="button" disabled={busy} onClick={()=>save({action:"remove", key:site.key, generation:site.generation})}>{c.confirm}</button>
            <button type="button" onClick={()=>setRemove(false)}>{c.cancel}</button>
          </> : <button type="button" onClick={()=>setRemove(true)}>{c.remove}</button>}
        </div>
      </>}
  </div>;
}

export default function OwnerVoting({token,language}:{token:string; language:string}) {
  const c = labels[language.startsWith("pt")?"pt":language.startsWith("en")?"en":"es"];
  const [sites,setSites] = useState<ConnectionState[]>([]);
  const [open,setOpen] = useState(false);
  const [selected,select] = useState<VoteDirectoryKey>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function load(change?:Change) {
    if (busy) return;
    setBusy(true);setError("");
    try {
      const response = await fetch("/api/voting/connections",{
        method:change?"POST":"GET",cache:"no-store",signal:AbortSignal.timeout(14000),
        headers:{Authorization:"Bearer "+token,...(change?{"Content-Type":"application/json"}:{})},
        body:change?JSON.stringify(change):undefined,
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data) || data.length !== voteDirectory.length) {
        setError(data?.code==="stale"?c.stale:["invalid_request","duplicate_key"].includes(data?.code)?c.invalid:c.fail);
      } else setSites(data);
    } catch {setError(c.fail);}
    finally {setBusy(false);}
  }
  return <section id="conexiones-voto" className={styles.panel}>
    <button className={styles.heading} type="button" aria-expanded={open} onClick={()=>{
      if(!open)void load();
      setOpen(!open);select(undefined);
    }}><PlugsConnected size={24} aria-hidden/><strong>{c.title}</strong><small>{c.private}</small><CaretDown aria-hidden/></button>
    {open && <>
      <div className={styles.bar}>
        <span role="status">{busy?c.loading:""}</span>
        <button type="button" onClick={()=>void load()} disabled={busy}><ArrowClockwise aria-hidden/>{c.reload}</button>
      </div>
      {error && !selected && <p role="alert">{error}</p>}
      {sites.map(site=><div key={site.key} className={styles.item}>
        <button type="button" aria-expanded={selected===site.key} onClick={()=>{select(selected===site.key?undefined:site.key);setError("");}}>
          <strong>{voteDirectory.find(s=>s.key===site.key)?.name}</strong>
          <span data-state={site.status}>{c[site.status]}</span><CaretDown aria-hidden/>
        </button>
        {selected===site.key && <>
          <Setup key={site.generation??"off"} site={site} c={c} save={load} busy={busy} language={language}/>
          {error && <p role="alert">{error}</p>}
        </>}
      </div>)}
    </>}
  </section>;
}
