import { useEffect, useRef, useState } from "react";
import {
  FileImage,
  Mic,
  MessageSquare,
  ArrowRight,
  Square,
  RefreshCw,
} from "lucide-react";
import { get, set, delMany } from "idb-keyval";
import { extract, type Report } from "./extract";
import { api, getMedia, type Incoming } from "./Pilot";
import { date, pilot } from "./model";
export const erase = (reports: Report[]) =>
  delMany(reports.flatMap((r) => (r.media ? [r.media] : [])));
export function Attachment({ media }: { media: string }) {
  const [file, F] = useState<Blob>();
  useEffect(() => {
    (pilot ? getMedia(media) : get(media)).then(F).catch(() => {});
  }, [media]);
  return file ? (
    <Preview file={file} />
  ) : (
    <p>Original no disponible en este dispositivo.</p>
  );
}
function Preview({ file }: { file: Blob }) {
  const [url, U] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    U(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url ? (
    file.type.startsWith("image/") ? (
      <a href={url} target="_blank" rel="noreferrer">
        <img className="scan" alt="Planilla original" src={url} />
      </a>
    ) : (
      <audio controls src={url} />
    )
  ) : null;
}
async function decode(file: Blob) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    if (buf.duration > 90) throw Error("El audio supera los 90 segundos.");
    return buf.getChannelData(0);
  } finally {
    await ctx.close();
  }
}
export function Capture({
  incoming,
  save,
  index,
  existing,
}: {
  incoming?: Incoming;
  existing: Report[];
  save: (r: Report) => void | Promise<void>;
  index: number;
}) {
  const [mode, M] = useState(
      incoming?.kind === "Audio" ? 1 : incoming?.kind === "Imagen" ? 2 : 0,
    ),
    [body, T] = useState(incoming?.analysis?.text ?? incoming?.body ?? ""),
    [raw, O] = useState(incoming?.analysis?.text || incoming?.body || ""),
    [status, S] = useState(""),
    [error, E] = useState(""),
    [file, F] = useState<Blob>(),
    [recording, R] = useState(false),
    [ref, D] = useState(
      incoming
        ? new Intl.DateTimeFormat("sv-SE", {
            timeZone: "America/Argentina/Buenos_Aires",
          }).format(new Date(incoming.sent_at))
        : date,
    ),
    [ms, L] = useState(incoming?.analysis?.ms || 0);
  const recorder = useRef<MediaRecorder | null>(null),
    stop = useRef(() => {}),
    alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
      stop.current();
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => {
    if (incoming?.media) {
      S("Abriendo archivo…");
      getMedia(incoming.media)
        .then((f) => {
          if (!alive.current) return;
          if (incoming.analysis || incoming.preparation === "failed") {
            F(f);
            S("");
          } else void read(f);
        })
        .catch(() => {
          S("");
          E("No se pudo abrir el archivo");
        });
    }
  }, []);
  const cached = incoming?.analysis;
  const { proposals, warnings } =
    cached && cached.text === body && cached.ref === ref
      ? cached
      : extract(body, ref || date);
  async function read(f: Blob) {
    if (f.size > 15 * 1024 * 1024) {
      E("Usá un archivo de hasta 15 MB.");
      return;
    }
    F(f);
    T(incoming?.body || "");
    O("");
    E("");
    S("Preparando archivo…");
    const start = performance.now();
    try {
      let text = "";
      if (mode === 1) {
        const samples = await decode(f);
        if (!alive.current) return;
        S(
          pilot
            ? "Cargando Whisper Small en esta PC…"
            : "Cargando Whisper en tu dispositivo…",
        );
        text = await new Promise<string>((resolve, reject) => {
          const worker = new Worker(
            new URL("./speech.worker.ts", import.meta.url),
            { type: "module" },
          );
          stop.current = () => worker.terminate();
          worker.onmessage = ({ data }) => {
            if (data.status) S(data.status);
            else if (data.error) reject(Error(data.error));
            else resolve(data.text);
          };
          worker.onerror = (e) => reject(Error(e.message));
          worker.postMessage(samples);
        });
      } else {
        S("Reconociendo texto impreso…");
        const { createWorker } = await import("tesseract.js");
        const base = location.origin + "/ocr/";
        const ocr = await createWorker("spa", 1, {
          workerPath: base + "worker.min.js",
          corePath: base + "tesseract-core-lstm.wasm.js",
          langPath: base,
          workerBlobURL: false,
          logger: (e) => {
            if (e.status === "recognizing text")
              S("Leyendo planilla · " + Math.round(e.progress * 100) + "%");
          },
        });
        stop.current = () => void ocr.terminate();
        text = (await ocr.recognize(f)).data.text;
      }
      T(
        (text.trim() + (incoming?.body ? "\n" + incoming.body : "")).slice(
          0,
          5000,
        ),
      );
      O(text.trim().slice(0, 5000));
      L(Math.round(performance.now() - start));
      if (!text.trim())
        E("No se detectó texto. Probá otra captura o escribí el parte.");
    } catch (err) {
      console.error(err);
      E(
        err instanceof Error &&
          err.message === "El audio supera los 90 segundos."
          ? err.message + " Dividilo en notas más cortas."
          : "No pudimos leer este archivo. Probá un audio corto en WAV o MP3, o una foto nítida. También podés transcribirlo abajo.",
      );
    } finally {
      stop.current();
      S("");
    }
  }
  async function record() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    E("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const timer = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 90000);
      rec.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        R(false);
        if (alive.current) void read(new Blob(chunks, { type: rec.mimeType }));
      };
      rec.start();
      R(true);
    } catch {
      E("No hay acceso al micrófono. Podés subir un audio.");
    }
  }
  async function submit() {
    if (
      existing.some(
        (r) => r.text.trim().toLowerCase() === body.trim().toLowerCase(),
      ) &&
      !confirm("Ya hay un parte con este texto. ¿Crear uno más?")
    )
      return;
    let media = file ? "archivo-" + crypto.randomUUID() : undefined;
    S("Guardando borrador…");
    try {
      if (incoming?.media) media = incoming.media;
      else if (file && media) {
        if (pilot) media = (await api("media", file)).id;
        else await set(media, file);
      }
      if (!alive.current) return;
      const type = ["Texto", "Audio", "Imagen"][mode];
      await save({
        inbox: incoming?.id,
        media,
        text: body.trim(),
        raw,
        ms,
        type,
        source: incoming
          ? ["Telegram", incoming.analysis?.source].filter(Boolean).join(" · ")
          : "Carga directa",
        label: type + " · Parte " + (index + (pilot ? 1 : 24)),
        created: incoming?.sent_at || new Date().toISOString(),
        warnings,
        proposals: proposals.map((r, j) => ({
          ...r,
          id: "parte-" + index + "-" + j,
        })),
      });
    } catch {
      S("");
      E("No se pudo guardar en el navegador. Comprobá el espacio disponible.");
    }
  }
  return (
    <div className="capture">
      {!incoming && (
        <div className="tabs">
          {["Texto", "Audio", "Imagen"].map((l, i) => (
            <button
              key={l}
              disabled={!!status || recording}
              className={mode === i ? "on" : ""}
              onClick={() => {
                if (mode === i) return;
                M(i);
                F(undefined);
                T("");
                O("");
                E("");
                L(0);
              }}
            >
              {[<MessageSquare />, <Mic />, <FileImage />][i]} {l}
            </button>
          ))}
        </div>
      )}
      {incoming && (
        <p>Telegram · {new Date(incoming.sent_at).toLocaleString("es-AR")}</p>
      )}
      {mode !== 0 && !incoming && (
        <>
          <p>
            {mode === 1
              ? pilot
                ? "Grabá o adjuntá hasta 90 segundos. Whisper Small transcribe en esta PC."
                : "Grabá o adjuntá hasta 90 segundos. La primera vez se descargan unos 65 MB para transcribir con Whisper."
              : "Subí una foto clara de texto impreso en español, con un evento por línea. Revisá las columnas y cantidades."}
          </p>
          <div className="actions">
            {mode === 1 && (
              <button className="primary" disabled={!!status} onClick={record}>
                {recording ? (
                  <>
                    <Square /> Detener
                  </>
                ) : (
                  <>
                    <Mic /> Grabar
                  </>
                )}
              </button>
            )}
            <label className="secondary">
              Elegir archivo
              <input
                hidden
                type="file"
                accept={
                  mode === 1 ? "audio/*" : "image/jpeg,image/png,image/webp"
                }
                disabled={!!status || recording}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void read(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {!pilot && mode === 1 && !file && !recording && !status && (
            <button
              className="link mt-4"
              onClick={async () => {
                try {
                  S("Cargando audio…");
                  const res = await fetch("./parte.wav");
                  await read(await res.blob());
                } catch {
                  S("");
                  E("No se pudo cargar el audio.");
                }
              }}
            >
              Transcribir el audio de ejemplo
            </button>
          )}
          {file && <Preview file={file} />}
        </>
      )}
      {incoming && file && <Preview file={file} />}
      {status && (
        <p role="status" className="tip flex gap-2">
          <RefreshCw className="animate-spin" />
          {status}
        </p>
      )}
      {error && <p className="warn">{error}</p>}
      {!status && !recording && (
        <>
          <label>
            {mode === 0
              ? "¿Qué pasó en el campo?"
              : "Texto para analizar · Corregí lo necesario"}
            <textarea
              maxLength={5000}
              value={body}
              onChange={(e) => T(e.target.value)}
              rows={4}
              placeholder="Nacieron 3 terneros en el potrero 2. Llovieron 12 mm. Pagamos 45.000 pesos por alimento."
            />
          </label>
          <div className="line">
            <label>
              Fecha de referencia
              <input
                type="date"
                value={ref}
                max={date}
                onChange={(e) => D(e.target.value)}
              />
            </label>
            {!mode && !pilot && (
              <button
                className="link"
                onClick={() =>
                  T(
                    "Ayer nacieron cuatro terneros en el potrero 2. Se vendieron dos vacas por 1.800.000 pesos. Revisar el molino.",
                  )
                }
              >
                Probar ejemplo
              </button>
            )}
          </div>
          <div className="tokens">
            {proposals.map((a, i) => (
              <span className="pill" key={i}>
                {a.t} {a.t !== "Tarea" ? a.n.toLocaleString("es-AR") : ""}{" "}
                {a.currency}
              </span>
            ))}
          </div>
          {warnings.map((w, i) => (
            <p key={i} className="warn">
              {w}
            </p>
          ))}
          <button
            className="primary w-full"
            disabled={!ref || ref > date || !proposals.length}
            onClick={submit}
          >
            Revisar propuestas ({proposals.length}) <ArrowRight />
          </button>
        </>
      )}
      <p>
        {incoming?.analysis
          ? cached?.text === body && cached.ref === ref
            ? "Lectura automática · " + incoming.analysis.source + ". "
            : "Texto o fecha modificados. Propuestas recalculadas con reglas locales. "
          : "Procesamiento local. "}
        Nada se suma al rodeo ni a caja hasta tu aprobación.{" "}
        {pilot
          ? "Los datos se guardan en la base privada."
          : "Texto y archivos quedan en este navegador."}
      </p>
    </div>
  );
}
