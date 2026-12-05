import { isIPv4 } from "node:net";
import { timingSafeEqual } from "node:crypto";
import { Client } from "pg";

const localHosts = new Set(["localhost", "127.0.0.1"]);

export function privateIPv4(address: string) {
  if (!isIPv4(address)) return false;
  const [first, second] = address.split(".").map(Number);
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

export function deploymentConfig(env: NodeJS.ProcessEnv) {
  const port = Number(env.PORT ?? 4000);
  const host = env.HOST && env.HOST !== "localhost" ? env.HOST : "127.0.0.1";
  const lan = env.GAMEHUB_LAN === "1";
  const container = env.GAMEHUB_CONTAINER === "1";
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("PORT must be an integer from 1 to 65535.");
  if (
    !localHosts.has(host) &&
    !(lan && privateIPv4(host)) &&
    !((lan || container) && host === "0.0.0.0")
  )
    throw Error(
      "Use a loopback HOST, or explicitly enable GAMEHUB_LAN for LAN binding.",
    );

  const publicOrigin = env.GAMEHUB_PUBLIC_ORIGIN
    ? new URL(env.GAMEHUB_PUBLIC_ORIGIN)
    : undefined;
  if (
    publicOrigin &&
    (!lan ||
      publicOrigin.protocol !== "https:" ||
      publicOrigin.href !== publicOrigin.origin + "/")
  )
    throw Error(
      "GAMEHUB_PUBLIC_ORIGIN requires LAN mode and an HTTPS origin without a path.",
    );

  const development = new Set(
    [env.WEB_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"]
      .filter((value): value is string => !!value)
      .filter((value) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(value)),
  );

  function hostAllowed(authority: string) {
    const match = /^([a-zA-Z0-9.-]+)(?::\d{1,5})?$/.exec(authority);
    if (!match) return false;
    const name = match[1].toLowerCase();
    return (
      localHosts.has(name) ||
      (lan && privateIPv4(name)) ||
      publicOrigin?.host === authority.toLowerCase()
    );
  }
  function originAllowed(origin: string, authority?: string) {
    try {
      const url = new URL(origin);
      if (origin !== url.origin || !hostAllowed(url.host)) return false;
      const matchesAuthority =
        !authority || url.host === authority.toLowerCase();
      if (url.host === publicOrigin?.host)
        return matchesAuthority && origin === publicOrigin.origin;
      if (url.protocol !== "http:") return false;
      if (matchesAuthority) return true;
      return development.has(origin) && localHosts.has(authority.split(":")[0]);
    } catch {
      return false;
    }
  }
  return { port, host, hostAllowed, originAllowed };
}

export function shutdownAuthorized(
  expected: string | undefined,
  supplied: string | undefined,
  address: string | undefined,
  localAddress?: string,
) {
  const local =
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address ?? "") ||
    (address === localAddress && privateIPv4(address ?? ""));
  if (!expected || !supplied || !local) return false;
  const secret = Buffer.from(expected);
  const candidate = Buffer.from(supplied);
  return (
    secret.length === candidate.length && timingSafeEqual(secret, candidate)
  );
}

/** Hold a session lock for the lifetime of the server. Backups exclude the local identity table. */
export async function claimDatabase(onConnectionLost: () => void) {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    const lock = await client.query(
      "SELECT pg_try_advisory_lock(177653817, 1) AS acquired",
    );
    if (!lock.rows[0].acquired)
      throw Error("Another GameHub server is already using this database.");
    const expected = process.env.GAMEHUB_DATA_ID;
    if (expected) {
      if (process.env.GAMEHUB_INITIALIZE_DATA === "1") {
        await client.query(
          "CREATE TABLE IF NOT EXISTS public._gamehub_installation (slot integer PRIMARY KEY, identity text NOT NULL)",
        );
        await client.query(
          "INSERT INTO public._gamehub_installation VALUES (1, $1) ON CONFLICT (slot) DO NOTHING",
          [expected],
        );
      }
      const identity = await client
        .query(
          "SELECT identity FROM public._gamehub_installation WHERE slot = 1",
        )
        .catch(() => null);
      if (identity?.rows[0]?.identity !== expected)
        throw Error(
          "The database does not match this installation. Restore or reconnect the original database.",
        );
    }
    client.on("error", onConnectionLost);
    return client;
  } catch (error) {
    await client.end().catch(() => {});
    throw error;
  }
}
