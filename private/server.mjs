import express from "express";
import { connect, secret } from "./database.mjs";
import { botService, transport } from "./telegram.mjs";
import { preparationQueue } from "./prepare.mjs";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual as same } from "node:util";
import { z } from "zod";
import { randomBytes, randomUUID } from "node:crypto";
import { validate } from "../model.ts";
const test = process.env.PILOT_TEST === "1";
export const port = test ? 54793 : 54792;
export const origin = "http://127.0.0.1:" + port;
const fail = (message) => {
  throw Error(message);
};
async function current(c, lock = false) {
  const { revision, content } = (
    await c.query(
      "select * from workspace where id=1 " + (lock ? "for update" : ""),
    )
  ).rows[0];
  const rows = (
    await c.query("select entry from movements order by seq")
  ).rows.map((r) => r.entry);
  return { revision, data: { ...content, rows } };
}
async function save(c, input) {
  const prev = await current(c, true);
  if (input.revision !== prev.revision)
    fail("Otra ventana guardó cambios. Recargá antes de editar.");
  const { rows, reports, drafts, saved, rejected } = input.data;
  if (![rows, reports, drafts, saved, rejected].every(Array.isArray))
    fail("Faltan datos.");
  const old = prev.data;
  if (
    reports.length < old.reports.length ||
    reports.length > old.reports.length + 1 ||
    !old.reports.every((r, i) => same(r, reports[i]))
  )
    fail("No se puede alterar un parte original.");
  const proposals = new Map(
    reports.flatMap((r, i) =>
      r.proposals.map((a, j) => {
        if (a.id !== "parte-" + i + "-" + j) fail("Identificador inválido.");
        return [a.id, a];
      }),
    ),
  );
  if (
    !drafts.every((d) => proposals.has(d.id)) ||
    drafts.length !== proposals.size ||
    new Set(drafts.map((d) => d.id)).size !== drafts.length
  )
    fail("Borradores inválidos.");
  if (
    rows.length < old.rows.length ||
    !old.rejected.every((id) => rejected.includes(id))
  )
    fail("No se pueden borrar movimientos aprobados.");
  for (const [i, r] of old.rows.entries()) {
    const next = rows[i];
    if (same(r, next)) continue;
    if (
      !(
        r.t === "Tarea" &&
        typeof next.done === "boolean" &&
        same({ ...r, done: next.done }, next)
      ) &&
      !(
        r.planned &&
        next.planned === false &&
        same({ ...r, planned: false, d: next.d }, next)
      )
    )
      fail("Movimiento protegido.");
    await c.query("update movements set entry=$1 where id=$2", [next, r.id]);
  }
  validate([], rows);
  const fresh = rows.slice(old.rows.length);
  for (const a of fresh) {
    if (a.id.startsWith("parte-")) {
      if (
        !same(
          a,
          drafts.find((r) => r.id === a.id),
        )
      )
        fail("La propuesta cambió.");
      await c.query("insert into decisions values($1,$2,'approved',$3,now())", [
        a.id,
        proposals.get(a.id),
        a,
      ]);
    }
    await c.query("insert into movements(id,entry) values($1,$2)", [a.id, a]);
  }
  for (const id of rejected.filter((k) => !old.rejected.includes(k))) {
    if (!proposals.has(id)) fail("Propuesta desconocida.");
    await c.query("insert into decisions values($1,$2,'rejected',null,now())", [
      id,
      proposals.get(id),
    ]);
  }
  if (reports.length > old.reports.length) {
    const r = reports.at(-1);
    if (r.inbox) {
      const result = await c.query(
        "update inbox set imported_at=now() where id=$1 and imported_at is null and media is not distinct from $2::uuid",
        [r.inbox, r.media || null],
      );
      if (!result.rowCount) fail("Este mensaje ya se procesó.");
    }
  }
  await c.query(
    "update workspace set revision=revision+1,content=$1 where id=1",
    [{ reports, drafts, saved, rejected }],
  );
  return { revision: prev.revision + 1 };
}
export async function start({
  receipts = !test && process.env.PILOT_RECEIPTS !== "0",
} = {}) {
  const db = await connect(),
    pool = db.pool;
  const engine =
    !test && process.env.PILOT_OPENAI === "1" && process.env.OPENAI_API_KEY
      ? "openai"
      : "local";
  let enabledAt = 0;
  if (!test && (engine === "openai" || receipts)) {
    const result = await pool.query(
      "insert into pilot_features(name) values($1) on conflict(name) do update set name=excluded.name returning enabled_at",
      [engine === "openai" ? "openai" : "receipts"],
    );
    enabledAt = result.rows[0].enabled_at.getTime();
  }
  const queue = preparationQueue(pool),
    bot = botService(pool, {
      onReceived: queue.wake,
      receipts,
      engine,
      enabledAt,
    });
  const app = express(),
    session = secret(),
    launch = secret();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
      "Referrer-Policy": "no-referrer",
    });
    if (
      req.headers.host !== "127.0.0.1:" + port ||
      (req.method === "POST" && req.headers.origin !== origin)
    )
      return res.sendStatus(403);
    next();
  });
  const pending = new Map();
  const cookie = { httpOnly: true, sameSite: "strict", path: "/api" };
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  // The displayed code only identifies a request. Approval requires the
  // Windows launch key, and redemption requires the original browser cookie.
  app.post("/api/login/:step", (req, res) => {
    const now = Date.now();
    for (const [id, request] of pending)
      if (request.expires <= now) pending.delete(id);
    const { step } = req.params;
    if (step === "request") {
      if (pending.size >= 16) return res.sendStatus(429);
      const code = randomBytes(5).toString("hex").toUpperCase();
      const proof = secret();
      pending.set(code, { proof, expires: now + 120000, approved: false });
      res.cookie("pendingPilot", proof, { ...cookie, maxAge: 120000 });
      return res.json({ code });
    }
    const code = req.get("x-request-code");
    const request = pending.get(code);
    if (!request) return res.sendStatus(410);
    if (step === "approve" && req.get("x-pilot") === launch) {
      request.approved = true;
      return res.sendStatus(204);
    }
    if (
      step !== "redeem" ||
      !(req.headers.cookie || "")
        .split("; ")
        .includes("pendingPilot=" + request.proof)
    )
      return res.sendStatus(403);
    if (!request.approved) return res.sendStatus(202);
    pending.delete(code);
    res.clearCookie("pendingPilot", cookie);
    res.cookie("pilot", session, cookie);
    res.sendStatus(204);
  });
  app.use("/api", (req, res, next) => {
    if (req.get("x-pilot") === launch) {
      res.cookie("pilot", session, cookie);
      return next();
    }
    if (!(req.headers.cookie || "").split("; ").includes("pilot=" + session))
      return res.sendStatus(401);
    next();
  });
  app.use(express.json({ limit: "5mb" }));
  app.get("/api/state", async (req, res) => {
    const c = await pool.connect();
    try {
      await c.query("begin isolation level repeatable read read only");
      const data = await current(c);
      await c.query("commit");
      res.json(data);
    } catch (e) {
      await c.query("rollback");
      throw e;
    } finally {
      c.release();
    }
  });
  app.post("/api/state", async (req, res) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      const out = await save(c, req.body);
      await c.query("commit");
      res.json(out);
    } catch (e) {
      await c.query("rollback");
      res.status(409).json({
        error: e.code
          ? "No se pudo guardar. Revisá si ya se procesó."
          : e.message.slice(0, 160),
      });
    } finally {
      c.release();
    }
  });
  app.get("/api/inbox", async (req, res) => res.json(await bot.status()));
  app.post("/api/pair", (req, res) => res.json({ url: bot.link() }));
  app.post("/api/revoke", async (req, res) => {
    await bot.revoke(req.body.chat);
    res.sendStatus(204);
  });
  app.post("/api/dismiss", async (req, res) => {
    await pool.query(
      "update inbox set imported_at=now() where id=$1 and imported_at is null",
      [req.body.id],
    );
    res.sendStatus(204);
  });
  app.post(
    "/api/media",
    express.raw({ type: ["audio/*", "image/*"], limit: "15mb" }),
    async (req, res) => {
      const mime = req.get("Content-Type").split(";")[0];
      if (
        !/^(audio\/(ogg|mp4|mpeg|wav|x-wav|webm|aac)|image\/(jpeg|png|webp))$/.test(
          mime,
        )
      )
        return res.sendStatus(415);
      const { rows } = await pool.query(
        "insert into attachments(mime,body) values($1,$2) returning id",
        [mime, req.body],
      );
      res.json(rows[0]);
    },
  );
  app.get("/api/media/:id", async (req, res) => {
    const a = (
      await pool.query("select * from attachments where id=$1", [
        z.uuid().parse(req.params.id),
      ])
    ).rows[0];
    if (!a) return res.sendStatus(404);
    res.type(a.mime).send(a.body);
  });
  let closeApp;
  app.post("/api/stop", (req, res) => {
    res.sendStatus(204);
    setTimeout(() => closeApp?.(), 300);
  });
  app.post("/api/bot", async (req, res) => {
    try {
      const name = await bot.configure(transport(req.body.token));
      res.json({ name });
    } catch {
      res.status(400).json({
        error:
          "No se pudo conectar. Verificá el token, la conexión y que el bot no tenga webhook.",
      });
    }
  });
  app.use("/api", (req, res) => res.sendStatus(404));
  app.use(
    express.static(
      fileURLToPath(
        new URL(
          test ? "../dist-private-test/" : "../dist-private/",
          import.meta.url,
        ),
      ),
    ),
  );
  app.use((err, req, res, next) =>
    res
      .status(400)
      .json({ error: "Operación no disponible. Revisá los datos." }),
  );
  if (process.env.TELEGRAM_BOT_TOKEN && !test)
    try {
      await bot.configure(transport(process.env.TELEGRAM_BOT_TOKEN));
    } catch {
      console.error("No se pudo iniciar Telegram.");
    }
  const server = await new Promise((ok, no) => {
    const s = app.listen(port, "127.0.0.1", () => ok(s));
    s.on("error", no);
  });
  await queue.start();
  return {
    bot,
    queue,
    pool,
    launch,
    onClose: (fn) => {
      closeApp = fn;
    },
    close: async () => {
      bot.stop();
      server.close();
      await queue.stop();
      await db.close();
    },
  };
}
