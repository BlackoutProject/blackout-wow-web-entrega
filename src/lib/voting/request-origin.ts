export function isSameRequestOrigin(request: Request, allowLocalAliases = false) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const target = new URL(request.url);
  if (origin === target.origin) return true;
  // Next's development server can normalize 127.0.0.1 to localhost internally.
  // Keep the exception limited to loopback hosts on the same port and protocol.
  if (!allowLocalAliases) return false;
  try {
    const source = new URL(origin);
    const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
    return source.origin === origin && source.protocol === target.protocol && source.port === target.port &&
      loopback.has(source.hostname) && loopback.has(target.hostname);
  } catch { return false; }
}
