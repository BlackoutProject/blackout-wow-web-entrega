export const ARMORY_REFRESH_MS = 60_000;
type PollResult<T> = { ok: true; data: T } | { ok: false; code: string };
type Events = Pick<EventTarget, "addEventListener" | "removeEventListener">;
type Environment = { visibility: Events & { readonly visibilityState: string }; network: Events };

/** One request at a time; stop when hidden/unmounted and retry transient failures gently. */
export function startArmoryPolling<T>(
  request: (signal: AbortSignal) => Promise<T>,
  receive: (result: PollResult<T>) => void,
  environment: Environment = { visibility: document, network: window },
  terminalCodes: readonly string[] = ["not_found", "invalid_request"],
) {
  let stopped = false, inFlight = false, terminal = false, failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let requestTimeout: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  const clearTimer = () => { clearTimeout(timer); timer = undefined; };
  const visible = () => environment.visibility.visibilityState !== "hidden";
  const refresh = async () => {
    if (stopped || terminal || inFlight || !visible()) return;
    clearTimer();
    inFlight = true;
    controller = new AbortController();
    requestTimeout = setTimeout(() => controller?.abort(), 20_000);
    try {
      const data = await request(controller.signal);
      if (!stopped) { failures = 0; receive({ ok: true, data }); }
    } catch (error) {
      if (!stopped) {
        const code = error instanceof Error && terminalCodes.includes(error.message) ? error.message : "unavailable";
        terminal = code !== "unavailable";
        failures++;
        receive({ ok: false, code });
      }
    } finally {
      clearTimeout(requestTimeout);
      inFlight = false;
      controller = undefined;
      if (!stopped && !terminal && visible()) timer = setTimeout(() => void refresh(), Math.min(ARMORY_REFRESH_MS * 2 ** Math.min(failures, 3), 300_000));
    }
  };
  const visibility = () => { if (visible()) void refresh(); else clearTimer(); };
  const online = () => { failures = 0; void refresh(); };
  environment.visibility.addEventListener("visibilitychange", visibility);
  environment.network.addEventListener("online", online);
  void refresh();
  return () => {
    stopped = true;
    clearTimer();
    clearTimeout(requestTimeout);
    controller?.abort();
    environment.visibility.removeEventListener("visibilitychange", visibility);
    environment.network.removeEventListener("online", online);
  };
}
