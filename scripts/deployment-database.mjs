import { pathToFileURL } from "node:url";

export async function inspectDatabase(
  env,
  { create = false, expected, initialize = false } = {},
) {
  const { Client } = await import("pg");
  const url = new URL(env.DATABASE_URL);
  const database = decodeURIComponent(url.pathname.slice(1));
  const options = { connectionTimeoutMillis: 5000 };
  const connect = async (connectionString) => {
    const client = new Client({ ...options, connectionString });
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end().catch(() => {});
      throw error;
    }
  };
  let client;
  try {
    try {
      client = await connect(url.href);
    } catch (error) {
      if (
        error.code !== "3D000" ||
        !create ||
        !database ||
        database === "postgres"
      )
        throw error;
      const maintenance = new URL(url);
      maintenance.pathname = "/postgres";
      const admin = await connect(maintenance.href);
      try {
        await admin.query(
          'CREATE DATABASE "' + database.replaceAll('"', '""') + '"',
        );
      } catch (creation) {
        if (creation.code !== "42P04") throw creation;
      } finally {
        await admin.end();
      }
      client = await connect(url.href);
    }
    const result = await client.query(
      "SELECT current_setting('server_version_num')::integer AS version, " +
        "to_regclass('public._gamehub_installation') IS NOT NULL AS managed",
    );
    if (result.rows[0].managed || expected) {
      const marker = result.rows[0].managed
        ? await client.query(
            "SELECT identity FROM public._gamehub_installation WHERE slot=1",
          )
        : null;
      const actual = marker?.rows[0]?.identity;
      if (actual !== env.GAMEHUB_DATA_ID || (expected && !actual))
        throw Error(
          "Different GameHub database identity. Reconnect the original database or restore into a separate installation.",
        );
    }
    if (initialize && env.GAMEHUB_DATA_ID && !result.rows[0].managed) {
      await client.query(
        "CREATE TABLE IF NOT EXISTS public._gamehub_installation (slot integer PRIMARY KEY, identity text NOT NULL)",
      );
      await client.query(
        "INSERT INTO public._gamehub_installation VALUES (1, $1) ON CONFLICT (slot) DO NOTHING",
        [env.GAMEHUB_DATA_ID],
      );
    }
    return Math.floor(result.rows[0].version / 10000);
  } catch (error) {
    if (error.message.startsWith("Different GameHub")) throw error;
    if (error.code === "3D000")
      throw Error(
        "The configured PostgreSQL database does not exist. Create it first or run setup with --create-database.",
      );
    if (error.code === "42501")
      throw Error(
        "The PostgreSQL role lacks permission. Give it ownership of the dedicated GameHub database.",
      );
    if (error.code === "28P01" || error.code === "28000")
      throw Error(
        "PostgreSQL rejected the credentials. Check the configured username, password, and authentication rules.",
      );
    throw Error(
      "Cannot verify the PostgreSQL database. Check that its service is running and the address, port, and permissions are correct.",
    );
  } finally {
    await client?.end();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const initializing = process.env.GAMEHUB_INITIALIZE_DATA === "1";
    await inspectDatabase(process.env, {
      expected: Boolean(process.env.GAMEHUB_DATA_ID) && !initializing,
      // A first migration needs an empty schema. The launcher checks identity
      // before migrating and explicitly initializes it afterwards.
      initialize: initializing && process.argv[2] === "--initialize",
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
