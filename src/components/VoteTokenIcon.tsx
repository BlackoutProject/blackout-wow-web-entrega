"use client";

import Image from "next/image";
import { Info } from "@phosphor-icons/react";
import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { languageTag, type AppLanguage } from "@/i18n/settings";
import { voteWalletCopy } from "@/lib/voting/wallet-copy";
import styles from "./VoteTokenIcon.module.css";

const copy = {
  es: { inspect: "Ver detalles de la ficha de votación de Blackout-WoW", name: "Ficha de votación de Blackout-WoW", quality: "Épica", bound: "Ligada a la cuenta", earn: "Se obtiene exclusivamente al votar por Blackout-WoW en la web oficial." },
  en: { inspect: "View Blackout-WoW Voting Token details", name: "Blackout-WoW Voting Token", quality: "Epic", bound: "Account Bound", earn: "Earned exclusively by voting for Blackout-WoW on the official website." },
  pt: { inspect: "Ver detalhes da ficha de votação de Blackout-WoW", name: "Ficha de votação de Blackout-WoW", quality: "Épica", bound: "Vinculada à conta", earn: "Obtida exclusivamente ao votar no Blackout-WoW pelo site oficial." },
  ru: { inspect: "Подробнее о жетоне голосования Blackout-WoW", name: "Жетон голосования Blackout-WoW", quality: "Эпический", bound: "Привязан к учётной записи", earn: "Можно получить только за голосование за Blackout-WoW на официальном сайте." },
  it: { inspect: "Vedi i dettagli del gettone di voto di Blackout-WoW", name: "Gettone di voto di Blackout-WoW", quality: "Epico", bound: "Vincolato all’account", earn: "Si ottiene esclusivamente votando per Blackout-WoW sul sito ufficiale." },
  de: { inspect: "Details zur Abstimmungsmarke von Blackout-WoW anzeigen", name: "Abstimmungsmarke von Blackout-WoW", quality: "Episch", bound: "Accountgebunden", earn: "Du erhältst diese Marke ausschließlich, wenn du auf der offiziellen Website für Blackout-WoW abstimmst." },
  fr: { inspect: "Voir les détails du jeton de vote de Blackout-WoW", name: "Jeton de vote de Blackout-WoW", quality: "Épique", bound: "Lié au compte", earn: "S’obtient exclusivement en votant pour Blackout-WoW sur le site officiel." },
};
const esMX = "Se obtiene exclusivamente al votar por Blackout-WoW en el sitio web oficial.";

// Keep the realm name together without changing the text copied from the game.
function itemText(text: string) {
  const [before, after] = text.split("Blackout-WoW");
  return after === undefined ? text : <>{before}<span className={styles.brand}>Blackout-WoW</span>{after}</>;
}

type Props = {
  language: AppLanguage;
  size?: number;
  balance?: string | null;
  receipt?: { site: string; points: number };
  children?: ReactNode;
  className?: string;
};

// Item 61029, display 100480 in the Blackout client.
function TokenArt({ size }: { size: number }) {
  return <span className={styles.item} data-item-id="61029" data-display-id="100480" aria-hidden="true" style={{ width: size, height: size }}>
    <Image src="/vote-token-61029.png" alt="" width={size} height={size} loading={size >= 46 ? "eager" : "lazy"} unoptimized />
    {size >= 46 && <Info className={styles.hint} size={17} weight="fill" />}
  </span>;
}

// Anchor to the visible viewport, including pinch zoom and small landscape screens.
// A portal keeps the item card outside the scrollable history and its clipped edges.
function place(anchor: HTMLElement, tip: HTMLElement) {
  const view = window.visualViewport;
  const left = (view?.offsetLeft ?? 0) + 10;
  const top = (view?.offsetTop ?? 0) + 10;
  const width = (view?.width ?? document.documentElement.clientWidth) - 20;
  const height = (view?.height ?? document.documentElement.clientHeight) - 20;
  const bounds = anchor.getBoundingClientRect();
  const gap = 10;
  tip.style.maxWidth = width + "px";
  tip.style.maxHeight = height + "px";
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const above = bounds.top - gap - h;
  const below = bounds.bottom + gap;
  let x = bounds.left + (bounds.width - w) / 2;
  const preferAbove = above >= top + 64;
  let y = preferAbove || below + h > top + height ? above : below;
  if (y < top) {
    // When vertical space is tight, prefer the side with room for the full card.
    const icon = anchor.querySelector("[data-item-id]")?.getBoundingClientRect() ?? bounds;
    if (bounds.right + gap + w <= left + width) x = bounds.right + gap;
    else if (bounds.left - gap - w >= left) x = bounds.left - gap - w;
    else if (icon.right + gap + w <= left + width) x = icon.right + gap;
    y = bounds.top + (bounds.height - h) / 2;
  }
  tip.style.left = Math.round(Math.max(left, Math.min(x, left + width - w))) + "px";
  tip.style.top = Math.round(Math.max(top, Math.min(y, top + height - h))) + "px";
}

export function VoteTokenIcon({ size = 56, language, balance, receipt, children, className }: Props) {
  const c = copy[language];
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [mode, setMode] = useState<"hover" | "focus" | "pinned" | null>(null);
  const open = mode !== null;
  const mexicanSpanish = open && language === "es" && /^es-MX(?:-|$)/i.test(navigator.language);
  const cancel = useCallback(() => window.clearTimeout(timer.current), []);
  const close = useCallback(() => {
    cancel();
    setMode(null);
  }, [cancel]);
  function show(next: NonNullable<typeof mode>) {
    cancel();
    window.dispatchEvent(new CustomEvent("blackout:inspect-token", { detail: id }));
    setMode(next);
  }
  function leave() {
    cancel();
    if (mode === "hover") timer.current = window.setTimeout(close, 160);
  }

  useLayoutEffect(() => cancel, [cancel]);
  useLayoutEffect(() => {
    const button = trigger.current, tip = card.current;
    if (!open || !button || !tip) return;
    const position = () => place(button, tip);
    position();
    const resize = new ResizeObserver(position);
    resize.observe(tip);
    resize.observe(button);
    const outside = (e: Event) => {
      if (e.target instanceof Node && !button.contains(e.target) && !tip.contains(e.target)) close();
    };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const other = (e: Event) => { if ((e as CustomEvent).detail !== id) close(); };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", outside, true);
    document.addEventListener("keydown", escape);
    window.addEventListener("blackout:inspect-token", other);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      resize.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", outside, true);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("blackout:inspect-token", other);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
    };
  }, [open, id, close]);

  return <>
    <button type="button" ref={trigger}
      className={[styles.trigger, styles.inspect, className].filter(Boolean).join(" ")}
      aria-label={receipt ? `+${receipt.points} Vote Token · ${receipt.site}` : children ? undefined : c.inspect}
      aria-describedby={open ? id : undefined}
      onPointerEnter={e => {
        if (e.pointerType === "touch") return;
        cancel();
        if (!open) timer.current = window.setTimeout(() => show("hover"), 100);
      }}
      onPointerLeave={leave} onPointerCancel={leave}
      onFocus={e => { if (e.currentTarget.matches(":focus-visible")) show("focus"); }}
      onBlur={close}
      onClick={() => {
        if (mode === "pinned") close();
        else show("pinned");
      }}>
      <TokenArt size={size}/>{children}
    </button>
    {open && createPortal(
      <div ref={card} role="tooltip" id={id} lang={mexicanSpanish ? "es-MX" : languageTag(language)} className={styles.card}
        onPointerEnter={cancel} onPointerLeave={leave}>
        <div className={styles.title}>
          <TokenArt size={42}/>
          <div>
            <strong>{itemText(c.name)}</strong>
            <span>{c.quality} · {c.bound}</span>
          </div>
        </div>
        <div className={styles.rule} aria-hidden="true"/>
        <p className={styles.earn}>{itemText(mexicanSpanish ? esMX : c.earn)}</p>
        <div className={styles.ids}><small>#61029</small><small>Display 100480</small></div>
        {receipt ? <div className={styles.detail}><span>{receipt.site}</span><b>+{receipt.points} Vote Token</b></div>
          : balance != null && <div className={styles.detail}><span>{voteWalletCopy(language).total}</span>
            <b>{BigInt(balance).toLocaleString(languageTag(language))}<TokenArt size={18}/></b></div>}
      </div>, document.body)}
  </>;
}
