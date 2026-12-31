"use client";

import { useId, useRef, useState } from "react";
import { ArrowRight, CheckCircle, EnvelopeSimple, Minus, Plus } from "@phosphor-icons/react";
import { languageTag, type AppLanguage } from "@/i18n/settings";
import type { TokenMailbox, VoteClickSummary } from "@/lib/voting/directory";
import { mailCopy } from "@/lib/voting/token-mail-copy";
import { readVoteCoinsResponse } from "@/lib/voting/use-vote-coins";
import { accountSignal } from "@/lib/session-renewal";
import css from "./TokenMail.module.css";

type Order = { requestId: string; guid: number; name: string; amount: number; before: number };
type Props = {
  language: AppLanguage; mailbox: TokenMailbox; balance: string; accessToken: string;
  ready: boolean; refresh: () => Promise<void>; updateSummary: (s: VoteClickSummary) => void;
};

export function TokenMail({ language, mailbox, balance, accessToken, ready, refresh, updateSummary }: Props) {
  const c = mailCopy[language], locale = languageTag(language), id = useId();
  const [guid, choose] = useState<number>();
  const [quantity, setQuantity] = useState("1");
  const [order, setOrder] = useState<Order>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"full" | "offline" | "stale" | "unknown" | "unavailable">();
  const [done, setDone] = useState<Order>();
  const lock = useRef(false);
  const amount = Number(quantity);
  const limit = Math.min(Number(balance), 50000);
  const valid = /^[1-9]\d{0,4}$/.test(quantity) && amount<=limit;
  const recipient = mailbox.characters.find(p=>p.guid===guid && !p.online);
  const canReview = ready && valid && !!recipient;
  const stale = order && (order.before!==mailbox.sent || !recipient || !valid);
  const amountText = (n: number) => n.toLocaleString(locale) + (n===1 ? " Vote Token" : " Vote Tokens");
  function reset(){
    setOrder(undefined);
    setError(undefined);
    setDone(undefined);
  }
  async function send() {
    if (!order || lock.current || (error!=="unknown" && (!canReview || stale))) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const {requestId, guid, amount, before} = order;
      const response = await fetch("/api/account/vote-mail",{
        method:"POST", cache:"no-store", signal:accountSignal(15000), redirect:"error",
        headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},
        body: JSON.stringify({requestId,guid,amount,before}),
      });
      if (!response.ok && response.status<500){
        const {code} = await response.json();
        if (code==="mail_online") setError("offline");
        else if (code==="mail_full") setError("full");
        else if (["mail_stale","mail_conflict","mail_insufficient","mail_character"].includes(code)) setError("stale");
        else setError("unavailable");
        setOrder(undefined);
        void refresh();
        return;
      }
      const updated = await readVoteCoinsResponse(response);
      if (!updated.mailbox || updated.mailbox.sent < before+amount) throw Error();
      updateSummary(updated);
      setDone(order);
      setOrder(undefined);
      choose(undefined);
      setQuantity("1");
    } catch {
      // Keep the original request id even if the response was lost after COMMIT.
      setError("unknown");
    } finally { lock.current=false; setBusy(false); }
  }
  if (!limit && !mailbox.recent.length && !done && !order) return null;
  return <section className={css.mail} aria-labelledby={id}>
    <h3 id={id}><EnvelopeSimple weight="duotone" size={23} aria-hidden/>{c.title}</h3>
    {order ? <div className={css.review}>
      <strong>{amountText(order.amount)} <ArrowRight size={17} aria-hidden/> {order.name}</strong>
      {!stale && <p>{c.after} <b>{Number(balance)-order.amount}</b></p>}
      <div className={css.controls}>
        <button type="button" disabled={busy} onClick={reset}>{c.back}</button>
        <button type="button" className={css.primary} disabled={busy || (error!=="unknown" && (!canReview || !!stale))}
          onClick={send}>{busy?c.sending:error==="unknown"?c.retry:c.confirm}</button>
      </div>
    </div> : limit>0 && <>
      <fieldset>
        <legend>{c.choose}</legend>
        <div className={css.characters}>
          {mailbox.characters.map(p=><button type="button" key={p.guid} disabled={p.online} aria-pressed={p.guid===guid && !p.online}
            onClick={()=>{reset();choose(p.guid);}}>
            <span>{p.name}</span>
            <small>{p.online ? c.online : c.level+" "+p.level}</small>
            {guid===p.guid && !p.online && <CheckCircle weight="fill" size={18} aria-hidden/>}
          </button>)}
        </div>
      </fieldset>
      {!mailbox.characters.length ? <p>{c.empty}</p> : mailbox.characters.some(p=>p.online) && <p>{c.offline}</p>}
      <div className={css.row}>
        <label htmlFor={id+"-amount"}>{c.amount} <small>1 – {limit.toLocaleString(locale)}</small></label>
        <div className={css.stepper}>
          <button type="button" aria-label={c.amount+" −1"} disabled={amount<=1} onClick={()=>{reset();setQuantity(String(amount-1));}}><Minus size={16}/></button>
          <input type="text" inputMode="numeric" id={id+"-amount"} maxLength={5} autoComplete="off"
            value={quantity} aria-invalid={!valid} onChange={e=>{
              if (/^\d{0,5}$/.test(e.target.value)) {reset();setQuantity(e.target.value);}
            }}/>
          <button type="button" aria-label={c.amount+" +1"} disabled={amount>=limit} onClick={()=>{reset();setQuantity(String(amount+1));}}><Plus size={16}/></button>
        </div>
      </div>
      <button className={css.primary} type="button" disabled={!canReview} onClick={()=>{
        if (!recipient || !canReview) return;
        reset();
        setOrder({requestId:crypto.randomUUID(),guid:recipient.guid,name:recipient.name,amount,before:mailbox.sent});
      }}>{c.review}<ArrowRight size={17} aria-hidden/></button>
    </>}
    {done && <div role="status" className={css.success}><strong>{c.success} · {done.name}</strong><p>{c.collect}</p></div>}
    {(error || stale) && !busy && <p className={css.error} role="alert">{c[error || "stale"]}</p>}
    {!!mailbox.recent.length && <details>
      <summary>{c.recent}</summary>
      {mailbox.recent.map((m,i)=><div className={css.receipt} key={i}>
        <div>{m.name}<time dateTime={m.at}>{new Date(m.at).toLocaleString(locale,{dateStyle:"short",timeStyle:"short"})}</time></div>
        <b>−{amountText(m.amount)}</b>
      </div>)}
    </details>}
  </section>;
}
