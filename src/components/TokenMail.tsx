"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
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
  const [error, setError] = useState<"full" | "notSent" | "stale" | "unknown" | "unavailable">();
  const [done, setDone] = useState<Order & { online: boolean }>();
  const lock = useRef(false);
  const review = useRef<HTMLDivElement>(null);
  const quantityField = useRef<HTMLInputElement>(null);
  const success = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLDialogElement>(null);
  const wasReviewing = useRef(false);
  useEffect(() => {
    if (order) review.current?.focus();
    else if (wasReviewing.current && !done) quantityField.current?.focus();
    wasReviewing.current = !!order;
  }, [order, done]);
  // Only a successful submission creates a new receipt here. Refreshing the
  // wallet, switching language or acknowledging the dialog never sends mail.
  useEffect(() => {
    if (done && notice.current && !notice.current.open) notice.current.showModal();
  }, [done]);
  const amount = Number(quantity);
  const limit = Math.min(Number(balance), 50000);
  const valid = /^[1-9]\d{0,4}$/.test(quantity) && amount<=limit;
  const recipient = mailbox.characters.find(p=>p.guid===guid);
  const canReview = ready && valid && !!recipient;
  const stale = order && (order.before!==mailbox.sent || recipient?.name!==order.name || !valid);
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
        if (code==="mail_full") setError("full");
        else if (code==="mail_online") setError("notSent");
        else if (["mail_stale","mail_conflict","mail_insufficient","mail_character"].includes(code)) setError("stale");
        else setError("unavailable");
        setOrder(undefined);
        void refresh();
        return;
      }
      const updated = await readVoteCoinsResponse(response);
      if (!updated.mailbox || updated.mailbox.sent < before+amount) throw Error();
      // Remember the destination's status at confirmation, even after a wallet refresh.
      const online = updated.mailbox.characters.find(p=>p.guid===guid)?.online ?? recipient?.online ?? false;
      updateSummary(updated);
      setDone({...order, online});
      setOrder(undefined);
      choose(undefined);
      setQuantity("1");
    } catch {
      // Keep the original request id even if the response was lost after COMMIT.
      setError("unknown");
    } finally { lock.current=false; setBusy(false); }
  }
  return <section id="buzon" className={css.mail} aria-labelledby={id} tabIndex={-1}>
    <h3 id={id}><EnvelopeSimple weight="duotone" size={23} aria-hidden/>{c.title}</h3>
    {done && <>
    <dialog className={css.notice} ref={notice} lang={locale}
      aria-labelledby={id+"-sent"} aria-describedby={id+"-delivery "+id+"-instructions"}
      onClose={()=>success.current?.focus({preventScroll:true})}>
      <div className={css.noticeBody}>
        <div className={css.seal} aria-hidden="true">
          <EnvelopeSimple weight="duotone" size={38}/>
          <CheckCircle weight="fill" size={22}/>
        </div>
        <h4 id={id+"-sent"}>{c.success}</h4>
        <div id={id+"-delivery"} className={css.destination}>
          <strong>
            <Image src="/vote-token-61029.png" width={32} height={32} unoptimized alt=""/>
            {amountText(done.amount)}
          </strong>
          <span>
            <ArrowRight size={17} aria-label={c.to} role="img"/>
            <bdi>{done.name}</bdi>
          </span>
        </div>
        <div id={id+"-instructions"}>
          {done.online && <p>{c.refreshInbox}</p>}
          <p>{c.collect}</p>
        </div>
        <button type="button" className={css.primary} onClick={()=>notice.current?.close()}>{c.accept}</button>
      </div>
    </dialog>
    <div ref={success} role="status" tabIndex={-1} className={css.success}>
      <CheckCircle weight="fill" size={22} aria-hidden/>
      <div>
        <strong>{c.success}</strong>
        <span>{amountText(done.amount)} <ArrowRight size={16} aria-hidden/> {done.name}</span>
      </div>
    </div>
    </>}
    {order ? <div ref={review} className={css.review} tabIndex={-1} role="group" aria-labelledby={id+"-order"}>
      <div className={css.summary}>
        <strong id={id+"-order"}>{amountText(order.amount)} <ArrowRight size={17} aria-hidden/> {order.name}</strong>
        {!stale && <p>{c.after} <b>{amountText(Number(balance)-order.amount)}</b></p>}
      </div>
      <div className={css.controls}>
        <button type="button" disabled={busy} onClick={reset}>{c.back}</button>
        <button type="button" className={css.primary} disabled={busy || (error!=="unknown" && (!canReview || !!stale))}
          onClick={send}>{busy?c.sending:error==="unknown"?c.retry:c.confirm}</button>
      </div>
    </div> : limit===0 ? (!done && <p>{c.zero}</p>) : !mailbox.characters.length ? <p>{c.empty}</p> : <>
      {!done && <p>{c.help}</p>}
      <div className={css.form}>
      <fieldset>
        <legend>{c.choose}</legend>
        <div className={css.characters}>
          {mailbox.characters.map(p=><button type="button" key={p.guid} aria-pressed={p.guid===guid}
            onClick={()=>{reset();choose(p.guid);}}>
            <span>{p.name}</span>
            <small>{c.level} {p.level}</small>
            {guid===p.guid && <CheckCircle weight="fill" size={18} aria-hidden/>}
          </button>)}
        </div>
      </fieldset>
      <div className={css.row}>
        <label htmlFor={id+"-amount"}>{c.amount} <small className={!valid ? css.invalid : undefined}>1 – {limit.toLocaleString(locale)}</small></label>
        <div className={css.stepper}>
          <button type="button" aria-label={c.amount+" −1"} disabled={amount<=1} onClick={()=>{reset();setQuantity(String(Math.min(limit,amount-1)));}}><Minus size={16}/></button>
          <input ref={quantityField} type="text" inputMode="numeric" id={id+"-amount"} autoComplete="off"
            value={quantity} aria-invalid={!valid} onChange={e=>{
              reset();
              const next = e.target.value.trim();
              setQuantity(/^\d{0,5}$/.test(next) ? next.replace(/^0+(?=\d)/, "") : "");
            }}/>
          <button type="button" aria-label={c.amount+" +1"} disabled={amount>=limit} onClick={()=>{reset();setQuantity(String(amount+1));}}><Plus size={16}/></button>
        </div>
      </div>
      <button className={css.primary} type="button" disabled={!canReview} onClick={()=>{
        if (!recipient || !canReview) return;
        reset();
        setOrder({requestId:crypto.randomUUID(),guid:recipient.guid,name:recipient.name,amount,before:mailbox.sent});
      }}>{c.review}<ArrowRight size={17} aria-hidden/></button>
      </div>
    </>}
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
