import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
process.env.PILOT_TEST = "1";
const { start, origin } = await import("./server.mjs");
const app = await start({ receipts: true });
const { bot, pool, queue } = app;
const browser = await chromium.launch({ channel: "msedge" });
try {
  const check = await pool.query("show port");
  assert.equal(check.rows[0].port, "55439");
  await pool.query(
    "truncate decisions,movements,inbox,attachments,senders;update workspace set revision=0,content=default",
  );
  let photo;
  const receipts = [];
  const client = {
    call: async (method, params) => {
      if (method === "sendMessage") {
        receipts.push(params);
        return {};
      }
      return method === "getMe"
        ? { id: 123456, is_bot: true, username: "test_only" }
        : { url: "" };
    },
    file: async (item) =>
      item.file_id === "photo" ? photo : fs.readFileSync("public/parte.wav"),
  };
  await bot.configure(client, false);
  const message = (id, text, chat = 87, extra = {}) =>
    bot.receive({
      update_id: id,
      message: {
        date: Math.floor(Date.now() / 1000),
        message_id: id,
        chat: { id: chat, type: "private" },
        from: { id: chat },
        text,
        ...extra,
      },
    });
  const key = bot.link().split("=")[1];
  await message(1, "/start " + key);
  await message(2, "/start " + key, 95);
  await message(3, "Llovieron 900 mm", 95);
  await message(4, "Nacieron dos terneros. Llovieron 12 mm.");
  await message(4, "Nacieron dos terneros. Llovieron 12 mm.");
  assert.equal((await bot.status()).messages.length, 1);
  await queue.wake();
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].chat_id, "87");
  assert.equal((await bot.status()).messages[0].analysis.proposals.length, 2);
  assert.equal((await pool.query("select * from movements")).rowCount, 0);
  assert.equal((await fetch(origin + "/api/state")).status, 401);
  const login = (step, headers = {}) =>
    fetch(origin + "/api/login/" + step, {
      method: "POST",
      headers: { origin, ...headers },
    });
  const challenge = await login("request");
  const { code } = await challenge.json();
  const request = { "x-request-code": code };
  const requester = {
    ...request,
    cookie: challenge.headers.get("set-cookie").split(";")[0],
  };
  assert.equal((await login("approve", request)).status, 403);
  assert.equal((await login("redeem", requester)).status, 202);
  assert.equal(
    (await login("approve", { ...request, "x-pilot": app.launch })).status,
    204,
  );
  assert.equal((await login("redeem", request)).status, 403);
  const approved = await login("redeem", requester);
  assert.equal(approved.status, 204);
  const cookie = approved.headers
    .getSetCookie()
    .find((s) => s.startsWith("pilot="))
    .split(";")[0];
  assert.equal(
    (await fetch(origin + "/api/state", { headers: { cookie } })).status,
    200,
  );
  assert.equal((await login("redeem", requester)).status, 410);
  console.log("Acceso local validado, sin reutilización.");
  const open = async () => {
    const p = await browser.newPage({ viewport: { width: 1370, height: 940 } });
    p.setDefaultTimeout(7500);
    p.on("pageerror", console.error);
    p.on("dialog", async (d) => {
      console.error(d.message());
      await d.dismiss();
    });
    await p.goto(origin + "/#acceso=" + app.launch);
    await p.waitForSelector(".metric");
    return p;
  };
  const p = await open();
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  console.log("Initial", await p.locator(".metric strong").allTextContents());
  await click("Revisar parte");
  await click("Revisar propuestas (2)");
  await click("Aprobar 2 registros");
  await p.locator("text=Ver métricas").waitFor();
  const second = await open();
  console.log(
    "PostgreSQL",
    await second.locator(".metric strong").allTextContents(),
  );
  assert.match(
    await second.locator(".metric").first().innerText(),
    /2 cabezas/,
  );
  assert.equal((await bot.status()).messages.length, 0);
  const snapshot = await second.evaluate(
    async () => await (await fetch("/api/state")).json(),
  );
  const race = await second.evaluate(
    async (s) =>
      Promise.all(
        [1, 2].map(
          async () =>
            (
              await fetch("/api/state", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(s),
              })
            ).status,
        ),
      ),
    snapshot,
  );
  assert.deepEqual(race.sort(), [200, 409]);
  await message(5, "", 87, {
    voice: { file_id: "test", mime_type: "audio/ogg", duration: 9 },
  });
  await queue.wake();
  assert.equal((await bot.status()).messages[0].analysis?.proposals.length, 3);
  await p.reload();
  await click("Resumen");
  await click("Revisar parte");
  await p.locator("textarea").waitFor({ timeout: 90000 });
  console.log("Voz", await p.locator("textarea").inputValue());
  await click("Revisar propuestas (3)");
  await click("Aprobar 2 registros");
  await p.getByText("Nacimiento · Aprobado").waitFor();
  assert.equal((await pool.query("select * from movements")).rowCount, 4);
  assert.equal((await pool.query("select * from decisions")).rowCount, 4);
  assert.equal((await bot.status()).messages.length, 0);
  const sheet = await browser.newPage({
    viewport: { width: 900, height: 200 },
  });
  await sheet.setContent(
    '<div style="font:38px/1.6 Arial;padding:16px">Llovieron 12 mm.<br>Pagamos 45000 pesos por alimento.</div>',
  );
  photo = await sheet.screenshot({ type: "jpeg", quality: 98 });
  await sheet.close();
  const { prepare } = await import("./prepare.mjs");
  const fallback = await prepare(
    {
      engine: "openai",
      kind: "Texto",
      body: "Llovieron 9 mm",
      sent_at: new Date(),
    },
    {
      interpret: async () => {
        throw Error("sin_cuota");
      },
    },
  );
  assert.equal(fallback.source, "Local");
  assert.equal(fallback.proposals[0].n, 9);
  assert.match(fallback.warnings[0], /sin cuota/);
  if (process.env.TEST_OPENAI === "1") {
    const example = await prepare({
      engine: "openai",
      kind: "Imagen",
      mime: "image/jpeg",
      data: photo,
      body: "Revisar el molino.",
      sent_at: new Date(),
    });
    assert.equal(example.source, "OpenAI");
    assert.ok(example.proposals.some((r) => r.t === "Gasto" && r.n === 45000));
    assert.ok(example.proposals.some((r) => r.t === "Lluvia" && r.n === 12));
    console.log("OpenAI · imagen sintética validada");
  }
  await message(7, "", 87, {
    photo: [{ file_id: "photo" }],
    caption: "Revisar el molino.",
  });
  await message(8, "", 87, {
    document: {
      file_id: "sheet",
      mime_type:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  });
  const kinds = (await bot.status()).messages.map((m) => m.kind).sort();
  assert.deepEqual(kinds, ["Aviso", "Imagen"]);
  await queue.wake();
  assert.equal(receipts.length, 4);
  assert.match(receipts[3].text, /Formato no admitido/);
  await p.reload();
  await click("Resumen");
  await click("Revisar parte");
  await p.locator("textarea").waitFor({ timeout: 30000 });
  const scanned = await p.locator("textarea").inputValue();
  console.log("Foto y pie", scanned);
  assert.match(scanned, /12 mm/i);
  assert.match(scanned, /45000/);
  assert.match(scanned, /Revisar el molino/);
  assert.equal((await pool.query("select * from movements")).rowCount, 4);
  await bot.revoke("87");
  await message(6, "Llovieron 5 mm");
  assert.equal(receipts.length, 4);
  assert.equal((await bot.status()).messages.length, 2);
  console.log(
    "OK · local, aislamiento, autorización, texto, voz, concurrencia, auditoría y revocación",
  );
} finally {
  await browser.close();
  await app.close();
}
