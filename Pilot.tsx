import { useEffect, useState } from "react";
import { Send, Link2, RefreshCw } from "lucide-react";
import { api, connected } from "./workspace";
import type { Row } from "./model";
export function PrivateAccess() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  async function request() {
    setError("");
    try {
      const response = await fetch("/api/login/request", { method: "POST" });
      if (response.status === 401 || response.status === 404) {
        setError(
          "Esta versión del servidor todavía no admite códigos. Guardá los cambios y reiniciá el piloto desde Windows.",
        );
        return;
      }
      if (!response.ok) throw Error();
      const { code } = await response.json();
      setCode(code);
    } catch {
      setError(
        "No se pudo solicitar acceso. Volvé a intentarlo en dos minutos.",
      );
    }
  }
  useEffect(() => {
    if (!code) return;
    const timer = setInterval(async () => {
      try {
        const r = await fetch("/api/login/redeem", {
          method: "POST",
          headers: { "X-Request-Code": code },
        });
        if (r.status === 202) return;
        if (r.status === 204) return location.reload();
        throw Error();
      } catch {
        setCode("");
        setError("La solicitud venció o se interrumpió. Pedí otro código.");
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [code]);
  return (
    <article className="mx-auto mt-16 max-w-md">
      <small>Gestión Rural · Piloto</small>
      <h2>Acceso privado</h2>
      <p>
        Abrí «Abrir piloto.cmd» en esta PC. Si la página sigue bloqueada, podés
        autorizar el navegador desde Windows.
      </p>
      {code ? (
        <>
          <strong className="text-2xl tracking-wider">{code}</strong>
          <p>
            Ejecutá «Autorizar navegador.cmd» en la carpeta del proyecto e
            ingresá este código en los próximos dos minutos.
          </p>
          <p>Usá solo el código que ves en tu propia pantalla.</p>
        </>
      ) : (
        <button className="primary" onClick={request}>
          Solicitar código
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export type Incoming = {
  preparation?: "pending" | "processing" | "attention" | "ready" | "failed";
  engine?: string;
  analysis?: {
    source?: string;
    text: string;
    raw: string;
    ref: string;
    ms: number;
    proposals: Row[];
    warnings: string[];
  } | null;
  id: string;
  kind: string;
  media: string | null;
  body: string;
  sent_at: string;
};
type Status = {
  engine?: string;
  receipts?: boolean;
  state: string;
  name?: string;
  messages: Incoming[];
  senders: string[];
};
export function useInbox(examples: Incoming[], reports: number) {
  const [status, S] = useState<Status>();
  const [error, E] = useState("");
  const reload = async () => {
    if (!connected) return;
    try {
      S(await api("inbox"));
      E("");
    } catch (e) {
      E((e as Error).message);
    }
  };
  useEffect(() => {
    if (!connected) return;
    void reload();
    const i = setInterval(reload, 8000);
    return () => clearInterval(i);
  }, [reports]);
  return {
    status: connected
      ? status
      : { messages: examples, senders: [], state: "Mensajes de ejemplo" },
    error,
    reload,
  };
}
export function InboxPanel({
  open,
  inbox,
  dismiss,
}: {
  open: (m: Incoming) => void;
  inbox: ReturnType<typeof useInbox>;
  dismiss: (id: string) => void;
}) {
  const { status, reload } = inbox;
  const [error, E] = useState(""),
    [url, U] = useState(""),
    [show, H] = useState(false),
    [token, T] = useState("");
  async function action(fn: () => Promise<unknown>) {
    try {
      E("");
      await fn();
      await reload();
    } catch (e) {
      E((e as Error).message);
    }
  }
  return (
    <article id="bandeja">
      <div className="line">
        <h2 className="flex items-center gap-2">
          <Send /> Telegram · {status?.messages.length || 0} en bandeja
        </h2>
        {connected ? (
          <button className="link" onClick={() => H(!show)}>
            {show
              ? "Cerrar ajustes"
              : status?.name
                ? "Administrar bot"
                : "Conectar bot"}
          </button>
        ) : (
          <span className="pill">Mensajes de ejemplo</span>
        )}
      </div>
      {connected && (
        <div className="line">
          <p>
            {status?.name ? "@" + status.name + " · " : ""}
            {status?.state} ·{" "}
            {status?.senders.length === 1
              ? "1 chat vinculado"
              : (status?.senders.length || 0) + " chats vinculados"}
          </p>
          <button
            className="link"
            aria-label="Actualizar bandeja"
            onClick={reload}
          >
            <RefreshCw />
          </button>
        </div>
      )}
      {inbox.error && <p className="warn">{inbox.error}</p>}
      {error && <p className="warn">{error}</p>}
      {status?.messages.length === 0 && (
        <p>
          La bandeja está al día. Los partes que abriste quedan en Revisión.
        </p>
      )}
      {status?.engine && (
        <p>
          Procesamiento automático ·{" "}
          {status.engine === "local" ? "En esta PC" : "OpenAI"} ·{" "}
          {status.receipts
            ? "Acuse de recibo activo"
            : "Sin respuesta automática"}
        </p>
      )}
      {connected && show && (
        <div className="draft">
          <p>
            {status?.name
              ? "Para volver a conectar el bot, buscá su token en "
              : "Usá el token de tu bot exclusivo de "}
            <a
              className="underline"
              href="https://t.me/BotFather"
              target="_blank"
              rel="noreferrer"
            >
              @BotFather
            </a>{" "}
            con /mybots. El token se usa en esta PC hasta cerrar el servidor.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                await api("bot", { token: token.trim() });
                T("");
                U("");
              });
            }}
          >
            <label>
              Token privado
              <input
                type="password"
                autoComplete="off"
                required
                value={token}
                onChange={(e) => T(e.target.value)}
              />
            </label>
            <button className="primary mt-3">Conectar por esta sesión</button>
          </form>
          {status?.name && (
            <>
              <p>
                Generá un enlace para cada persona autorizada. Abrilo en
                Telegram y tocá Iniciar. Dura diez minutos y se usa una sola
                vez.
              </p>
              <button
                className="link"
                onClick={() =>
                  action(async () => U((await api("pair", {})).url))
                }
              >
                <Link2 />
                Crear enlace privado
              </button>
              {url && (
                <p style={{ overflowWrap: "anywhere" }}>
                  <a href={url} target="_blank" rel="noreferrer">
                    {url}
                  </a>
                </p>
              )}
              {status.senders.map((chat) => (
                <div key={chat} className="line split">
                  Chat terminado en {chat.slice(-4)}
                  <button
                    className="danger"
                    onClick={() => action(() => api("revoke", { chat }))}
                  >
                    Desvincular
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
      {status?.messages.map((m) => {
        const busy =
          m.preparation === "pending" || m.preparation === "processing";
        const label =
          m.kind === "Aviso"
            ? "Formato no admitido"
            : m.preparation
              ? {
                  pending: "En espera",
                  processing: "Procesando",
                  ready: "Pendiente de revisión",
                  attention: "Requiere atención",
                  failed: "Lectura manual",
                }[m.preparation]
              : "Recibido";
        return (
          <div className="line split inbox-item" key={m.id}>
            <div style={{ overflowWrap: "anywhere", minWidth: 0 }}>
              <div className="flex items-center flex-wrap gap-2">
                <b>{m.kind}</b>{" "}
                {connected && m.analysis?.source && (
                  <span className="text-xs">{m.analysis.source}</span>
                )}
                <span
                  className="pill"
                  data-state={m.kind === "Aviso" ? "failed" : m.preparation}
                >
                  {label}
                </span>
                <span className="text-xs">
                  {new Date(m.sent_at).toLocaleString("es-AR")}
                </span>
              </div>
              <p>{(m.analysis?.text || m.body).slice(0, 200)}</p>
              {m.analysis && (
                <div className="flex flex-wrap gap-2">
                  {m.analysis.proposals.slice(0, 5).map((r, i) => (
                    <span className="text-xs font-semibold" key={i}>
                      {r.t} {r.t === "Tarea" ? "" : r.n.toLocaleString("es-AR")}{" "}
                      {r.currency}
                    </span>
                  ))}
                  {m.analysis.proposals.length > 5 && (
                    <span>+{m.analysis.proposals.length - 5}</span>
                  )}
                </div>
              )}
              {m.preparation === "failed" && (
                <p>
                  No se pudo interpretar el original. Podés completar el texto a
                  mano.
                </p>
              )}
            </div>
            <div className="actions">
              {m.kind !== "Aviso" && !busy && (
                <button className="primary" onClick={() => open(m)}>
                  {m.analysis
                    ? "Revisar parte"
                    : m.preparation === "failed"
                      ? "Completar"
                      : "Procesar"}
                </button>
              )}
              <button
                className="link"
                onClick={() => {
                  if (confirm("¿Archivar sin registrar?"))
                    connected
                      ? void action(() => api("dismiss", { id: m.id }))
                      : dismiss(m.id);
                }}
              >
                Archivar
              </button>
            </div>
          </div>
        );
      })}
    </article>
  );
}
