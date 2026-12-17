import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  LayoutDashboard,
  Inbox,
  Tags,
  HeartPulse,
  Map,
  Wallet,
  ChartNoAxesCombined,
  AudioLines,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Menu,
  X,
  CloudRain,
  Check,
  RotateCcw,
  BookOpen,
  Mic,
  FileImage,
  MessageSquare,
  CalendarDays,
  Activity,
  SlidersHorizontal,
  ClipboardList,
  Download,
  CheckCircle2,
  TriangleAlert,
  ListChecks,
  ChevronDown,
  History,
  PanelLeft,
  LandPlot,
  Play,
  SquarePen,
} from "lucide-react";
import {
  seed,
  period,
  row,
  types,
  cats,
  zones,
  date,
  stock,
  validate,
  count,
  rainfall,
  balance,
  money,
  fmt,
  base,
  simulate,
  openingEntries,
  cash,
  livestock,
  net,
  initial,
  total,
  type Row,
  type Kind,
  type Scenario,
} from "./model";
import "./style.css";
import {
  api,
  connected,
  workspaceKey,
  inboxExamples,
  legacyReports,
} from "./workspace";
import { InboxPanel, PrivateAccess, useInbox, type Incoming } from "./Pilot";
import { Capture, Attachment, erase } from "./Capture";
import type { Report } from "./extract";
type Data = {
  reports: Report[];
  archived?: string[];
  rows: Row[];
  drafts: Row[];
  rejected: string[];
  saved: Scenario[];
  set: (p: Partial<Data>) => void;
};
const fresh = () => ({
  reports: [] as Report[],
  rows: connected ? [] : seed(),
  archived: [] as string[],
  drafts: [] as Row[],
  rejected: [] as string[],
  saved: [] as Scenario[],
});
let revision = 0,
  queue = Promise.resolve(),
  writes = 0,
  failed = false;
function persistRemote(data: Data) {
  const copy = JSON.stringify(data);
  writes++;
  queue = queue
    .then(async () => {
      if (failed) return;
      const result = await api("state", { revision, data: JSON.parse(copy) });
      revision = result.revision;
    })
    .catch((e) => {
      failed = true;
      alert("Cambios sin guardar. " + e.message);
      location.reload();
    })
    .finally(() => writes--);
  return queue;
}
if (connected)
  window.addEventListener("beforeunload", (e) => {
    if (writes && !failed) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
// Conservá los movimientos y adjuntos de quien ya usó el tablero anterior.
if (!connected && !localStorage.getItem(workspaceKey)) {
  const previous = localStorage.getItem("rural-portfolio-v1");
  if (previous) {
    const { state } = JSON.parse(previous);
    localStorage.setItem(
      workspaceKey,
      JSON.stringify({
        version: 0,
        state: {
          ...state,
          rows: [...openingEntries(), ...state.rows],
          reports: [...legacyReports(), ...state.reports],
        },
      }),
    );
    localStorage.removeItem("rural-portfolio-v1");
  }
}
const useData = connected
  ? create<Data>()((set, get) => ({
      ...fresh(),
      set: (p) => {
        set(p);
        return persistRemote(get());
      },
    }))
  : create<Data>()(
      persist((set) => ({ ...fresh(), set }), {
        name: workspaceKey,
      }),
    );
const labels = [
  "Resumen",
  "Revisión",
  "Rodeo",
  "Sanidad",
  "Campo",
  "Tareas",
  "Caja",
  "Simulador",
  "Métricas",
  "Historial",
];
const icons = [
  LayoutDashboard,
  Inbox,
  Tags,
  HeartPulse,
  Map,
  ListChecks,
  Wallet,
  ChartNoAxesCombined,
  Activity,
  History,
];
const heading = [
  "",
  "Bandeja de revisión",
  "Composición del rodeo",
  "Registro sanitario",
  "Campo y lluvias",
  "Tareas del campo",
  "Flujo de caja",
  "Simulador financiero",
  "Métricas de revisión",
  "Historial de movimientos",
];
const hints = [
  "",
  "Contrastá cada propuesta con el mensaje original.",
  "Existencias actuales por categoría y movimientos aprobados.",
  "Atenciones por lote y detalle de productos aplicados.",
  "Superficie, potreros y precipitaciones registradas.",
  "Marcá las tareas resueltas o agregá una nueva.",
  "Cobros, pagos y compromisos separados por moneda.",
  "Compará una campaña de cría con el arrendamiento de tierras.",
  "Resultados de las decisiones tomadas en la revisión.",
  "Todos los registros del campo, incluidos los movimientos previstos.",
];
const months = "Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic".split(" ");
const monthLabel = (offset = 0) => months[Number(period(offset).slice(-2)) - 1];
const short = (d: string) => d.split("-").reverse().join("/");
const units = (r: Row) =>
  cash(r.t)
    ? r.currency + " " + money(r.n)
    : r.t === "Tarea"
      ? r.done
        ? "Hecha"
        : "Pendiente"
      : fmt(r.n) +
        (r.t === "Lluvia" ? " mm" : r.t === "Pesaje" ? " kg" : " cab.");
const isPending = (d: Data, r: Row) =>
  !d.rejected.includes(r.id) && !d.rows.some((a) => a.id === r.id);
function App() {
  const data = useData(),
    { rows, set } = data;
  const samples = data.reports;
  const [page, P] = useState(
      location.hash === "#simulador"
        ? 7
        : location.hash === "#revision"
          ? 1
          : 0,
    ),
    [drawer, D] = useState(false),
    [modal, M] = useState(location.hash === "#nuevo" ? "Nuevo parte" : ""),
    [edit, E] = useState(row("Nacimiento", 1, "")),
    [toast, T] = useState(""),
    [sample, S] = useState(0);
  const [incoming, receive] = useState<Incoming>();
  const inbox = useInbox(
    inboxExamples.filter(
      (m) =>
        !data.archived?.includes(m.id) &&
        !samples.some((s) => s.inbox === m.id),
    ),
    samples.length,
  );
  const messages = inbox.status?.messages ?? [];
  const waiting = messages.filter((m) => m.kind !== "Aviso");
  const next = waiting.find(
    (m) => m.preparation !== "pending" && m.preparation !== "processing",
  );
  const toCheck = waiting.reduce(
    (n, m) => n + (m.analysis?.proposals.length || 1),
    0,
  );
  const panel = (
    <InboxPanel
      inbox={inbox}
      open={start}
      dismiss={(id) => set({ archived: [...(data.archived ?? []), id] })}
    />
  );

  function start(m?: Incoming) {
    receive(m);
    M("Nuevo parte");
  }
  const pending = data.drafts.filter((r) => isPending(data, r));
  const go = (i: number) => {
    P(i);
    window.history.replaceState(
      null,
      "",
      i === 7 ? "#simulador" : i === 1 ? "#revision" : location.pathname,
    );
    D(false);
    M("");
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const onHash = () => {
      if (location.hash === "#nuevo") start();
      else if (location.hash === "#simulador") go(7);
      else if (location.hash === "#revision") go(1);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const add = (t: Kind) => {
    E(row(t, 1, ""));
    M("Nuevo registro");
  };
  const detail = (a: Row) => {
    E(a);
    M("Detalle del registro");
  };
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => T(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        M("");
        D(false);
      }
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const nav = (j: number) => {
    const Icon = icons[j];
    return (
      <button
        key={j}
        className={page === j ? "selected" : ""}
        onClick={() => go(j)}
      >
        <Icon />
        {labels[j]}
        {j === 1 && <b className="badge">{pending.length + toCheck}</b>}
      </button>
    );
  };
  const review = (i: number) => {
    S(i);
    go(1);
  };
  const cards = [
    [
      "Rodeo actual",
      count(rows),
      "cabezas",
      stock(rows).Vacas + " vacas en stock",
      Tags,
      2,
    ],
    [
      "Lluvia del mes",
      fmt(rainfall(rows)),
      "mm",
      monthLabel() + " · " + date.slice(0, 4),
      CloudRain,
      4,
    ],
    ["Saldo de caja", money(balance(rows)), "", "Disponible en ARS", Wallet, 6],
    [
      "Por revisar",
      pending.length + toCheck,
      "registros",
      "En " +
        (waiting.length +
          samples.filter((s) => s.proposals.some((a) => isPending(data, a)))
            .length) +
        " partes de campo",
      Inbox,
      1,
    ],
  ] as const;
  const starters: Kind[] = [
    "Nacimiento",
    "Nacimiento",
    "Compra",
    "Sanidad",
    "Lluvia",
    "Tarea",
    "Gasto",
    "Ingreso",
    "Ingreso",
    "Nacimiento",
  ];
  return (
    <>
      <div className={drawer ? "veil" : ""} onClick={() => D(false)} />
      <aside className={drawer ? "show" : ""}>
        <button className="brand" onClick={() => go(0)}>
          <span>
            <AudioLines />
          </span>
          Gestión rural
        </button>
        <nav>
          <small>Panel principal</small>
          {nav(0)}
          {nav(1)}
          <small>Operación</small>
          {[2, 3, 4, 5].map(nav)}
          <small>Finanzas</small>
          {nav(6)}
          {nav(7)}
          <small>Control</small>
          {nav(8)}
          {nav(9)}
        </nav>
        {connected && (
          <div className="foot">
            <button
              onClick={async () => {
                if (
                  confirm("¿Cerrar el piloto y detener Telegram y PostgreSQL?")
                ) {
                  await queue;
                  await api("stop", {});
                  document.body.innerText =
                    "Piloto cerrado. Para volver a abrirlo, usá Abrir piloto.cmd.";
                }
              }}
            >
              <PanelLeft />
              Cerrar piloto
            </button>
          </div>
        )}
        {!connected && (
          <div className="foot">
            <button onClick={() => M("Restaurar datos")}>
              <RotateCcw />
              Restaurar datos
            </button>
          </div>
        )}
      </aside>
      <main>
        <header>
          <button className="mobile" onClick={() => D(true)} aria-label="Menú">
            <Menu />
          </button>
          <div className="flex items-center gap-2">
            <LandPlot /> <b>Establecimiento 01</b>
            <span className="wide">　/　 Operaciones y finanzas</span>
          </div>
          <div className="spacer" />
          <span className="pill wide">
            {connected
              ? "Establecimiento · PostgreSQL"
              : "Invitado · Datos ficticios"}
          </span>
          <button className="help" onClick={() => M("Guía del campo")}>
            <BookOpen />
            Guía rápida
          </button>
        </header>
        {!page ? (
          <>
            <div className="hero">
              <small>
                {connected ? "GESTIÓN RURAL" : "DATOS FICTICIOS"}　 /　{" "}
                {short(date)}
              </small>
              <h1>Resumen del campo</h1>
              <p>Revisá los partes y seguí su impacto en el rodeo y la caja.</p>
              <div className="actions">
                {pending.length || next ? (
                  <button
                    className="primary"
                    onClick={() =>
                      pending.length
                        ? review(
                            samples.findIndex((s) =>
                              s.proposals.some((r) => isPending(data, r)),
                            ),
                          )
                        : start(next)
                    }
                  >
                    <Inbox />
                    {pending.length ? "Continuar revisión" : "Revisar partes"}
                  </button>
                ) : null}
                <button
                  className={!pending.length && !next ? "primary" : "secondary"}
                  onClick={() => start()}
                >
                  <AudioLines />
                  Nuevo parte
                </button>
                <button className="secondary" onClick={() => go(7)}>
                  <SlidersHorizontal />
                  Simular escenario
                </button>
              </div>
            </div>
            <div className="kpis">
              {cards.map(([l, v, u, desc, Icon, j]) => (
                <button
                  key={l}
                  className={"panel metric m" + j}
                  onClick={() => go(j)}
                >
                  <div className="line">
                    <span className="stamp">
                      <Icon />
                    </span>
                    {l}
                    <ArrowUpRight className="end" />
                  </div>
                  <strong>
                    {v} <em>{u}</em>
                  </strong>
                  <p>{desc}</p>
                </button>
              ))}
            </div>
            {panel}
            <div className="cols">
              <CashGraph rows={rows} currency="ARS" open={() => go(6)} />
              <article>
                <div className="line">
                  <h2>Partes de campo</h2>
                  <button className="link" onClick={() => go(1)}>
                    Ver todos <ArrowRight />
                  </button>
                </div>
                {!samples.length && (
                  <p>
                    Al revisar un mensaje o crear un parte, podés retomar el
                    trabajo desde acá.
                  </p>
                )}
                {samples
                  .map((s, i) => ({ s, i }))
                  .reverse()
                  .slice(0, 3)
                  .map(({ s, i }) => {
                    const n = s.proposals.filter((a) =>
                      isPending(data, a),
                    ).length;
                    return (
                      <button
                        key={i}
                        className="entry"
                        onClick={() => review(i)}
                      >
                        <span className={"stamp c" + i}>
                          {s.type === "Audio" ? (
                            <Mic />
                          ) : s.type === "Imagen" ? (
                            <FileImage />
                          ) : (
                            <MessageSquare />
                          )}
                        </span>
                        <div>
                          <b>{s.label}</b>
                          <p>
                            {s.source} · {n ? n + " por revisar" : "Resuelto"}
                          </p>
                        </div>
                        <ChevronRight className="end" />
                      </button>
                    );
                  })}
                <button className="link mt-5" onClick={() => add("Nacimiento")}>
                  <Plus />
                  Carga manual
                </button>
              </article>
            </div>
            <article>
              <div className="line">
                <h2>Últimos registros</h2>
                <button className="link" onClick={() => go(9)}>
                  Ver historial <ArrowRight />
                </button>
              </div>
              <Entries
                rows={rows.filter((a) => !a.planned)}
                detail={detail}
                limit={4}
              />
            </article>
          </>
        ) : (
          <>
            <div className="title">
              <div>
                <h1>{heading[page]}</h1>
                <p>{hints[page]}</p>
              </div>
              {page === 1 && (
                <button className="primary" onClick={() => start()}>
                  <Plus />
                  Nuevo parte
                </button>
              )}
              {![1, 7, 8].includes(page) && (
                <button className="primary" onClick={() => add(starters[page])}>
                  <Plus />
                  Nuevo registro
                </button>
              )}
            </div>
            {page === 1 ? (
              <>
                {!!samples.length && (
                  <Review index={sample} change={S} notify={T} go={go} />
                )}
                {panel}
              </>
            ) : page === 7 ? (
              <Simulator notify={T} />
            ) : page === 8 ? (
              <Metrics go={review} />
            ) : (
              <Records key={page} page={page} detail={detail} add={add} />
            )}
          </>
        )}
        <footer>
          Gestión rural · En implementación ·{" "}
          {connected
            ? "PostgreSQL local"
            : "Datos ficticios · Cambios guardados en este navegador"}
        </footer>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M("");
          }}
        >
          <article className="dialog" role="dialog" aria-modal="true">
            <div className="line">
              <h2>{modal}</h2>
              <button onClick={() => M("")} aria-label="Cerrar">
                <X />
              </button>
            </div>
            {modal === "Nuevo parte" ? (
              <Capture
                incoming={incoming}
                existing={samples}
                index={samples.length}
                save={async (r) => {
                  await set({
                    reports: [...data.reports, r],
                    drafts: [...data.drafts, ...r.proposals],
                  });
                  review(samples.length);
                }}
              />
            ) : modal === "Guía del campo" ? (
              <>
                <p>
                  Creá un parte de texto, audio o imagen. El sistema identifica
                  eventos y vos decidís qué registrar.
                </p>
                {[
                  "Revisá un audio y aprobá dos eventos",
                  "Comprobá los cambios en el tablero",
                  "Mové las variables del simulador",
                ].map((v, i) => (
                  <button
                    className="entry"
                    key={v}
                    onClick={() =>
                      i
                        ? go(i === 1 ? 0 : 7)
                        : next
                          ? start(next)
                          : samples.length
                            ? review(0)
                            : start()
                    }
                  >
                    <span className="stamp">{i + 1}</span>
                    {v}
                    <ChevronRight className="end" />
                  </button>
                ))}
                <p className="tip">
                  Exportá el historial periódicamente. Usá solo archivos
                  autorizados.
                </p>
              </>
            ) : modal === "Restaurar datos" ? (
              <>
                <p>
                  Se restauran los datos de ejemplo y se descartan tus cambios
                  en este navegador.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    void erase(data.reports);
                    set(fresh());
                    S(0);
                    go(0);
                    T("Ejemplos restaurados");
                  }}
                >
                  Restaurar ejemplos
                </button>
              </>
            ) : modal === "Nuevo registro" ? (
              <Manual
                value={edit}
                update={E}
                save={(a) => {
                  set({ rows: validate(rows, [a]) });
                  M("");
                  T("Registro guardado en el historial");
                }}
              />
            ) : (
              <>
                <h3>
                  {edit.t} · {units(edit)}
                </h3>
                <p>{edit.note}</p>
                <p>
                  {short(edit.d)} · {edit.zone}{" "}
                  {livestock(edit.t) ||
                  edit.t === "Sanidad" ||
                  edit.t === "Pesaje"
                    ? " · " + edit.cat
                    : ""}
                  {edit.t === "Cambio de categoría" ? " → " + edit.to : ""}
                </p>
                {edit.id.startsWith("parte-") ? (
                  <button
                    className="primary"
                    onClick={() => review(+edit.id.split("-")[1])}
                  >
                    Abrir parte original
                  </button>
                ) : (
                  <p className="tip">
                    Registro directo ·{" "}
                    {edit.planned ? "Previsto" : "Incorporado"}
                  </p>
                )}
              </>
            )}
          </article>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
function Fields({ a, change }: { a: Row; change: (r: Row) => void }) {
  const select = (
    key: "zone" | "cat" | "to" | "currency",
    label: string,
    list: readonly string[],
  ) => (
    <label>
      {label}
      <select
        value={a[key]}
        onChange={(e) => change({ ...a, [key]: e.target.value })}
      >
        {list.map((l) => (
          <option key={l} value={l}>
            {l || "Elegir…"}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="fields">
      <label>
        Fecha
        <input
          type="date"
          value={a.d}
          onChange={(e) => change({ ...a, d: e.target.value })}
        />
      </label>
      {select("zone", "Sector", zones)}
      {a.t !== "Tarea" && (
        <label>
          {cash(a.t)
            ? "Monto"
            : a.t === "Lluvia"
              ? "Milímetros"
              : a.t === "Pesaje"
                ? "Peso en kg"
                : "Cantidad"}
          <input
            type="number"
            step="any"
            min="0"
            value={a.n || ""}
            onChange={(e) => change({ ...a, n: +e.target.value })}
          />
        </label>
      )}
      {cash(a.t) && select("currency", "Moneda", ["", "ARS", "USD"])}
      {(livestock(a.t) || a.t === "Sanidad" || a.t === "Pesaje") &&
        select(
          "cat",
          "Categoría",
          a.t === "Nacimiento" ? ["Terneros", "Terneras"] : cats,
        )}
      {a.t === "Cambio de categoría" && select("to", "Destino", cats)}
      <label className="full">
        {a.t === "Sanidad" ? "Producto y dosis" : "Detalle"}
        <input
          value={a.note}
          onChange={(e) => change({ ...a, note: e.target.value })}
        />
      </label>
      {cash(a.t) && (
        <label className="full flex gap-2">
          <input
            type="checkbox"
            checked={a.planned}
            onChange={(e) => change({ ...a, planned: e.target.checked })}
          />
          Movimiento previsto
        </label>
      )}
    </div>
  );
}
function Manual({
  value: a,
  update,
  save,
}: {
  value: Row;
  update: (a: Row) => void;
  save: (a: Row) => void;
}) {
  const [error, F] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          save(a);
        } catch (err) {
          F((err as Error).message);
        }
      }}
    >
      <label>
        Tipo de registro
        <select
          value={a.t}
          onChange={(e) => update(row(e.target.value as Kind, 1, a.note))}
        >
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <Fields a={a} change={update} />
      {["Venta", "Compra"].includes(a.t) && (
        <p className="tip">
          El movimiento de dinero se registra por separado en Caja.
        </p>
      )}
      {error && <p className="warn">{error}</p>}
      <button className="primary">Guardar registro</button>
    </form>
  );
}

type Notify = (s: string) => void;
function Review({
  index,
  change,
  notify,
  go,
}: {
  index: number;
  change: (i: number) => void;
  notify: Notify;
  go: (n: number) => void;
}) {
  const data = useData();
  const samples = data.reports;
  return (
    <>
      <div className="tabs">
        {samples.map((s, i) => (
          <button
            key={i}
            onClick={() => change(i)}
            className={index === i ? "on" : ""}
          >
            {s.label}
            {s.proposals.length > 0 &&
              s.proposals.every((r) => !isPending(data, r)) &&
              (s.proposals.every((r) => data.rows.some((a) => a.id === r.id))
                ? " · Aprobado"
                : s.proposals.every((r) => data.rejected.includes(r.id))
                  ? " · Rechazado"
                  : " · Revisado")}
            <b className="badge">
              {s.proposals.filter((r) => isPending(data, r)).length}
            </b>
          </button>
        ))}
      </div>
      {samples[index] ? (
        <Part key={index} index={index} notify={notify} go={go} />
      ) : (
        <article>
          Creá un parte o procesá un mensaje de Telegram para comenzar.
        </article>
      )}
    </>
  );
}
function Part({
  index,
  notify,
  go,
}: {
  index: number;
  notify: Notify;
  go: (n: number) => void;
}) {
  const data = useData(),
    { rows, drafts, set } = data,
    s = data.reports[index];
  const active = drafts.filter(
    (r) => s.proposals.some((a) => a.id === r.id) && isPending(data, r),
  );
  const [ids, I] = useState(
      active.filter((r) => !cash(r.t) || r.currency).map((r) => r.id),
    ),
    [err, F] = useState(""),
    [busy, B] = useState(false);
  const [graph, G] =
    useState<Awaited<ReturnType<typeof import("./flow").startReview>>>();
  const [retry, R] = useState(0);
  useEffect(() => {
    let mounted = true;
    G(undefined);
    import("./flow")
      .then((m) => m.startReview(s.proposals, rows))
      .then((g) => {
        if (mounted) G(g);
      })
      .catch((e) => F(String(e)));
    return () => {
      mounted = false;
    };
  }, [index, rows, retry]);
  const selected = active.filter((r) => ids.includes(r.id));
  let problem = "";
  try {
    validate(rows, selected);
  } catch (e) {
    problem = (e as Error).message;
  }
  const after = problem ? rows : [...rows, ...selected];
  const update = (a: Row) => {
    set({ drafts: drafts.map((r) => (r.id === a.id ? a : r)) });
    F("");
    if (
      cash(a.t) &&
      a.currency &&
      !drafts.find((r) => r.id === a.id)?.currency &&
      !ids.includes(a.id)
    )
      I([...ids, a.id]);
  };
  async function approve() {
    if (!graph || problem || !selected.length || busy) return;
    B(true);
    F("");
    try {
      const result = await graph.resume(
        active,
        selected.map((a) => a.id),
      );
      await set({ rows: result });
      I([]);
      notify(
        "Aprobados · " + selected.length + " registros. Tablero actualizado.",
      );
    } catch (e) {
      F((e as Error).message);
      R(retry + 1);
    } finally {
      B(false);
    }
  }
  return (
    <div className="cols review">
      <article>
        <div className="line">
          <h2>{s.label}</h2>
          <span className="pill">{s.source}</span>
        </div>
        <p>
          {s.created
            ? new Date(s.created).toLocaleString("es-AR")
            : short(s.proposals[0]?.d || date)}{" "}
          · Parte {1 + index}
        </p>
        {s.media && <Attachment media={s.media} />}
        <small>
          {s.type === "Audio"
            ? "Transcripción"
            : s.type === "Imagen"
              ? "Texto reconocido"
              : "Texto recibido"}
        </small>
        <blockquote>“{s.text}”</blockquote>
        {s.raw && s.raw !== s.text && (
          <details>
            <summary>Ver lectura original</summary>
            <p>{s.raw}</p>
          </details>
        )}
        {s.warnings?.map((w, i) => (
          <p className="warn" key={i}>
            {w}
          </p>
        ))}
        <p className="tip">
          {s.ms ? "Procesado en " + fmt(s.ms / 1000) + " s. " : ""}Verificá
          cantidades, fecha y moneda antes de aprobar.
        </p>
        <h3 className="mt-5">Impacto de la selección</h3>
        {[
          ["Rodeo", count(rows), count(after), " cab."],
          ["Lluvia del mes", rainfall(rows), rainfall(after), " mm"],
          ...["ARS", "USD"]
            .filter(
              (c) => c === "ARS" || selected.some((a) => a.currency === c),
            )
            .map((c) => [
              "Caja · " + c,
              money(balance(rows, c)),
              money(balance(after, c)),
              "",
            ]),
        ].map(([l, x, y, u]) => (
          <div key={l} className="line split">
            <span>{l}</span>
            <b>{x === y ? "Sin cambios" : x + " → " + y + u}</b>
          </div>
        ))}
        <button className="link mt-5" onClick={() => go(0)}>
          Ver resumen actualizado <ArrowRight />
        </button>
      </article>
      <article>
        <div className="line">
          <h2>Registros propuestos</h2>
          <span className="pill">
            {active.length ? "En revisión" : "Resuelto"}
          </span>
        </div>
        {(graph?.original || s.proposals).map((orig: Row) => {
          const a = active.find((x) => x.id === orig.id),
            final = rows.find((x) => x.id === orig.id);
          if (!a)
            return (
              <div className="entry" key={orig.id}>
                <CheckCircle2 />
                <div>
                  <b>
                    {final?.t || orig.t} · {final ? "Aprobado" : "Rechazado"}
                  </b>
                  <p>
                    {final
                      ? units(final) + " · " + final.note
                      : "Descartado en revisión"}
                  </p>
                </div>
              </div>
            );
          const missing = cash(a.t) && !a.currency;
          return (
            <div className={"draft " + (missing ? "missing" : "")} key={a.id}>
              <div className="line">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ids.includes(a.id)}
                    onChange={(e) =>
                      I(
                        e.target.checked
                          ? [...ids, a.id]
                          : ids.filter((v) => v !== a.id),
                      )
                    }
                  />
                  {a.t}
                </label>
                <span className={missing ? "warn" : ""}>
                  {missing
                    ? money(a.n) + " · Falta moneda"
                    : units(a) + (a.planned ? " · Previsto" : "")}
                </span>
              </div>
              <details open={active.length === 1 || (!!s.created && missing)}>
                <summary>
                  {missing ? "Confirmar moneda" : a.zone} · {a.note}
                  <SquarePen />
                </summary>
                <label>
                  Tipo de registro
                  <select
                    value={a.t}
                    onChange={(e) => {
                      const t = e.target.value as Kind;
                      update({
                        ...row(t, t === "Tarea" ? 1 : a.n, a.note),
                        id: a.id,
                        d: a.d,
                        zone: a.zone,
                        currency: "",
                      });
                    }}
                  >
                    {types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <Fields a={a} change={update} />
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("¿Rechazar esta propuesta?"))
                      set({ rejected: [...data.rejected, a.id] });
                  }}
                >
                  Rechazar registro
                </button>
              </details>
            </div>
          );
        })}
        {(err || problem) && <p className="warn">{err || problem}</p>}
        {active.length ? (
          <>
            <p>
              Solo se guardarán los seleccionados. Lo demás queda pendiente.
            </p>
            <button
              className="primary w-full"
              disabled={!selected.length || !!problem || !graph || busy}
              onClick={approve}
            >
              <Check />
              Aprobar {selected.length}{" "}
              {selected.length === 1 ? "registro" : "registros"}
            </button>
          </>
        ) : (
          <div className="actions flex-wrap mt-5">
            <button className="primary" onClick={() => go(8)}>
              Ver métricas
            </button>
            <button className="secondary" onClick={() => go(7)}>
              Simular escenario
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
function Entries({
  rows,
  detail,
  limit = 1000,
}: {
  rows: Row[];
  detail: (r: Row) => void;
  limit?: number;
}) {
  return (
    <div>
      {!rows.length && <p>No hay registros para esta selección.</p>}
      {[...rows]
        .reverse()
        .sort((a, b) => b.d.localeCompare(a.d))
        .slice(0, limit)
        .map((a) => (
          <button key={a.id} className="entry" onClick={() => detail(a)}>
            <div className="grow">
              <b>
                {a.t}　<span className="normal">{a.note}</span>
              </b>
              <p>
                {short(a.d)} · {a.zone} {a.planned ? " · Previsto" : ""}
              </p>
            </div>
            <b className={a.t === "Gasto" ? "expense" : ""}>{units(a)}</b>
            <ChevronRight />
          </button>
        ))}
    </div>
  );
}
function CashGraph({
  rows,
  currency,
  open,
}: {
  rows: Row[];
  currency: string;
  open?: () => void;
}) {
  const data = Array.from({ length: 8 }, (_, j) => {
    const month = period(j - 5);
    const a = rows.filter(
      (r) => r.currency === currency && r.d.slice(0, 7) <= month,
    );
    return {
      name: monthLabel(j - 5),
      real: j <= 5 ? balance(a, currency) : undefined,
      forecast:
        j >= 5 ? (currency === "ARS" ? initial : 0) + net(a) : undefined,
    };
  });
  return (
    <article>
      <div className="line">
        <h2>Saldo de caja</h2>
        {open ? (
          <button className="link" onClick={open}>
            Ver caja <ArrowRight />
          </button>
        ) : (
          <span className="pill">{currency}</span>
        )}
      </div>
      <div className="legend">
        <span>━━　Realizado</span>
        <span>┄┄　Proyectado</span>
        <span>{currency} · miles</span>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 12, right: 16, left: -12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#79bb88" stopOpacity=".4" />
                <stop offset="100%" stopColor="#79bb88" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 5" />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={false}
              interval={0}
            />
            <YAxis
              tickFormatter={(v) => fmt(v / 1000)}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip formatter={(v) => money(Number(v))} />
            <Area
              type="linear"
              dataKey="real"
              name="Realizado"
              stroke="#1b7759"
              strokeWidth={3}
              fill="url(#fade)"
              dot={{ r: 4, fill: "#fff" }}
              isAnimationActive={false}
            />
            <Area
              dataKey="forecast"
              name="Previsto"
              stroke="#bb802a"
              strokeDasharray="6 5"
              fill="#fbf4df"
              strokeWidth={3}
              dot
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="line split">
        <span>
          Proyección a {monthLabel(2)} {period(2).slice(0, 4)}
        </span>
        <b>{money(data[7].forecast!)}</b>
      </div>
    </article>
  );
}
function download(rows: Row[]) {
  const lines = rows.map((a) =>
    [
      a.d,
      a.t,
      a.note,
      a.zone,
      livestock(a.t) || ["Sanidad", "Pesaje"].includes(a.t) ? a.cat : "",
      a.t === "Tarea" ? "" : String(a.n).replace(".", ","),
      a.currency,
      a.planned
        ? "Previsto"
        : a.t === "Tarea"
          ? a.done
            ? "Completa"
            : "Pendiente"
          : "Registrado",
    ]
      .map(
        (x) =>
          '"' +
          (/^[=+@\\-]/.test(x.trim()) ? "'" : "") +
          x.replaceAll('"', '""') +
          '"',
      )
      .join(";"),
  );
  const a = document.createElement("a");
  a.download = "historial.csv";
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeffFecha;Evento;Detalle;Sector;Categoría;Cantidad;Moneda;Estado\n" +
          lines.join("\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Records({
  page,
  detail,
  add,
}: {
  page: number;
  detail: (a: Row) => void;
  add: (t: Kind) => void;
}) {
  const { rows, set } = useData(),
    [query, Q] = useState(""),
    [currency, C] = useState("ARS"),
    [zone, Z] = useState("General");
  const filtered = rows.filter((r) =>
    page === 2
      ? livestock(r.t) || r.t === "Pesaje"
      : page === 3
        ? r.t === "Sanidad"
        : page === 4
          ? zone === "General"
            ? r.t === "Lluvia"
            : r.zone === zone
          : page === 5
            ? r.t === "Tarea"
            : page === 6
              ? r.currency === currency
              : true,
  );
  const actual = filtered.filter((r) => !r.planned);
  const result = filtered.filter((r) =>
    [r.note, r.cat, r.zone, r.t, r.d]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const b = stock(rows);
  const change = (r: Row) => {
    if (
      r.planned &&
      r.d > date &&
      !confirm(
        "¿Confirmar que este movimiento se realizó el " + short(date) + "?",
      )
    )
      return;
    set({
      rows: rows.map((a) =>
        a.id !== r.id
          ? a
          : r.planned
            ? { ...a, d: date, planned: false }
            : { ...a, done: !a.done },
      ),
    });
  };
  return (
    <>
      {page === 2 && (
        <div className="cols">
          <article>
            <h2>{count(rows)} cabezas</h2>
            {cats.map((c) => (
              <div className="bar" key={c}>
                <span>{c}</span>
                <div>
                  <div
                    style={{ width: (100 * b[c]) / (count(rows) || 1) + "%" }}
                  />
                </div>
                <b>{b[c]}</b>
              </div>
            ))}
          </article>
          <article>
            <h2>Inventario inicial</h2>
            <p>
              Registrá el stock de cada categoría una sola vez. Las bajas y
              ventas se validan contra las existencias.
            </p>
            {cats.every((cat) =>
              rows.some((r) => r.t === "Stock inicial" && r.cat === cat),
            ) ? (
              <p className="tip">
                Stock inicial cargado en todas las categorías.
              </p>
            ) : (
              <button className="link" onClick={() => add("Stock inicial")}>
                Cargar stock inicial
              </button>
            )}
            <button className="link" onClick={() => add("Pesaje")}>
              Registrar peso <Plus />
            </button>
          </article>
        </div>
      )}
      {page === 4 && (
        <div className="cols">
          <article>
            <h2>Plano de sectores · 300 ha</h2>
            <p>Esquema ficticio. Elegí un sector para filtrar el historial.</p>
            <div className="map">
              {zones.slice(1).map((z, i) => (
                <button
                  key={z}
                  className={zone === z ? "picked" : ""}
                  onClick={() => Z(z)}
                >
                  {z}
                  <br />
                  {[100, 70, 60, 65, 5][i]} ha
                </button>
              ))}
            </div>
            <button className="link mt-4" onClick={() => Z("General")}>
              Ver todas las lluvias
            </button>
          </article>
          <article>
            <h2>Lluvia acumulada</h2>
            <p>
              {monthLabel()} · {fmt(rainfall(rows))} mm
            </p>
            {Array.from({ length: 6 }, (_, i) => monthLabel(i - 5)).map(
              (m, i) => {
                const v = total(
                  rows.filter(
                    (a) => a.t === "Lluvia" && a.d.startsWith(period(i - 5)),
                  ),
                );
                return (
                  <div key={m} className="bar rain">
                    <span>{m}</span>
                    <div>
                      <div style={{ width: Math.min(100, v / 1.5) + "%" }} />
                    </div>
                    {fmt(v)} mm
                  </div>
                );
              },
            )}
          </article>
        </div>
      )}
      {page === 6 && (
        <>
          <div className="tabs">
            {["ARS", "USD"].map((c) => (
              <button
                key={c}
                className={currency === c ? "on" : ""}
                onClick={() => C(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="cols">
            <CashGraph rows={rows} currency={currency} />
            <article>
              <h2>Acumulado · {currency}</h2>
              {[
                ["Saldo inicial", currency === "ARS" ? initial : 0],
                ["Entradas", total(actual.filter((r) => r.t === "Ingreso"))],
                ["Salidas", total(actual.filter((r) => r.t === "Gasto"))],
                ["Disponible", balance(rows, currency)],
                ["Compromisos netos", net(filtered) - net(actual)],
              ].map(([label, n]) => (
                <div className="line split" key={label}>
                  {label}
                  <b>{money(+n)}</b>
                </div>
              ))}
            </article>
          </div>
          {filtered
            .filter((a) => a.planned)
            .map((r) => (
              <article className="line" key={r.id}>
                <div>
                  {r.note} · {r.t} {money(r.n)}
                  <p>Previsto · {short(r.d)}</p>
                </div>
                <button className="link" onClick={() => change(r)}>
                  Marcar realizado
                </button>
              </article>
            ))}
        </>
      )}
      <article>
        <div className="line">
          <h2>
            {page === 4
              ? zone === "General"
                ? "Lluvias"
                : zone
              : page === 5
                ? "Seguimiento"
                : "Registros"}{" "}
            · {result.length}
          </h2>
          {page === 9 && (
            <button className="link" onClick={() => download(result)}>
              <Download />
              CSV
            </button>
          )}
          <input
            className="search"
            placeholder="Buscar…"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
        {page === 5 ? (
          result.map((r) => (
            <button key={r.id} className="entry" onClick={() => change(r)}>
              <span className="stamp">
                {r.done ? <Check /> : <ListChecks />}
              </span>
              <div className={r.done ? "line-through" : ""}>
                {r.note}
                <p>
                  {r.zone} · {short(r.d)}
                </p>
              </div>
              <span className="pill end">{units(r)}</span>
            </button>
          ))
        ) : (
          <Entries rows={result} detail={detail} />
        )}
      </article>
    </>
  );
}

const sliders: [keyof Scenario, string, number, number, number, string][] = [
  ["cows", "Vientres en servicio", 20, 120, 1, ""],
  ["rate", "Tasa de destete", 40, 100, 1, "%"],
  ["weight", "Peso al destete", 100, 260, 5, " kg"],
  ["keep", "Crías retenidas", 0, 50, 1, ""],
  ["price", "Precio de venta", 1, 5, 0.05, " USD/kg"],
  ["cost", "Costo por vientre", 80, 350, 5, " USD"],
  ["land", "Superficie alquilada", 0, 240, 5, " ha"],
  ["rent", "Alquiler por ha", 20, 250, 5, " USD"],
];
function Simulator({ notify }: { notify: Notify }) {
  const { saved, set } = useData(),
    [s, U] = useState({ ...base, cows: 74, rate: 85, keep: 12, land: 80 }),
    [preset, P] = useState("Crecimiento");
  const scenarios: Record<string, Scenario> = {
    Base: base,
    Crecimiento: { ...base, cows: 74, rate: 85, keep: 12, land: 80 },
    Adverso: { ...base, price: 2.55, rate: 65, cost: 215, weight: 150 },
    Favorable: { ...base, price: 3.4, rate: 90, weight: 180 },
  };
  const out = simulate(s),
    ref = simulate(base),
    diff = out.margin - ref.margin;
  const usd = (v: number) => "USD " + fmt(Math.round(v));
  function save() {
    set({ saved: [...saved, s] });
    notify("Escenario guardado para comparar");
  }
  return (
    <>
      <div className="tabs">
        {Object.keys(scenarios).map((k) => (
          <button
            key={k}
            className={preset === k ? "on" : ""}
            onClick={() => {
              P(k);
              U(scenarios[k]);
            }}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="cols sim">
        <article>
          <div className="line">
            <h2>Supuestos anuales</h2>
            <button
              className="link"
              onClick={() => {
                U(base);
                P("Base");
              }}
            >
              <RotateCcw />
              Base
            </button>
          </div>
          <p>300 ha totales · Valores en USD</p>
          {sliders.map(([k, label, min, max, step, u]) => (
            <label key={k} className="slider">
              <div className="line">
                {label}
                <b>
                  {fmt(s[k])}
                  {u}
                </b>
              </div>
              <input
                type="range"
                min={min}
                max={k === "keep" ? Math.min(max, out.births) : max}
                step={step}
                value={s[k]}
                onChange={(e) => {
                  const a = { ...s, [k]: +e.target.value };
                  a.keep = Math.min(a.keep, simulate(a).births);
                  U(a);
                  P("Personalizado");
                }}
              />
            </label>
          ))}
        </article>
        <div>
          <article className="result">
            <small>MARGEN DIRECTO ANUAL</small>
            <h1>{usd(out.margin)}</h1>
            <p>
              {diff > 0 ? "+" : ""}
              {usd(diff)} frente al escenario base
            </p>
            <div className="line">
              <div>
                Destetados<b>{out.births} crías</b>
              </div>
              <div>
                Vendidos<b>{fmt(out.kg)} kg</b>
              </div>
              <div>
                Uso propio<b>{out.area} ha</b>
              </div>
            </div>
          </article>
          <article>
            <h2>Cómo se calcula</h2>
            {[
              ["Venta de " + out.sold + " crías", out.revenue],
              ["Alquiler de " + s.land + " ha", out.rent],
              ["Costos de cría", -out.expenses],
              ["Margen por ha total", out.margin / 300],
            ].map(([l, v]) => (
              <div key={l} className="line split">
                {l}
                <b>{usd(+v)}</b>
              </div>
            ))}
            <p className="tip">
              {out.breakEven !== null
                ? "Precio para cubrir la cría sin alquileres: USD " +
                  fmt(out.breakEven) +
                  "/kg."
                : "Sin kilos vendidos no hay precio de equilibrio."}{" "}
              Carga orientativa de {fmt(s.cows / out.area)} vientres por ha
              propia.
            </p>
            <button
              className="primary w-full"
              onClick={save}
              disabled={saved.some(
                (v) => JSON.stringify(s) === JSON.stringify(v),
              )}
            >
              <Plus />
              Guardar escenario
            </button>
          </article>
        </div>
      </div>
      <Liquidity s={s} />
      <article>
        <h2>Sensibilidad del margen al precio de venta</h2>
        <div className="compare">
          {[-15, 0, 15].map((v) => (
            <div key={v}>
              <p>
                {v === 0 ? "Precio elegido" : v + "%"} · USD{" "}
                {fmt(s.price * (1 + v / 100))}/kg
              </p>
              <h2>
                {usd(simulate({ ...s, price: s.price * (1 + v / 100) }).margin)}
              </h2>
            </div>
          ))}
        </div>
        <p>
          Se redondean los destetes al entero más cercano y se descuentan las
          crías retenidas. El margen suma ventas y alquileres y resta los costos
          por vientre. No incluye inversión, valorización del rodeo, impuestos
          ni gastos fijos. Verificá disponibilidad de pasto antes de aumentar la
          carga. Esta simulación no modifica la caja.
        </p>
      </article>
      {saved.length > 0 && (
        <article>
          <h2>Comparar escenarios guardados</h2>
          {saved.map((a, i) => (
            <div className="entry" key={i}>
              <button
                className="grow"
                onClick={() => {
                  U(a);
                  P("Guardado");
                  window.scrollTo(0, 0);
                }}
              >
                <b>
                  {usd(simulate(a).margin)} · {a.cows} vientres
                </b>
                <p>
                  {a.rate}% destete · {a.land} ha alquiladas · USD {a.price}/kg
                </p>
              </button>
              <button
                className="link"
                onClick={() => set({ saved: saved.filter((_, j) => j !== i) })}
              >
                Quitar
              </button>
            </div>
          ))}
        </article>
      )}
    </>
  );
}
function Liquidity({ s }: { s: Scenario }) {
  const [start, V] = useState(2000),
    [sale, M] = useState(5);
  const o = simulate(s);
  const values = months.map((m, i) => ({
    name: m,
    saldo: Math.round(
      start +
        (i >= sale ? o.revenue : 0) +
        (i >= 8 ? o.rent : 0) -
        (o.expenses * (i + 1)) / 12,
    ),
  }));
  const min = values.reduce((a, b) => (a.saldo < b.saldo ? a : b));
  return (
    <article>
      <h2>¿Alcanza la caja hasta la venta?</h2>
      <p>
        Proyección hipotética en USD. Costos distribuidos por mes y alquiler
        cobrado en septiembre.
      </p>
      <div className="fields">
        <label>
          Saldo inicial · USD
          <input
            type="number"
            value={start || ""}
            onChange={(e) => V(+e.target.value)}
          />
        </label>
        <label>
          Mes de cobro de la venta
          <select value={sale} onChange={(e) => M(+e.target.value)}>
            {months.map((m, i) => (
              <option value={i} key={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={values}
            margin={{ top: 8, right: 14, left: 0, bottom: 0 }}
          >
            <XAxis dataKey="name" tickLine={false} />
            <YAxis tickFormatter={(v) => fmt(v / 1000) + "k"} width={46} />
            <Tooltip formatter={(v) => "USD " + fmt(Number(v))} />
            <Area
              dataKey="saldo"
              name="Caja"
              stroke="#1b7759"
              strokeWidth={3}
              fill="#e2f2dd"
              dot
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="tip">
        Saldo mínimo al cierre de mes · {min.name} · USD {fmt(min.saldo)}.{" "}
        {min.saldo < 0
          ? "El escenario necesita cubrir un faltante de USD " +
            fmt(-min.saldo) +
            " antes de los cobros."
          : "Todos los meses cierran con saldo no negativo."}
      </p>
    </article>
  );
}
function Metrics({ go }: { go: (i: number) => void }) {
  const d = useData(),
    final = d.rows.filter((r) => r.id.startsWith("parte-")),
    original = d.reports.flatMap((s) => s.proposals);
  const corrected = final.filter(
    (r) =>
      JSON.stringify(original.find((a) => a.id === r.id)) !== JSON.stringify(r),
  );
  return (
    <>
      <div className="kpis">
        {[
          ["Aprobados", final.length],
          ["Con corrección", corrected.length],
          ["Rechazados", d.rejected.length],
          ["Pendientes", d.drafts.filter((r) => isPending(d, r)).length],
        ].map(([k, v]) => (
          <article key={k} className="metric">
            <p>{k}</p>
            <strong>{v}</strong>
          </article>
        ))}
      </div>
      <article>
        <h2>Auditoría por propuesta</h2>
        <p className="tip">
          {final.length
            ? fmt((100 * corrected.length) / final.length) +
              "% de los registros aprobados requirieron correcciones."
            : "Aprobá el primer registro para medir la tasa de corrección."}
          　{final.length + d.rejected.length} de {original.length} resueltos.
        </p>
        <p>
          Comparamos los valores originales de cada parte con lo que aprobaste.
          La tasa de corrección mide tu intervención, no la precisión de un
          modelo.
        </p>
        {original.map((r) => {
          const a = final.find((v) => v.id === r.id),
            c = corrected.includes(a!);
          return (
            <button
              key={r.id}
              className="entry"
              onClick={() => go(+r.id.split("-")[1])}
            >
              <div className="grow">
                <b>
                  {r.t} · {r.note}
                </b>
                <p>
                  {c
                    ? Object.keys(r)
                        .filter((k) => r[k as keyof Row] !== a![k as keyof Row])
                        .map(
                          (k) =>
                            String(r[k as keyof Row] || "Sin dato") +
                            " → " +
                            a![k as keyof Row],
                        )
                        .join(" · ")
                    : units(r)}
                </p>
              </div>
              <span className="pill">
                {a
                  ? c
                    ? "Corregido"
                    : "Aprobado"
                  : d.rejected.includes(r.id)
                    ? "Rechazado"
                    : "Pendiente"}
              </span>
            </button>
          );
        })}
      </article>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  if (connected) {
    const key = location.hash.startsWith("#acceso=")
      ? location.hash.slice(8)
      : "";
    if (key) history.replaceState(null, "", location.pathname);
    try {
      const state = await api("state", undefined, key);
      revision = state.revision;
      useData.setState(state.data);
    } catch {
      root.render(<PrivateAccess />);
      return;
    }
  }
  root.render(<App />);
}
void boot();
