"use client";
import Link from "next/link";
import {Fragment, useState} from "react";
import {useTranslation} from "react-i18next";
import {Check, CloudArrowDown, Copy, DownloadSimple, GoogleDriveLogo, HardDrives, PuzzlePiece} from "@phosphor-icons/react";
import {useAuth} from "@/context/AuthContext";
import {SiteShell} from "./SiteShell";
import {DISCORD_INVITE_URL,realmlistCommand} from "@/lib/site-config";
import {connectionCopy} from "@/lib/connection-copy";
import {defaultLng, isSupportedLanguage} from "@/i18n/settings";
import {ConnectTutorial} from "./ConnectTutorial";
import {WarcraftSigil} from "./WarcraftSigil";

const patchDownloadUrl = process.env.NEXT_PUBLIC_PATCH_DOWNLOAD_URL?.trim() || "";
type DownloadSource = { label: string; url: string; icon: typeof GoogleDriveLogo };
const englishClient: DownloadSource[] = [
  { label: "Storage.to", url: "https://storage.to/aBsjp0NA6", icon: HardDrives },
  { label: "Google Drive", url: "https://drive.google.com/file/d/1bRomg2UUG6BSQ5ga0cN3tCmPw7z_w9h7/view?usp=sharing", icon: GoogleDriveLogo }
];
const spanishClient: DownloadSource[] = [
  { label: "Storage.to", url: "https://storage.to/t02fgrgCn", icon: HardDrives },
  { label: "Google Drive", url: "https://drive.google.com/file/d/1WU5H1W1Ig6nW4ME2oHAAvxOeZqvrFoTe/view?usp=sharing", icon: GoogleDriveLogo }
];
const patches: DownloadSource[] = [
  { label: "Storage.to", url: "https://storage.to/vhvKWq4Mr", icon: HardDrives },
  { label: "Google Drive", url: "https://drive.google.com/file/d/1n1mIvMkVitnQJRYRBSAf5HbLzS3FpLt9/view?usp=sharing", icon: GoogleDriveLogo }
];
const addons: DownloadSource[] = [
  { label: "AIO", url: "https://drive.google.com/file/d/1-w4jnu1TxzwASASyO-qEkN_JURE8NPk-/view?usp=sharing", icon: PuzzlePiece },
  { label: "Druid C Fix", url: "https://drive.google.com/file/d/1_lURvxnmrZYuwzT5L7uGLgRV4G0CzIjd/view?usp=sharing", icon: PuzzlePiece }
];

type ConnectionCopy = (typeof connectionCopy)[keyof typeof connectionCopy];

function DownloadSources({ title, sources, separator, client, hint }: {
  title: string;
  sources: DownloadSource[];
  separator: string;
  client?: "en" | "es";
  hint?: string;
}) {
  return <div className="connection-sources" data-client={client} role="group" aria-label={title}>
    {hint && <p className="connection-source-hint">{hint}</p>}
    <div className="connection-download-actions">
      {sources.map(({ label, url, icon: Icon }, index) =>
        <Fragment key={url}>
          {index > 0 && <span className="connection-join" aria-hidden="true">{separator}</span>}
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${title} · ${label}`}>
            <Icon size={21} weight="duotone" aria-hidden="true"/>
            {label}
            <DownloadSimple size={17} weight="bold" aria-hidden="true"/>
          </a>
        </Fragment>
      )}
    </div>
  </div>;
}

function ClientDownloads({ title, copy: c, spanish }: { title: string; copy: ConnectionCopy; spanish: boolean }) {
  return <fieldset className="connection-clients">
    <legend className="sr-only">{title}</legend>
    <input className="sr-only" type="radio" name="client" value="en" id="client-en" defaultChecked={!spanish}/>
    <label htmlFor="client-en">{c.clientEn}</label>
    <input className="sr-only" type="radio" name="client" value="es" id="client-es" defaultChecked={spanish}/>
    <label htmlFor="client-es">{c.clientEs}</label>
    <DownloadSources title={`${title} · ${c.clientEn} (${c.regionEn})`} client="en" hint={c.englishDownload} sources={englishClient} separator={c.or}/>
    <DownloadSources title={`${title} · ${c.clientEs} (${c.regionEs})`} client="es" hint={c.spanishDownload} sources={spanishClient} separator={c.or}/>
  </fieldset>;
}

function InstallationText({ text }: { text: string }) {
  const parts = text.split(/(Interface\/AddOns|realmlist\.wtf|WoW\.exe|AIO_Client|DruidFix|\b(?:Data|Interface|enUS|esES|deDE|ruRU|frFR)\b)/g);
  return <p>{parts.map((part, i) => i % 2 ? <code key={i}>{part}</code> : part)}</p>;
}

function InstallationTasks({ lines }: { lines: string[] }) {
  return <ul className="connection-tasks">
    {lines.map(line => <li key={line}><InstallationText text={line}/></li>)}
  </ul>;
}

function RealmCommand({ copy: c }: { copy: ConnectionCopy }) {
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  async function copyRealmlist() {
    try {
      await navigator.clipboard.writeText(realmlistCommand);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return <>
    <div className="connection-realm-command">
      <code dir="ltr">{realmlistCommand}</code>
      <button type="button" className="connect-realmlist" onClick={copyRealmlist} aria-label={c.copy} title={c.copy}>
        {state === "done" ? <Check size={21} aria-hidden="true"/> : <Copy size={21} aria-hidden="true"/>}
      </button>
    </div>
    <p role="status">{state === "done" ? c.copied : state === "error" ? c.copyError : ""}</p>
  </>;
}

export default function ConnectContent() {
  const {t, i18n} = useTranslation();
  const {accessToken} = useAuth();
  const language = isSupportedLanguage(i18n.language) ? i18n.language : defaultLng;
  const c = connectionCopy[language];
  const patchSources = [...patches];
  if (/^https:\/\//i.test(patchDownloadUrl) && !patchSources.some(source => source.url === patchDownloadUrl)) {
    patchSources.push({ label: c.otherSource, url: patchDownloadUrl, icon: CloudArrowDown });
  }

  return <SiteShell>
    <section className="lore-hero">
      <h1>{c.title}</h1>
      <p>{c.intro}</p>
      <section className="connection-realm" id="realmlist" aria-labelledby="realmlist-title">
        <h2 id="realmlist-title">{c.realmTitle}</h2>
        <RealmCommand copy={c}/>
        <p>{c.realmHelp}</p>
      </section>
      <div className="lore-actions"><a className="lore-button" href="#descargas">{c.downloads}<span aria-hidden="true">↓</span></a><Link href={accessToken ? "/cuenta" : "/registro"}>{accessToken ? t("nav.account") : c.create}<span aria-hidden="true"> →</span></Link></div>
    </section>
    <section className="lore-container">
      <div className="lore-heading connection-heading" id="descargas"><span className="lore-kicker">BLACKOUT · 3.3.5a</span><h2>{c.downloads}</h2><p>{c.downloadIntro}</p></div>
      <div className="connect-steps connection-paths connection-guided-downloads">
        {c.paths.map((path,i) => <article key={path.id} id={`instalacion-${path.id}`} aria-labelledby={`instalacion-${path.id}-title`}>
          <header>
            <div className="connection-option-heading">
              <span className="connection-option-icon" aria-hidden="true"><WarcraftSigil kind={i === 0 ? "shield" : "key"}/></span>
              <span className="lore-kicker connection-option">{c.optionLabel} {i+1}</span>
            </div>
            <h2 id={`instalacion-${path.id}-title`}>{path.title}</h2>
            <p className="connection-path-intro">{path.intro}</p>
          </header>
          <ol>{path.steps.map(step => <li key={step.title}>
            <div className="connection-step">
              <h3>{step.title}</h3>
              {step.download !== "client" && "text" in step && step.text && <InstallationText text={step.text}/>}
              {"before" in step && step.before && <InstallationTasks lines={step.before}/>}
              {step.download === "client" && <ClientDownloads key={language} title={step.title} copy={c} spanish={language === "es"}/>}
              {step.download === "patch" && <DownloadSources title={step.title} sources={patchSources} separator={c.or}/>}
              {step.download === "addons" && <DownloadSources title={step.title} sources={addons} separator="+"/>}
              {step.download === "realmlist" && <div className="connection-realm"><RealmCommand copy={c}/></div>}
              {"after" in step && step.after && <InstallationTasks lines={step.after}/>}
            </div>
          </li>)}</ol>
        </article>)}
      </div>
      <p className="connection-updates connection-download-updates">{c.updatesIntro}{" "}<a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{c.updatesLink}<span aria-hidden="true"> ↗</span></a>.</p>
      <ConnectTutorial/>
      <details className="connection-filemap" aria-labelledby="filemap-title">
        <summary><span><span className="lore-kicker">{c.fileMapTag}</span><span className="connection-filemap-title" id="filemap-title">{c.fileMapTitle}</span></span><span className="connection-expand" aria-hidden="true">+</span></summary>
        <p className="connection-filemap-intro">{c.fileMapIntro}</p>
        <div className="connection-folder-root"><span aria-hidden="true">▱</span>{c.gameFolder}</div>
        <dl>{c.fileMapItems.map(item => <div key={item.path}>
          <dt><code>{item.path}</code></dt><dd><strong>{item.title}</strong><p>{item.text}</p></dd>
        </div>)}</dl>
      </details>
      <div className="connection-final-steps">
      <section className="connect-tips"><h2>{c.tips}</h2><InstallationText text={c.tipText}/><p>{c.passwordTip}</p><Link href="/recuperar">{c.recover}<span aria-hidden="true"> →</span></Link></section>
      </div>
    </section>
  </SiteShell>;
}
