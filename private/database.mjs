import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { fileURLToPath } from "node:url";
export const dir = path.join(
  process.env.LOCALAPPDATA,
  "GestionRural",
  process.env.PILOT_TEST === "1" ? "pruebas" : "piloto",
);
const data = path.join(dir, "pgdata");
const bin = fileURLToPath(
  new URL(
    "../node_modules/@embedded-postgres/windows-x64/native/bin/",
    import.meta.url,
  ),
);
const port = process.env.PILOT_TEST === "1" ? 55439 : 55438;
export const secret = () => randomBytes(32).toString("base64url");
function run(exe, args) {
  return execFileSync(path.join(bin, exe + ".exe"), args, {
    encoding: "utf8",
    windowsHide: true,
    stdio: exe === "pg_ctl" ? "ignore" : ["ignore", "pipe", "pipe"],
  });
}
export async function connect() {
  fs.mkdirSync(dir, { recursive: true });
  const pass = path.join(dir, "db.pass");
  if (!fs.existsSync(pass)) fs.writeFileSync(pass, secret(), { flag: "wx" });
  const config = {
    host: "127.0.0.1",
    port,
    user: "rural",
    database: "postgres",
    password: fs.readFileSync(pass, "utf8").trim(),
    connectionTimeoutMillis: 4000,
    max: 4,
    idleTimeoutMillis: 5000,
  };
  if (!fs.existsSync(path.join(data, "PG_VERSION"))) {
    run("initdb", [
      "-D",
      data,
      "-U",
      "rural",
      "--auth=scram-sha-256",
      "--pwfile=" + pass,
      "-E",
      "UTF8",
      "--locale=C",
    ]);
    fs.appendFileSync(
      path.join(data, "postgresql.conf"),
      "\nlisten_addresses = '127.0.0.1'\nport = " +
        port +
        "\nshared_buffers = '16MB'\nmax_connections = 16\n",
    );
  }
  let active = false;
  try {
    run("pg_ctl", ["-D", data, "status"]);
    active = true;
  } catch {}
  if (!active)
    run("pg_ctl", [
      "-D",
      data,
      "-l",
      path.join(dir, "postgres.log"),
      "-w",
      "start",
    ]);
  const pool = new pg.Pool(config);
  pool.on("error", () =>
    console.error("Se perdió la conexión a la base local."),
  );
  await pool.query(
    fs.readFileSync(new URL("schema.sql", import.meta.url), "utf8"),
  );
  return {
    pool,
    close: async () => {
      await pool.end();
      if (!active) run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
    },
  };
}
