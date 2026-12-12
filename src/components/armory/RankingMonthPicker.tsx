"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDots, CaretDown, Check } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { rankingCopy } from "@/lib/rankings/copy";
import styles from "./RankingMonthPicker.module.css";

type Props = {
  language: AppLanguage;
  months: string[];
  value: string;
  current: string;
  onSelect: (month: string) => void;
};

export function RankingMonthPicker({ language, months, value, current, onSelect }: Props) {
  const c = rankingCopy[language], id = useId();
  const root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const open = active !== null;
  const formatter = new Intl.DateTimeFormat(language, { month: "long", year: "numeric", timeZone: "UTC" });
  const label = (month: string) => formatter.format(new Date(month + "-01T00:00:00Z"));
  const selected = Math.max(0, months.indexOf(active ?? value));

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    list.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[selected]?.scrollIntoView({ block: "nearest" });
  }, [open, selected]);

  function close(choice?: string) {
    setActive(null);
    button.current?.focus({ preventScroll: true });
    if (choice && choice !== value) onSelect(choice);
  }

  function navigate(event: KeyboardEvent) {
    const last = months.length - 1;
    switch (event.key) {
      case "Escape": close(); break;
      case "Home": setActive(months[0]); break;
      case "End": setActive(months[last]); break;
      case "ArrowUp": setActive(months[Math.max(0, selected - 1)]); break;
      case "ArrowDown": setActive(months[Math.min(last, selected + 1)]); break;
      case "Enter": case " ": close(months[selected]); break;
      case "Tab": setActive(null); return;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return <div ref={root} className={styles.picker}>
    <button ref={button} className={styles.trigger} type="button" aria-expanded={open}
      aria-haspopup="listbox" aria-controls={open ? id : undefined}
      onClick={() => setActive(open ? null : value)}
      onKeyDown={e => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setActive(value); }
        if (e.key === "Escape") close();
      }}>
      <CalendarDots size={25} weight="duotone" aria-hidden="true"/>
      <span><small>{c.month}</small><strong>{label(value)}</strong></span>
      <CaretDown size={16} weight="bold" aria-hidden="true"/>
    </button>
    {open && <div ref={list} id={id} role="listbox" aria-label={c.month} tabIndex={-1}
      aria-activedescendant={id + "-" + selected} className={styles.list} onKeyDown={navigate}>
      {months.map((month, index) => <div key={month} id={id + "-" + index} role="option"
        aria-selected={value === month} data-active={index === selected} className={styles.option}
        onClick={() => close(month)}>
        <span className={styles.number} aria-hidden="true">{month.slice(-2)}</span>
        <span className={styles.name}>{label(month)}{month === current && <small>{c.current}</small>}</span>
        {value === month && <Check size={18} weight="bold" aria-hidden="true"/>}
      </div>)}
    </div>}
  </div>;
}
