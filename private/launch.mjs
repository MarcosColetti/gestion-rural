import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { setTimeout as wait } from "node:timers/promises";
import { dir } from "./database.mjs";
import { origin, start } from "./server.mjs";
const access = path.join(dir, "Acceso.html");
const open = () =>
  spawn("explorer.exe", [access], {
    windowsHide: true,
    stdio: "ignore",
  }).unref();
if (process.env.PILOT_TEST === "1")
  throw Error("No iniciar el piloto sobre la base de pruebas.");
const privateEnv = new URL("./.env.local", import.meta.url);
if (fs.existsSync(privateEnv)) {
  process.loadEnvFile(privateEnv);
  process.env.PILOT_OPENAI ??= "1";
}
function launchKey() {
  if (!fs.existsSync(access)) return;
  return fs.readFileSync(access, "utf8").match(/#acceso=([a-zA-Z0-9_-]+)/)?.[1];
}
async function existing() {
  const key = launchKey();
  if (!key) return false;
  try {
    return (
      await fetch(origin + "/api/state", {
        headers: { "x-pilot": key },
        redirect: "error",
        signal: AbortSignal.timeout(2500),
      })
    ).ok;
  } catch {
    return false;
  }
}
if (process.argv[2] === "--restart") {
  if (!(await existing())) throw Error("No hay una sesión activa del piloto.");
  const headers = { origin, "x-pilot": launchKey() };
  const inbox = await fetch(origin + "/api/inbox", {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!inbox.ok) throw Error("No se pudo verificar la bandeja.");
  const botName = (await inbox.json()).name;
  if (botName && !process.argv.includes("--reconnect=" + botName))
    throw Error(
      "Hay un bot activo o no se pudo comprobar su estado. Cerrá el piloto desde el panel.",
    );
  const stop = await fetch(origin + "/api/stop", {
    method: "POST",
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (stop.status !== 204) throw Error("No se pudo cerrar el piloto.");
  for (let i = 0; i < 60; i++) {
    await wait(250);
    if (
      !fs.existsSync(path.join(dir, "pgdata", "postmaster.pid")) &&
      !(await existing())
    )
      break;
    if (i === 59)
      throw Error(
        "Aún no finalizó el cierre. Volvé a abrir el piloto una vez cerrado.",
      );
  }
}
if (process.argv[2] === "--approve") {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const code = (
    process.argv[3] || (await prompt.question("Codigo del navegador: "))
  )
    .trim()
    .toUpperCase();
  prompt.close();
  const key = launchKey();
  if (!key || !/^[0-9A-F]{10}$/.test(code))
    throw Error("Revisá el código que muestra tu navegador.");
  const r = await fetch(origin + "/api/login/approve", {
    method: "POST",
    redirect: "error",
    headers: { origin, "x-request-code": code, "x-pilot": key },
    signal: AbortSignal.timeout(5000),
  });
  if (r.status !== 204) throw Error("Solicitud ausente o vencida.");
  console.log("Acceso autorizado para el navegador solicitante.");
} else if (await existing()) {
  if (!process.argv.includes("--quiet")) open();
  console.log("El piloto ya está activo.");
} else {
  const app = await start();
  fs.writeFileSync(
    access,
    '<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=' +
      origin +
      "/#acceso=" +
      app.launch +
      '"><title>Acceso al piloto local</title>',
  );
  console.log(
    "Piloto privado listo. Para cerrar la aplicación y PostgreSQL presioná Ctrl+C.",
  );
  if (!process.argv.includes("--quiet")) open();
  let closing = false;
  async function stop() {
    if (closing) return;
    closing = true;
    try {
      await app.close();
    } finally {
      process.exit(0);
    }
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  app.onClose?.(stop);
}
