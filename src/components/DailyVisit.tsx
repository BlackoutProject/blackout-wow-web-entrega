"use client";

import {useEffect} from "react";
import {usePathname} from "next/navigation";

const key = "blackout.visit.day";

// Only a date lives in the browser. The server receives an empty request
// without referrer, session cookies, account tokens or visitor IDs.
async function countOnce() {
  const today = new Date().toISOString().slice(0,10);
  if (localStorage.getItem(key) === today || document.visibilityState !== "visible") return;
  const previous = localStorage.getItem(key);
  localStorage.setItem(key,today);
  const status = await fetch("/api/visits",{
    method:"POST", headers:{"X-Daily-Visit":"1"}, credentials:"omit", mode:"same-origin",
    referrerPolicy:"no-referrer",redirect:"error",keepalive:true,cache:"no-store",
  }).catch(()=>null);
  if (!status?.ok && localStorage.getItem(key) === today) {
    if (previous) localStorage.setItem(key,previous);
    else localStorage.removeItem(key);
  }
}

export function DailyVisit() {
  const path = usePathname();
  useEffect(()=>{
    if (navigator.doNotTrack === "1" || navigator.webdriver ||
        (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl ||
        !["blackout-wow.com","www.blackout-wow.com"].includes(location.hostname)) return;
    const count = async () => {
      try {
        if (navigator.locks) await navigator.locks.request(key, countOnce);
        else await countOnce();
      } catch { /* Storage restrictions and network failures never block a page. */ }
    };
    const timer = setTimeout(count,800);
    document.addEventListener("visibilitychange",count);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",count)};
  },[path]);
  return null;
}
