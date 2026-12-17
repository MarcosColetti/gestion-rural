import { get, set } from "idb-keyval";
import { samples, date } from "./model";
import { extract, type Report } from "./extract";
import type { Incoming } from "./Pilot";

// El servidor se identifica al entregar el HTML. Una URL nunca otorga permisos.
export const connected =
  document.documentElement.dataset.workspace === "server";
export const workspaceKey = "gestion-rural-workspace";
export const inboxExamples: Incoming[] = connected
  ? []
  : samples.map((sample, i) => {
      const { proposals, warnings } = extract(sample.text, date);
      return {
        id: "inicial-" + i,
        kind: sample.type,
        body: sample.type === "Texto" ? sample.text : "",
        sent_at: new Date(Date.now() - 60000 * (i * 9 + 1)).toISOString(),
        media: ["parte.wav", "planilla.svg"][i] ?? null,
        preparation: proposals.some((p) => p.t === "Gasto" && !p.currency)
          ? "attention"
          : "ready",
        analysis: {
          source: "Ejemplo",
          text: sample.text,
          raw: sample.text,
          ref: date,
          ms: 0,
          proposals,
          warnings,
        },
      };
    });
export const legacyReports = (): Report[] =>
  inboxExamples.map((m, i) => ({
    label: samples[i].label,
    type: m.kind,
    source: "Telegram · Ejemplo",
    inbox: m.id,
    media: m.media ?? undefined,
    text: m.analysis!.text,
    proposals: m.analysis!.proposals.map((r, j) => ({
      ...r,
      id: "parte-" + i + "-" + j,
    })),
  }));

export async function api(endpoint: string, body?: unknown, pass = "") {
  if (!connected)
    throw Error("Esta acción requiere acceso al establecimiento.");
  const r = await fetch("/api/" + endpoint, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(pass ? { "X-Pilot": pass } : {}),
      ...(body instanceof Blob ? {} : { "Content-Type": "application/json" }),
    },
    body: body instanceof Blob ? body : JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error ||
        "Abrí el piloto desde el acceso local de esta PC.",
    );
  return r.status === 204 ? null : r.json();
}
export async function getMedia(id: string): Promise<Blob> {
  if (!connected && id !== "parte.wav" && id !== "planilla.svg") {
    const file = await get<Blob>(id);
    if (!file) throw Error("Archivo no disponible.");
    return file;
  }
  const r = await fetch(
    connected ? "/api/media/" + encodeURIComponent(id) : "./" + id,
  );
  if (!r.ok) throw Error("Archivo no disponible.");
  return r.blob();
}
export async function storeMedia(file: Blob) {
  if (connected) return (await api("media", file)).id;
  const id = "archivo-" + crypto.randomUUID();
  await set(id, file);
  return id;
}
