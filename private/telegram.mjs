import { secret } from "./database.mjs";
export function transport(token) {
  if (!/^\d{5,15}:[\w-]{25,}$/.test(token)) throw Error("Token inválido");
  async function call(method, body = {}) {
    const res = await fetch(
      "https://api.telegram.org/bot" + token + "/" + method,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      },
    );
    const json = await res.json();
    if (!json.ok) throw Error("Telegram " + res.status);
    return json.result;
  }
  async function file(item) {
    const meta = await call("getFile", { file_id: item.file_id });
    if (!meta.file_path || meta.file_size > 15728640)
      throw Error("Archivo demasiado grande");
    const resp = await fetch(
      "https://api.telegram.org/file/bot" + token + "/" + meta.file_path,
      { signal: AbortSignal.timeout(30000) },
    );
    if (!resp.ok) throw Error("Error de descarga");
    return Buffer.from(await resp.arrayBuffer());
  }
  return { call, file };
}
export function botService(
  db,
  { onReceived, receipts = false, engine = "local", enabledAt = 0 } = {},
) {
  let me = null,
    api = null,
    pair = null,
    state = "Sin configurar",
    generation = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function configure(client, poll = true) {
    const profile = await client.call("getMe");
    if (!profile.is_bot) throw Error("Se requiere un bot.");
    if ((await client.call("getWebhookInfo")).url)
      throw Error("Hay un webhook activo. Usá un bot exclusivo.");
    const rev = ++generation;
    me = profile;
    api = client;
    pair = null;
    state = "Conectado";
    if (poll) void loop(rev);
    return profile.username;
  }
  function link() {
    if (!me) throw Error("Configurá el bot primero.");
    pair = { key: secret(), expires: Date.now() + 600000 };
    return "https://t.me/" + me.username + "?start=" + pair.key;
  }
  async function receive(update, rev = generation) {
    const m = update.message;
    if (
      !m ||
      m.chat.type !== "private" ||
      m.from?.is_bot ||
      m.from?.id !== m.chat.id
    )
      return;
    const chat = String(m.chat.id),
      bot = String(me.id),
      text = m.text || m.caption || "";
    if (text.startsWith("/start")) {
      if (pair && Date.now() < pair.expires && text === "/start " + pair.key) {
        pair = null;
        await db.query(
          "insert into senders(bot,chat_id) values($1,$2) on conflict do nothing",
          [bot, chat],
        );
      }
      return;
    }
    const allowed = async () =>
      !!(
        await db.query("select 1 from senders where bot=$1 and chat_id=$2", [
          bot,
          chat,
        ])
      ).rowCount;
    if (!(await allowed())) return;
    if (
      (
        await db.query("select 1 from inbox where bot=$1 and update_id=$2", [
          bot,
          update.update_id,
        ])
      ).rowCount
    )
      return;
    const item = m.voice || m.audio || m.photo?.at(-1) || m.document;
    let kind = "Texto",
      mime = "",
      data = null,
      body = text;
    if (item) {
      mime = m.photo
        ? "image/jpeg"
        : item.mime_type || (m.voice ? "audio/ogg" : "");
      if (
        !/^(audio\/(ogg|mp4|mpeg|wav|x-wav|webm|aac)|image\/(jpeg|png|webp))$/.test(
          mime,
        ) ||
        item.file_size > 15728640 ||
        item.duration > 90
      ) {
        kind = "Aviso";
        body =
          "Adjunto no admitido. Pedí un audio de hasta 90 s o una imagen de hasta 15 MB.";
      } else {
        data = await api.file(item);
        kind = mime.startsWith("audio") ? "Audio" : "Imagen";
      }
    } else if (!text || text.startsWith("/")) return;
    if (rev !== generation || !(await allowed())) return;
    const c = await db.connect();
    const recent = m.date * 1000 >= enabledAt;
    let saved = false;
    try {
      await c.query("begin");
      const key = data
        ? (
            await c.query(
              "insert into attachments(mime,body) values($1,$2) returning id",
              [mime, data],
            )
          ).rows[0].id
        : null;
      const inserted = await c.query(
        "insert into inbox(bot,update_id,chat_id,message_id,kind,body,media,sent_at,engine) values($1,$2,$3,$4,$5,$6,$7,to_timestamp($8),$9) on conflict do nothing",
        [
          bot,
          update.update_id,
          chat,
          m.message_id,
          kind,
          body,
          key,
          m.date,
          recent && kind !== "Aviso" ? engine : "local",
        ],
      );
      await c.query(inserted.rowCount ? "commit" : "rollback");
      saved = inserted.rowCount > 0;
    } catch (e) {
      await c.query("rollback");
      throw e;
    } finally {
      c.release();
    }
    if (!saved) return;
    if (kind !== "Aviso") onReceived?.();
    if (receipts && recent && rev === generation && (await allowed())) {
      try {
        await api.call("sendMessage", {
          chat_id: chat,
          text:
            kind === "Aviso"
              ? "Formato no admitido. Mandá texto, una foto o un audio de hasta 90 segundos. Máximo 15 MB."
              : "Parte recibido. Queda pendiente de revisión antes de registrarse.",
          reply_parameters: { message_id: m.message_id },
        });
      } catch {
        console.error("No se pudo confirmar la recepción del parte.");
      }
    }
  }
  async function loop(rev) {
    const id = String(me.id);
    while (rev === generation) {
      try {
        const offset = Number(
          (
            await db.query("select next_id from telegram_offset where bot=$1", [
              id,
            ])
          ).rows[0]?.next_id || 0,
        );
        const updates = await api.call("getUpdates", {
          offset,
          timeout: 25,
          limit: 10,
          allowed_updates: ["message"],
        });
        if (rev !== generation) return;
        state = "Conectado";
        for (const u of updates) {
          await receive(u, rev);
          if (rev !== generation) return;
          await db.query(
            "insert into telegram_offset values($1,$2) on conflict(bot) do update set next_id=excluded.next_id",
            [id, u.update_id + 1],
          );
        }
      } catch {
        if (rev === generation) state = "Error de conexión · reintentando";
        await sleep(10000);
      }
    }
  }
  async function status() {
    const senders = me
      ? (
          await db.query("select chat_id from senders where bot=$1", [
            String(me.id),
          ])
        ).rows.map((r) => r.chat_id)
      : [];
    const messages = (
      await db.query(
        "select id,kind,body,media,sent_at,preparation,analysis,engine from inbox where imported_at is null order by sent_at desc limit 100",
      )
    ).rows;
    return { name: me?.username, state, senders, messages, receipts, engine };
  }
  return {
    link,
    configure,
    receive,
    status,
    revoke: (chat) =>
      db.query("delete from senders where bot=$1 and chat_id=$2", [
        String(me.id),
        chat,
      ]),
    stop: () => {
      generation++;
    },
  };
}
