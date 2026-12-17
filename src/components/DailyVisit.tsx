"use client";

import {useEffect,useRef} from "react";
import {usePathname} from "next/navigation";

const key = "blackout.visit.day";
let pending: Promise<unknown> | undefined;

// Keep the owner's first read behind this navigation's write, but never
// hold up the account page if the anonymous counter is slow.
export async function waitForVisit() {
  if (!pending) return;
  await Promise.race([pending,new Promise(resolve=>setTimeout(resolve,2200))]);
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
  const status = await fetch("/api/visits",{
    method:"POST", headers:{"X-Page-View":"1","X-Daily-Visit":first?"1":"0"},
    credentials:"omit", mode:"same-origin", referrerPolicy:"no-referrer",
    redirect:"error",keepalive:true,cache:"no-store",signal:AbortSignal.timeout(15000)
  }).catch(()=>null);
  if (!status?.ok && first && localStorage.getItem(key) === today) localStorage.removeItem(key);
}

export function DailyVisit() {
  const path = usePathname();
  const counted = useRef<string|null>(null);
  useEffect(()=>{
    if (navigator.doNotTrack === "1" || navigator.webdriver ||
        (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl ||
        !["blackout-wow.com","www.blackout-wow.com"].includes(location.hostname)) return;
    function count() {
      if (document.visibilityState !== "visible" || counted.current === path) return;
      counted.current = path;
      // No page URL, account, cookie or browser ID leaves the browser.
      const write = navigator.locks ? navigator.locks.request(key,recordView) : recordView();
      const task = write.catch(()=>{}).finally(()=>{if(pending===task) pending=undefined});
      pending = task;
    }
    count();
    document.addEventListener("visibilitychange",count);
    return ()=>document.removeEventListener("visibilitychange",count);
  },[path]);
  return null;
}
