"use client";
import { locales, resolveAppLanguage } from "@/i18n/settings";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { voteCopy } from "@/lib/voting/copy";
import type { VoteSummary } from "@/lib/voting/types";

export function AccountVotingPanel({ accessToken }: { accessToken: string }) {
  const { i18n } = useTranslation();
  const c = voteCopy(i18n.language);
  const locale = locales[resolveAppLanguage(i18n.language)];
  const [summary, setSummary] = useState<VoteSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const startRequest = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    if (request.current && !request.current.signal.aborted) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setError(null);
    try {
      const response = await fetch("/api/voting", { headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store", signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.code || "unavailable");
      if (typeof result.balance !== "string" || !/^\d+$/.test(result.balance) || !Array.isArray(result.providers) || !Array.isArray(result.history))
        throw new Error("unavailable");
      if (mounted.current && !controller.signal.aborted) setSummary(result as VoteSummary);
    } catch (e) {
      if (!controller.signal.aborted && mounted.current) setError(e instanceof Error ? e.message : "unavailable");
    } finally {
      if (request.current === controller) { request.current = null; if (mounted.current) setLoading(false); }
    }
  }, [accessToken]);

  useEffect(() => {
    mounted.current = true; setSummary(null); setPendingUrl(null);
    void refresh();
    const onReturn = () => { if (!document.hidden) void refresh(); };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      mounted.current = false; request.current?.abort(); startRequest.current?.abort();
      window.removeEventListener("focus", onReturn); document.removeEventListener("visibilitychange", onReturn);
    };
  }, [refresh]);

  async function begin(provider: string) {
    if (startRequest.current) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const controller = new AbortController(); startRequest.current = controller;
    setStarting(provider); setError(null); setPendingUrl(null);
    try {
      const response = await fetch(`/api/voting/start/${encodeURIComponent(provider)}`, {
        method: "POST", headers: { Authorization: `Bearer ${accessToken}` }, signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.code || "unavailable");
      const url = new URL(result.url);
      if (url.protocol !== "https:") throw new Error("unavailable");
      if (!mounted.current || controller.signal.aborted) { tab?.close(); return; }
      setPendingUrl(url.href);
      if (tab) tab.location.replace(url.href);
    } catch (e) {
      tab?.close();
      if (!controller.signal.aborted && mounted.current) setError(e instanceof Error ? e.message : "unavailable");
    } finally { startRequest.current = null; if (mounted.current) setStarting(null); }
  }

  const errorText = error === "session_expired" ? c.session : error === "not_ready" ? c.notReady :
    error === "cooldown" ? c.cooldown : error === "too_many_attempts" ? c.attempts :
    error === "provider_unavailable" ? c.unavailable : error === "account_unlinked" ? c.account : c.error;
  const date = (value: string) => new Date(value).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return <section id="votos" aria-labelledby="vote-title" className="scroll-mt-28 rounded-2xl border border-amber-400/20 bg-zinc-950/85 p-5 shadow-[0_12px_36px_rgba(0,0,0,.25)] sm:p-7">
    <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-lg">
        <p className="text-[10px] font-bold tracking-[0.24em] text-amber-400">{c.eyebrow}</p>
        <h2 id="vote-title" className="mt-2 font-display text-2xl text-zinc-50 sm:text-3xl">{c.title}</h2>
        <p className="mt-3 text-sm leading-6 text-zinc-300">{c.intro}</p>
      </div>
      <div className="min-w-36 rounded-xl border border-amber-400/20 bg-amber-400/5 px-5 py-4 text-center">
        <p className="text-xs text-zinc-300">{c.balance}</p>
        <p className="mt-2 font-display text-4xl tabular-nums text-amber-200" aria-live="polite">{summary ? BigInt(summary.balance).toLocaleString(locale) : "—"}</p>
      </div>
    </div>
    <div className="mt-5 border-t border-white/10 pt-5 text-sm leading-6">
      <p className="font-semibold text-amber-100">{c.rule}</p><p className="mt-1 text-zinc-400">{c.saving}</p>
    </div>
    {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/20 bg-red-950/20 p-3 text-sm leading-6 text-red-200">{errorText}</p>}
    {pendingUrl && <div role="status" className="mt-4 rounded-lg border border-amber-400/25 bg-amber-950/20 p-4 text-sm leading-6 text-amber-100">
      <p>{c.pending}</p><a href={pendingUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block underline underline-offset-4">{c.continue} ↗</a>
    </div>}
    <div className="mt-5 flex items-center justify-between gap-3">
      <p className="text-xs text-zinc-500" aria-live="polite">{loading ? c.loading : c.confirmation}</p>
      <button onClick={() => void refresh()} disabled={loading} className="shrink-0 rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200 transition-colors hover:border-amber-400/50 hover:text-amber-100 disabled:opacity-50">{c.refresh}</button>
    </div>
    {summary && <>
      {!summary.providers.some(p => p.status !== "unavailable") && <p className="mt-5 text-sm leading-6 text-zinc-400">{c.noProviders}</p>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {summary.providers.map(p => <div key={p.key} className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${p.status === "available" ? "border-amber-400/25 bg-amber-500/5" : "border-white/10 bg-white/[0.02]"}`}>
          <div className="min-w-0"><h3 className="truncate text-sm font-semibold text-zinc-100">{p.name}</h3>
            <p className={`mt-1 text-xs ${p.status === "available" ? "text-amber-200" : "text-zinc-400"}`}>{p.status === "available" ? c.available : p.status === "waiting" ? c.waiting : c.upcoming}</p>
            {p.status === "waiting" && p.nextVoteAt && <time dateTime={p.nextVoteAt} className="mt-1 block text-xs text-zinc-400">{date(p.nextVoteAt)}</time>}
          </div>
          <button onClick={() => void begin(p.key)} disabled={p.status !== "available" || starting !== null}
            className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-100 transition-colors hover:bg-amber-400/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-transparent disabled:text-zinc-600">
            {starting === p.key ? c.opening : c.vote}
          </button>
        </div>)}
      </div>
      <div className="mt-7 border-t border-white/10 pt-5">
        <h3 className="font-display text-base text-zinc-100">{c.history}</h3>
        {summary.history.length === 0 ? <p className="mt-3 text-sm text-zinc-400">{c.empty}</p> :
          <ul className="mt-3 divide-y divide-white/10">{summary.history.map(h => <li key={h.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div><p className="text-zinc-200">{h.provider}</p><time dateTime={h.at} className="mt-1 block text-xs text-zinc-500">{date(h.at)}</time></div>
            <span className="font-semibold text-amber-200">{c.point}</span>
          </li>)}</ul>}
      </div>
    </>}
  </section>;
}
