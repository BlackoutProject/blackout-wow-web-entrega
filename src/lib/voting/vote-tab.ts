import type { voteDirectory } from "./directory";

type Site = typeof voteDirectory[number];
type Labels = {
  saving: string; opening: string; slow: string;
  back: string; retry: string; profile: string;
};

/** Reserve the new tab during the click, before waiting for the account receipt. */
export function reserveVoteTab(site: Site, c: Labels) {
  const popup = window.open("about:blank", "_blank");
  if (!popup) return null;
  try {
    popup.opener = null;
    const doc = popup.document;
    doc.title = "Blackout · " + site.name;
    doc.documentElement.lang = document.documentElement.lang;
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    const referrer = doc.createElement("meta");
    referrer.name = "referrer";
    referrer.content = "no-referrer";
    doc.head.append(viewport, referrer);
    doc.body.style.cssText = "margin:0;min-height:100vh;display:grid;place-items:center;background:#11171c;color:#eee9df;font:16px/1.5 system-ui,sans-serif";
    const panel = doc.createElement("main");
    panel.style.cssText = "margin:18px;padding:24px;max-width:26rem;background:#1d252c;border:1px solid #49515a;border-top:3px solid #ceab74;border-radius:12px";
    doc.body.append(panel);
    const brand = doc.createElement("strong");
    brand.style.cssText = "color:#dfbf89;letter-spacing:1.6px;font-size:12px";
    brand.textContent = "BLACKOUT  /  " + site.name;
    const status = doc.createElement("h1");
    status.style.cssText = "font-size:22px;line-height:1.25";
    status.setAttribute("role", "status");
    status.textContent = c.saving;
    panel.append(brand, status);

    // Only control the initial document. The player may have closed or reused the tab.
    const reserved = () => {
      try { return !popup.closed && popup.document === doc && popup.location.href === "about:blank"; }
      catch { return false; }
    };
    const close = () => { if (reserved()) popup.close(); };
    function link(label: string, url: string) {
      const anchor = doc.createElement("a");
      anchor.textContent = label;
      anchor.href = url;
      anchor.rel = "noreferrer";
      anchor.style.cssText = "display:inline-block;margin:8px 18px 8px 0;color:#e7c892";
      panel.append(anchor);
    }
    return {
      close,
      open(message: string, credited: boolean, url: string = site.url) {
        if (!reserved()) return false;
        status.textContent = c.opening + " " + site.name + "…";
        if (message) {
          const note = doc.createElement("p");
          note.textContent = message;
          note.style.color = credited ? "#b3ead3" : "#f2d4a0";
          panel.append(note);
        }
        const back = doc.createElement("button");
        back.type = "button";
        back.textContent = c.back;
        back.style.cssText = "display:block;padding:10px 14px;margin:12px 0;border:1px solid #9a8059;border-radius:6px;background:#302b24;color:#f2d4a0;cursor:pointer;font:inherit";
        back.onclick = close;
        panel.append(back);
        // A navigation that hasn't received a document yet can hang for minutes.
        // This timer belongs to about:blank and goes away on successful navigation.
        popup.setTimeout(() => {
          if (!reserved()) return;
          popup.stop();
          status.textContent = c.slow;
          link(c.retry, url);
          if (url === site.url && site.url !== site.listing) link(c.profile, site.listing);
        }, 10000);
        popup.location.replace(url);
        return true;
      },
    };
  } catch {
    popup.close();
    return null;
  }
}
