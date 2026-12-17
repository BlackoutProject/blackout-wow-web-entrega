"use client";

import {useEffect,useRef} from "react";
import {usePathname} from "next/navigation";

const key = "blackout.visit.day";
let pending: Promise<unknown> | undefined;

// Keep the owner's first read behind this navigation's write, but never
// hold up the account page if the anonymous counter is slow.
export async function waitForVisit() {
  const write = pending;
  if (!write) return;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([write,new Promise(resolve=>{timeout=setTimeout(resolve,4000)})]);
    // Allow a quick initial read even during an unusually slow write.
    return pending === write ? {late:write} : undefined;
  } finally {clearTimeout(timeout)}
}

async function recordView() {
  const today = new Date().toISOString().slice(0,10);
  let first = false;
  try {
    if (localStorage.getItem(key) !== today) {
      localStorage.setItem(key,today);
      first = true;
    }
  } catch { /* Without storage we can count a page, but cannot distinguish browsers. */ }
  // A failed send must not leave the first visit marked as counted. Use a
  // portable timeout here, including on browsers without AbortSignal.timeout.
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),15000);
  try {
    const status = await fetch("/api/visits",{
      method:"POST", headers:{"X-Page-View":"1","X-Daily-Visit":first?"1":"0"},
      credentials:"omit", mode:"same-origin", referrerPolicy:"strict-origin",
      redirect:"error",keepalive:true,cache:"no-store",signal:controller.signal
    });
    if (!status.ok) throw new Error("view_not_saved");
  } catch {
    try {
      if (first && localStorage.getItem(key) === today) localStorage.removeItem(key);
    } catch { /* Storage may have been disabled while the request was in flight. */ }
    return false;
  } finally {clearTimeout(timer)}
  return true;
}

export function DailyVisit() {
  const path = usePathname();
  const counted = useRef<string|null>(null);
  useEffect(()=>{
    if (navigator.doNotTrack === "1" || navigator.webdriver ||
        (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl ||
        !["blackout-wow.com","www.blackout-wow.com"].includes(location.hostname)) return;
    function count() {
      if (document.visibilityState !== "visible") return;
      if (counted.current === path) return;
      counted.current = path;
      // No page URL, account, cookie or browser ID leaves the browser.
      // Start keepalive immediately. Queuing a navigation behind another tab's
      // network request can lose it when this document is unloaded.
      const write = recordView();
      const task = write.catch(()=>false).then(saved=>{
        if(!saved && counted.current===path) counted.current=null;
      }).finally(()=>{if(pending===task) pending=undefined});
      pending = task;
    }
    // Back/forward cache restores a page without remounting React. Only
    // restore on an actual navigation, not when switching between tabs.
    function leave(event:PageTransitionEvent) {
      if(event.persisted) counted.current=null;
    }
    count();
    window.addEventListener("pagehide",leave);
    window.addEventListener("pageshow",count);
    document.addEventListener("visibilitychange",count);
    return ()=>{
      window.removeEventListener("pagehide",leave);
      window.removeEventListener("pageshow",count);
      document.removeEventListener("visibilitychange",count);
    };
  },[path]);
  return null;
}
