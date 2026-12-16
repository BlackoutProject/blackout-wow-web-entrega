export type SessionTokens = { accessToken: string | null; refreshToken: string | null };
export type Recovery = "renewed" | "changed" | "expired" | "unavailable";

// Some embedded browsers support fetch but cannot combine AbortSignals yet.
export function accountSignal(ms: number, parent?: AbortSignal): AbortSignal {
  if (typeof AbortSignal.timeout === "function" && (!parent || typeof AbortSignal.any === "function")) {
    const deadline = AbortSignal.timeout(ms);
    return parent ? AbortSignal.any([parent, deadline]) : deadline;
  }
  if (parent?.aborted) return parent;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(() => {
    parent?.removeEventListener("abort", cancel);
    controller.abort(new DOMException("Timeout", "TimeoutError"));
  }, ms);
  parent?.addEventListener("abort", cancel, { once: true });
  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return controller.signal;
}

// Use exp only to schedule renewal. The account service always verifies access.
export function renewalDelay(token: string, now: number): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (!Number.isSafeInteger(payload.exp) || payload.exp <= 0) return null;
    return Math.max(0, payload.exp * 1000 - now - 30_000);
  } catch { return null; }
}

export function sessionRecovery(
  current: () => SessionTokens,
  exchange: (refresh: string) => Promise<SessionTokens>,
  save: (tokens: SessionTokens) => void,
  now = () => Date.now()
) {
  let pending: { token: string; rejected: boolean; task: Promise<Recovery> } | undefined;
  let last: { token: string; at: number } | undefined;
  return function recover(token: string, rejected = true): Promise<Recovery> {
    if (pending?.token === token) {
      // An actual 401 can arrive while a scheduled renewal is in flight.
      pending.rejected ||= rejected;
      return pending.task;
    }
    const start = current();
    if (!token || start.accessToken !== token) return Promise.resolve("changed");
    const stillCurrent = () => {
      const session = current();
      return session.accessToken === token && start.refreshToken === session.refreshToken;
    };
    const expire = (): Recovery => {
      if (!stillCurrent()) return "changed";
      save({ accessToken: null, refreshToken: null });
      return "expired";
    };
    const wasRejected = () => rejected || (pending?.token === token && pending.rejected);
    const run = async (): Promise<Recovery> => {
      if (!stillCurrent()) return "changed";
      // A replacement token that the server immediately refuses must not loop.
      if (!start.refreshToken || (last?.token === token && now() - last.at < 15_000))
        return wasRejected() ? expire() : "unavailable";
      try {
        const next = await exchange(start.refreshToken);
        if (!stillCurrent()) return "changed";
        if (!next?.accessToken || typeof next.accessToken !== "string" || next.accessToken === token ||
            (next.refreshToken != null && typeof next.refreshToken !== "string")) return "unavailable";
        last = { token: next.accessToken, at: now() };
        save({ accessToken: next.accessToken, refreshToken: next.refreshToken || start.refreshToken });
        return "renewed";
      } catch (reason) {
        if (!stillCurrent()) return "changed";
        const status = (reason as { status?: number } | null)?.status;
        if (wasRejected() && (status === 400 || status === 401 || status === 403)) return expire();
        return "unavailable";
      }
    };
    const locked = async (): Promise<Recovery> => {
      if (typeof window !== "undefined" && window.navigator.locks) {
        // A suspended tab can retain the lock indefinitely. Bound the queue
        // without ever refreshing concurrently or revoking a valid session.
        return await window.navigator.locks.request("blackout-session-renewal", { signal: accountSignal(4000) }, run);
      }
      return run();
    };
    const task = locked().catch((): Recovery => "unavailable").finally(() => {
      if (pending?.task === task) pending = undefined;
    });
    pending = { token, rejected, task };
    return task;
  };
}
