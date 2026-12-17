"use client";

import {Analytics} from "@vercel/analytics/react";
import {publicPage} from "@/lib/public-page";

// Keep hosting analytics independent from the private, first-party counters.
export function SiteAnalytics() {
  return <Analytics beforeSend={event=>{
    if (navigator.webdriver || navigator.doNotTrack === "1" ||
        (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl) return null;
    const url = publicPage(event.url);
    return url ? {...event,url} : null;
  }}/>;
}
