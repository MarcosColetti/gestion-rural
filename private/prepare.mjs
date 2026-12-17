import { fork } from "node:child_process";
import { extract } from "../extract.ts";
import { transcribe, interpret } from "./openai.mjs";

function readLocal(kind, data) {
  return new Promise((ok, fail) => {
    const child = fork(new URL("./read-media.mjs", import.meta.url), [], {
      serialization: "advanced",
      windowsHide: true,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
      execArgv: [],
      timeout: 150000,
      env: {
        PILOT_TEST: process.env.PILOT_TEST,
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        TEMP: process.env.TEMP,
        TMP: process.env.TMP,
        USERPROFILE: process.env.USERPROFILE,
        LOCALAPPDATA: process.env.LOCALAPPDATA,
      },
    });
    child.once("error", fail);
    child.once("message", ({ text }) => ok(text.trim()));
    child.once("exit", () => fail(Error("No se pudo leer el archivo")));
    child.send({ kind, data });
  });
}
export async function prepare(item, cloud = { transcribe, interpret }) {
  const started = Date.now();
  const ref = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(item.sent_at));
  let audio = "",
    fallback = "";
  if (item.engine === "openai") {
    try {
      if (item.kind === "Audio") audio = await cloud.transcribe(item.data);
      const read = await cloud.interpret(item, ref, audio);
      return { ...read, source: "OpenAI", ms: Date.now() - started };
    } catch (error) {
      fallback =
        error.message === "sin_cuota"
          ? "OpenAI sin cuota disponible."
          : "OpenAI no pudo completar la lectura.";
    }
  }
  const raw =
    item.kind === "Texto"
      ? ""
      : audio || (await readLocal(item.kind, item.data));
  if (item.kind !== "Texto" && !raw) throw Error("Sin texto");
  const body = [raw, item.body].filter(Boolean).join("\n");
  const text = body.slice(0, 5000);
  const { proposals, warnings } = extract(text, ref);
  if (fallback)
    warnings.unshift(
      fallback + " Se usaron reglas locales. Verificá el original.",
    );
  if (body.length > text.length)
    warnings.push("Texto recortado a 5000 caracteres. Revisá el original.");
  return {
    source: audio ? "OpenAI y reglas locales" : "Local",
    text,
    raw: raw.slice(0, 5000),
    proposals,
    warnings,
    ref,
    ms: Date.now() - started,
  };
}

export function preparationQueue(db, run = prepare) {
  let running,
    closed = false,
    requested = false;
  async function drain() {
    while (!closed) {
      requested = false;
      const {
        rows: [item],
      } = await db.query(`with next as (
        select id from inbox where preparation='pending' and kind <> 'Aviso' and imported_at is null
        order by sent_at,id limit 1 for update skip locked
      ), claimed as (
        update inbox set preparation='processing' from next where inbox.id=next.id returning inbox.*
      ) select c.id,c.body,c.kind,c.sent_at,c.engine,a.mime,a.body as data from claimed c left join attachments a on c.media=a.id`);
      if (!item) {
        if (requested) continue;
        return;
      }
      let analysis = null,
        state = "failed";
      try {
        analysis = await run(item);
        state =
          analysis.proposals.length && !analysis.warnings.length
            ? "ready"
            : "attention";
      } catch {
        /* The original is available for manual review. */
      }
      await db.query(
        "update inbox set preparation=$2,analysis=$3 where id=$1 and imported_at is null",
        [item.id, state, analysis],
      );
    }
  }
  function wake() {
    if (closed) return;
    requested = true;
    if (!running)
      running = drain()
        .catch(() => console.error("Falló la preparación de la bandeja."))
        .finally(() => {
          running = undefined;
          if (requested && !closed) wake();
        });
    return running;
  }
  return {
    wake,
    async start() {
      await db.query(
        "update inbox set preparation='pending',engine='local' where imported_at is null and preparation='processing'",
      );
      void wake();
    },
    async stop() {
      closed = true;
      await running;
    },
  };
}
