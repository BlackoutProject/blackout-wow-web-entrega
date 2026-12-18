"use client";

import {useEffect,useRef} from "react";
import {usePathname} from "next/navigation";

const key = "blackout.visit.day";
const writes=new Set<Promise<boolean>>();

// Keep the owner's first read behind this navigation's write, but never
// hold up the account page if the anonymous counter is slow.
export async function waitForVisit() {
  if (!writes.size) return;
  const active = [...writes];
  const write = Promise.all(active);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([write,new Promise(resolve=>{timeout=setTimeout(resolve,4000)})]);
    // Allow a quick initial read even during an unusually slow write.
    return active.some(task=>writes.has(task)) ? {late:write} : undefined;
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
    if(counted.current!==path) counted.current=null;
    // Only defer a view that has never been sent. Retrying after a timeout
    // could double count a write that already reached the database.
    let deferredDay:string|undefined;
    function count() {
      if (document.visibilityState !== "visible" || counted.current === path) return;
      const today=new Date().toISOString().slice(0,10);
      if (navigator.onLine===false) {
        deferredDay ??= today;
        return;
      }
      counted.current = path;
      if (deferredDay && deferredDay!==today) return;
      const task=recordView().catch(()=>false);
      writes.add(task);
      void task.then(()=>writes.delete(task));
    }
    // Back/forward cache restores a page without remounting React. Only
    // restore on an actual navigation, not when switching between tabs.
    function leave(event:PageTransitionEvent) {
      if(event.persisted) {
        counted.current=null;
        deferredDay=undefined;
      }
    }
    count();
    window.addEventListener("online",count);
    window.addEventListener("pagehide",leave);
    window.addEventListener("pageshow",count);
    document.addEventListener("visibilitychange",count);
    return ()=>{
      window.removeEventListener("online",count);
      window.removeEventListener("pagehide",leave);
      window.removeEventListener("pageshow",count);
      document.removeEventListener("visibilitychange",count);
    };
  },[path]);
  return null;
}
