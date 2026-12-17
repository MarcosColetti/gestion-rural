import { useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  ChevronRight,
  CloudRain,
  FileImage,
  LandPlot,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Send,
  SlidersHorizontal,
  Tags,
  Wallet,
  CheckCheck,
} from "lucide-react";
import { fmt, type Row } from "./model";
import type { Report } from "./extract";
import "./project.css";

const peaks = [
  33, 30, 25, 29, 30, 30, 29, 24, 25, 29, 21, 23, 25, 28, 24, 26, 21, 22, 4, 3,
  0, 0, 0, 0, 0, 24, 31, 29, 28, 24, 21, 24, 23, 22, 22, 25, 21, 19, 3, 1, 23,
  32, 29, 31, 25, 22, 22, 25, 28, 24, 27, 26, 29, 22, 25, 22, 24, 25, 26, 23, 9,
  0, 0, 0, 0, 0,
];
function Voice() {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  return (
    <div className="case-voice">
      <audio
        ref={ref}
        src="./parte.wav"
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onEnded={() => setTime(0)}
      />
      <button
        aria-label={playing ? "Pausar audio" : "Escuchar parte"}
        onClick={() => {
          const a = ref.current!;
          if (playing) a.pause();
          else void a.play();
        }}
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <div className="case-wave" aria-hidden="true">
        {peaks.map((h, i) => (
          <i
            key={i}
            style={{
              height: Math.max(3, h),
              opacity: time === 0 || time / 9.687 > i / peaks.length ? 1 : 0.32,
            }}
          />
        ))}
      </div>
      <span>0:{String(time ? Math.floor(time) : 10).padStart(2, "0")}</span>
    </div>
  );
}
export function Project({
  samples,
  rows,
  rejected,
  go,
  review,
  start,
}: {
  samples: Report[];
  rows: Row[];
  rejected: string[];
  go: (page: number) => void;
  review: (id: number) => void;
  start: () => void;
}) {
  const [index, choose] = useState(0);
  const s = samples[index];
  const pending = s.proposals.filter(
    (r) => !rejected.includes(r.id) && !rows.some((x) => x.id === r.id),
  ).length;
  return (
    <div className="case">
      <div className="case-top">
        <div className="case-brand">
          <span>
            <AudioLines />
          </span>
          Gestión rural
        </div>
        <button className="link" onClick={() => go(0)}>
          Abrir plataforma <ArrowRight />
        </button>
      </div>
      <div className="case-cover">
        <div className="case-copy">
          <small>
            <i /> En implementación
          </small>
          <h1>Del parte de campo a la decisión financiera</h1>
          <p>
            Un sistema a medida para un establecimiento ganadero. Convierte
            mensajes del campo en registros de producción y caja que el
            responsable puede verificar antes de aprobar.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => go(0)}>
              Explorar el campo <ArrowRight />
            </button>
            <button className="secondary" onClick={() => go(7)}>
              <SlidersHorizontal /> Simular una campaña
            </button>
          </div>
        </div>
      </div>
      <div className="case-intro">
        <div>
          <small>Recorrido interactivo</small>
          <h2>Revisá un parte de campo</h2>
        </div>
        <p>
          Datos ficticios · Sin registro · Cambios guardados en este navegador
        </p>
      </div>
      <div className="case-work">
        <section className="case-in">
          <div className="case-label">
            <span>01</span> Parte recibido <Send />
          </div>
          <div className="case-tabs">
            {[Mic, FileImage, MessageSquare].map((Icon, i) => (
              <button
                key={i}
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                <Icon />
                {["Audio", "Planilla", "Texto"][i]}
              </button>
            ))}
          </div>
          <div className="case-message">
            {index === 0 && <Voice />}
            {index === 1 ? (
              <table>
                <caption>Planilla sanitaria · Potrero 1</caption>
                <thead>
                  <tr>
                    <th>Categoría</th>
                    <th>Cabezas</th>
                    <th>Producto</th>
                    <th>Dosis</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Vacas</td>
                    <td>28</td>
                    <td>B</td>
                    <td>2 ml</td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p>{s.text}</p>
            )}
            <div className="case-ack">
              <CheckCheck />{" "}
              {index === 0
                ? "Transcripción de audio sintético"
                : "Ejemplo de campo"}
            </div>
          </div>
          <button className="link" onClick={start}>
            Cargar mi propio parte <ArrowRight />
          </button>
        </section>
        <section className="case-out">
          <div className="case-label">
            <span>02</span> Control del responsable
          </div>
          {s.proposals.map((r) => {
            const a = rows.find((x) => x.id === r.id);
            const Icon =
              r.t === "Lluvia"
                ? CloudRain
                : r.t === "Gasto" || r.t === "Ingreso"
                  ? Wallet
                  : r.t === "Tarea"
                    ? LandPlot
                    : Tags;
            return (
              <div className="case-event" key={r.id}>
                <span className="stamp">
                  <Icon />
                </span>
                <div>
                  <b>{a?.t ?? r.t}</b>
                  <p>
                    {a
                      ? "Aprobado"
                      : rejected.includes(r.id)
                        ? "Rechazado"
                        : r.t === "Gasto" && !r.currency
                          ? "Confirmar moneda"
                          : r.zone}
                  </p>
                </div>
                <strong>
                  {(a ?? r).t === "Tarea"
                    ? a?.done
                      ? "Hecha"
                      : "Revisar"
                    : ((a ?? r).currency || "") +
                      " " +
                      fmt(a?.n ?? r.n) +
                      ((a ?? r).t === "Lluvia"
                        ? " mm"
                        : (a ?? r).t === "Pesaje"
                          ? " kg"
                          : (a ?? r).t === "Gasto" || (a ?? r).t === "Ingreso"
                            ? ""
                            : " cab.")}
                </strong>
              </div>
            );
          })}
          <button className="primary" onClick={() => review(index)}>
            {pending ? "Revisar propuestas" : "Ver decisiones"} <ChevronRight />
          </button>
        </section>
      </div>
      <div className="case-bottom">
        <div>
          <small>03 · Decisiones</small>
          <h2>¿Conviene vender o retener?</h2>
          <p>
            Modificá el precio por kilo, la tasa de destete y el mes de cobro.
            Compará el margen y el efectivo necesario hasta la venta.
          </p>
          <button className="link" onClick={() => go(7)}>
            Comparar escenarios <ArrowRight />
          </button>
        </div>
        <div>
          <small>Implementación técnica</small>
          <h2>Cómo funciona el piloto</h2>
          <p>
            Telegram recibe los partes. OpenAI transcribe los audios e
            interpreta fotos y texto. LangGraph coordina la revisión y
            PostgreSQL conserva los originales y las decisiones.
          </p>
          <p>
            La versión pública usa ejemplos ficticios. Las cargas propias se
            procesan con Whisper, Tesseract y reglas locales, sin conectarse al
            bot ni al establecimiento.
          </p>
          <div className="case-tech">
            {[
              "React",
              "TypeScript",
              "Node.js",
              "OpenAI API",
              "LangGraph",
              "PostgreSQL",
              "Railway",
            ].map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
