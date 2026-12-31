"use client";

import { CharacterShortcut } from "@/components/donor/CharacterShortcut";
import { accountSignal } from "@/lib/session-renewal";
import { gameAccountProblem, gameIdentity, type AccountProblem } from "@/lib/account-access";
import { AccountAccessNotice } from "@/components/AccountAccessNotice";
import { SessionPending } from "@/components/SessionPending";
import { AccountStatusPanel } from "@/components/AccountStatusPanel";
import { CalendarBlank, ClockCounterClockwise, EnvelopeSimple, GameController, IdentificationCard, LinkSimple, LockKey, UsersThree } from "@phosphor-icons/react";
import profile from "./profile.module.css";
import { accountCopy } from "@/lib/account-status-copy";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SiteShell } from "@/components/SiteShell";
import { LogoutButton } from "@/components/LogoutButton";
import { useAuth } from "@/context/AuthContext";
import { apiJson, ApiError } from "@/lib/api";
import { VoteCoinsPanel } from "@/components/VoteCoinsPanel";

type GameAccountSummary = {
  username: string;
  email: string;
  accountId: number;
  portalRole: string;
  online: boolean;
  joinDate: string | null;
  lastLogin: string | null;
  characterCount: number;
};

// Keep calendar dates and SQL timestamps in their original day when no zone was supplied.
function profileDate(value: string | null, language: string, withTime = false) {
  if (!value || typeof value !== "string" || value.startsWith("0000-")) return "—";
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(value);
  if (!match) return value;
  const stamp = new Date(match[1] + "T" + (match[2] || "00:00") + (match[3] || "Z"));
  if (!Number.isFinite(stamp.getTime())) return "—";
  const showTime = withTime && Boolean(match[2]);
  return stamp.toLocaleString(language, {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    ...(showTime ? {hour:"2-digit", minute:"2-digit", hourCycle:"h23" as const} : {}),
  }) + (showTime && match[3] ? " UTC" : "");
}

type AccountModalId = "info" | "security";

function AccountModal({
  open, titleId, title, closeLabel, onClose, children,
}: {
  open: boolean;
  titleId: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = panel.current;
    if (!dialog || !open) return;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={panel}
      className={profile.dialog}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div>
        <header>
          <h2 id={titleId}>{title}</h2>
          <button type="button" onClick={onClose}>{closeLabel}</button>
        </header>
        <div className={profile.dialogBody}>{children}</div>
      </div>
    </dialog>
  );
}

export default function AccountPage() {
  const { t, i18n } = useTranslation();
  const copy = accountCopy(i18n.language);
  const { accessToken, isAuthReady, refreshSession } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<GameAccountSummary | null>(null);
  const [dataToken, setDataToken] = useState<string | null>(null);
  const [roster, setRoster] = useState<{ token: string; count: number } | null>(null);
  const characterCount = roster && roster.token === accessToken ? roster.count : null;
  const loadedToken = useRef<string | null>(null);
  const [error, setError] = useState<AccountProblem | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [profileStale, setProfileStale] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [openModal, setOpenModal] = useState<AccountModalId | null>(null);
  const modalTitleId = useId();

  useEffect(() => {
    if (!isAuthReady) return;
    let active = true;
    const request = new AbortController();
    setError(null);
    if (!accessToken) {
      setData(null);
      setDataToken(null);
      loadedToken.current = null;
      router.replace(`/login?next=${encodeURIComponent("/cuenta" + window.location.hash)}`);
      return;
    }
    setRefreshing(true);
    (async () => {
      try {
        const r = await apiJson<GameAccountSummary>("/api/v1/me/game-account", {
          token: accessToken, cache: "no-store", signal: accountSignal(10000, request.signal),
        });
        if (!active) return;
        if (!gameIdentity(r)) { setError("unlinked"); return; }
        setProfileStale(false);
        setData(r);
        setDataToken(accessToken);
        loadedToken.current = accessToken;
      } catch (e) {
        if (active && e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          const result = await refreshSession(accessToken);
          if ((result === "unavailable" || result === "changed") && active) setError("session");
          return;
        }
        if (!active) return;
        const problem = e instanceof ApiError ? gameAccountProblem(e.status) : "unavailable";
        if (problem === "unavailable" && loadedToken.current === accessToken) setProfileStale(true);
        else setError(problem);
      } finally {
        if (active) setRefreshing(false);
      }
    })();
    return () => { active = false; request.abort(); };
  }, [isAuthReady, accessToken, refreshSession, router, attempt]);

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordError(null);
    if (!accessToken) {
      setPasswordError(t("account.errSession"));
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError(t("account.errPwdShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("account.errPwdMatch"));
      return;
    }

    setSavingPassword(true);
    try {
      const result = await apiJson<{ message?: string }>(
        "/api/v1/auth/change-password",
        {
          method: "POST",
          token: accessToken,
          body: JSON.stringify({ currentPassword, newPassword }),
        },
      );
      setPasswordMsg(result.message ?? t("account.pwdUpdated"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setPasswordError(
        e instanceof Error ? e.message : t("account.errPwdSave"),
      );
    } finally {
      setSavingPassword(false);
    }
  }

  const renderAccountInfo = (statusRows: {label: string; value: string}[]) => data && (
    <AccountModal
      open={openModal === "info"}
      titleId={`${modalTitleId}-info`}
      title={t("account.navAccountInfo")}
      closeLabel={t("account.closeModal")}
      onClose={() => setOpenModal(null)}
    >
      <dl className={profile.details}>
        {[
          { label: t("account.statUser"), value: data.username },
          { label: t("account.statAccountId"), value: "#" + data.accountId },
          { label: t("account.infoEmail"), value: data.email },
          ...statusRows,
          { label: copy.web, value: data.portalRole === "PLAYER" ? copy.player : data.portalRole === "ADMIN" ? copy.admin : data.portalRole || t("common.dash") },
          { label: copy.connection, value: typeof data.online === "boolean" ? t(data.online ? "account.online" : "account.offline") : t("common.dash") },
          { label: t("account.statChars"), value: characterCount ?? t("common.dash") },
          {
            label: t("account.infoCreated"),
            value: profileDate(data.joinDate, i18n.language),
          },
          {
            label: t("account.infoLastAccess"),
            value: profileDate(data.lastLogin, i18n.language, true),
          },
        ].map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </AccountModal>
  );

  return (
    <SiteShell>
      <div className={`account-content mx-auto max-w-6xl px-4 py-10 md:py-12 ${profile.layout}`}>
        <div className="account-introduction relative isolate">
          <h1 className="font-display">{t("account.title")}</h1>
          {accessToken && <LogoutButton />}
        </div>

        {isAuthReady && accessToken && !error && data && dataToken === accessToken && (
          <div className={`account-navigation ${profile.navigation}`}>
            <nav aria-label={t("account.panelNavHint")}>
              <button type="button" aria-haspopup="dialog" aria-expanded={openModal === "info"} onClick={() => setOpenModal("info")}>
                <IdentificationCard aria-hidden weight="duotone"/>{t("account.navAccountInfo")}
              </button>
              <button type="button" aria-haspopup="dialog" aria-expanded={openModal === "security"} onClick={() => setOpenModal("security")}>
                <LockKey aria-hidden weight="duotone"/>{t("account.navSecurity")}
              </button>
              <Link href="/recuperar">
                <EnvelopeSimple aria-hidden weight="duotone"/>{t("account.recoverAccess")}
              </Link>
            </nav>
          </div>
        )}

        {(!isAuthReady || !accessToken || (!error && dataToken !== accessToken)) &&
          <SessionPending path="/cuenta" redirecting={isAuthReady && !accessToken}/>}
        {accessToken && error && <AccountAccessNotice problem={error} onRetry={() => setAttempt(value => value + 1)} />}
        {isAuthReady && accessToken && !error && (
          <VoteCoinsPanel key={accessToken} accessToken={accessToken} username={dataToken === accessToken ? data?.username : undefined}>
            <CharacterShortcut accessToken={accessToken} onCount={setRoster} />
          </VoteCoinsPanel>
        )}
        {isAuthReady && accessToken && !error && data && dataToken === accessToken && (
          <>
            <div className={profile.status}>
              <AccountStatusPanel key={accessToken + ":" + data.accountId} token={accessToken}
                language={i18n.language} renderInfo={renderAccountInfo} refreshing={refreshing}
                onRefresh={() => setAttempt(value => value + 1)}>
                <div className={profile.identity}>
                  <span className={profile.emblem} aria-hidden="true">{Array.from(data.username.trim())[0]?.toUpperCase()}</span>
                  <div className={profile.name}>
                    <strong><bdi>{data.username}</bdi></strong>
                    <span>{t("account.statAccountId")} #{data.accountId}</span>
                  </div>
                  <span className={profile.linked}><LinkSimple aria-hidden="true" size={17} weight="bold"/>{copy.linked}</span>
                </div>
                <ul className={profile.stats}>
                  <li><span><GameController/>{copy.connection}</span>
                    <strong data-online={data.online}>{typeof data.online === "boolean" ?
                      data.online ? t("account.online") : t("account.offline") : t("common.dash")}</strong></li>
                  <li><span><UsersThree/>{t("account.statChars")}</span><strong>{characterCount ?? t("common.dash")}</strong></li>
                  <li><span><CalendarBlank/>{t("account.infoCreated")}</span><strong>{profileDate(data.joinDate,i18n.language)}</strong></li>
                  <li><span><ClockCounterClockwise/>{t("account.infoLastAccess")}</span><strong>{profileDate(data.lastLogin,i18n.language,true)}</strong></li>
                </ul>
                {profileStale && <p className={profile.warning} role="status">{copy.profileStale}</p>}
              </AccountStatusPanel>
            </div>

            <AccountModal
              open={openModal === "security"}
              titleId={`${modalTitleId}-security`}
              title={t("account.changePassword")}
              closeLabel={t("account.closeModal")}
              onClose={() => setOpenModal(null)}
            >
              <form onSubmit={onChangePassword} className={profile.password}>
                <div>
                  <label htmlFor="current-password">
                    {t("account.pwdCurrent")}
                  </label>
                  <input id="current-password" type="password" autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="new-password">
                    {t("account.pwdNew")}
                  </label>
                  <input id="new-password" type="password" autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="confirm-new-password">
                    {t("account.pwdConfirm")}
                  </label>
                  <input id="confirm-new-password" type="password" autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>
                {passwordMsg && (
                  <p role="status">{passwordMsg}</p>
                )}
                {passwordError && (
                  <p role="alert">{passwordError}</p>
                )}
                <button
                  type="submit"
                  disabled={savingPassword}
                >
                  {savingPassword ? t("account.saving") : t("account.changePassword")}
                </button>
              </form>
            </AccountModal>

          </>
        )}
        {error && !data && (
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/recuperar"
              className="rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/5"
            >
              {t("account.recoverAccess")}
            </Link>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
