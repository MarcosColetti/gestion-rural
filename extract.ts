import { cats, date, zones, row, cash, type Row, type Kind } from "./model.ts";
export type Report = {
  type: string;
  source: string;
  label: string;
  text: string;
  raw?: string;
  proposals: Row[];
  created?: string;
  media?: string;
  inbox?: string;
  warnings?: string[];
  ms?: number;
};
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const training: Partial<Record<Kind, string[]>> = {
  Nacimiento: [
    "nacieron cuatro terneros",
    "nacio una ternera",
    "parieron dos vacas",
    "hubo nacimientos",
    "paricion de crias",
    "pario la vaca",
    "dos nacidos",
  ],
  Lluvia: [
    "llovio",
    "llovieron milimetros",
    "cayeron milimetros",
    "precipitaciones",
    "lluvia",
    "pluviometro mm",
    "milimetros de agua",
    "mm",
  ],
  Gasto: [
    "pagamos pesos",
    "pague por insumos",
    "gasto en combustible",
    "compramos alimento",
    "compre bolsas",
    "gastamos en medicamentos",
    "pago del arreglo",
    "abone el flete",
    "egreso",
  ],
  Ingreso: [
    "cobramos pesos",
    "ingreso por alquiler",
    "cobre del pastoreo",
    "recibimos el pago",
    "entraron dolares",
    "alquiler cobrado",
    "cobro",
  ],
  Venta: [
    "vendimos vacas",
    "venta de animales",
    "vendi terneros",
    "se vendieron",
    "salieron vendidos",
  ],
  Compra: [
    "compramos animales",
    "compre vacas",
    "compra de novillos",
    "adquirimos terneros",
    "ingresaron toros",
    "llegaron vaquillonas",
  ],
  Baja: [
    "murio una vaca",
    "murieron terneros",
    "muerte",
    "baja animal",
    "perdimos dos terneros",
    "se nos murieron",
  ],
  Sanidad: [
    "vacunamos vacas",
    "vacune terneros",
    "vacunacion",
    "se vacunaron",
    "sanidad",
    "aplicamos dosis",
    "desparasitamos",
    "vacunadas",
    "tratamiento sanitario",
    "producto dosis ml",
  ],
  Tarea: [
    "revisar alambrado",
    "hay que arreglar el molino",
    "reparar bebedero",
    "pendiente cambiar alambre",
    "controlar",
    "hay que hacer",
    "tarea",
    "se rompio",
  ],
  Pesaje: [
    "pesaje kg",
    "pesamos terneros",
    "peso promedio kilos",
    "peso medio al destete",
  ],
};
// Classifier based on cosine similarity of word + character features.
function features(text: string) {
  const v = new Map<string, number>();
  for (const w of plain(text).match(/[a-z]+/g) || []) {
    if (
      /^(un|una|para|que|por|con|del|mil|hoy|ayer|de|se|el|la|en|al|los|las|y|a|dos|tres|cuatro|cinco|potrero|norte|sur|vacas?|toros?|terner[oa]s?|vaquillonas?)$/.test(
        w,
      )
    )
      continue;
    v.set(w, 3);
    for (let i = 0; i < w.length - 2; i++) v.set(":" + w.slice(i, i + 3), 1);
  }
  const norm = Math.hypot(...v.values()) || 1;
  return [...v].map(([k, n]) => [k, n / norm] as const);
}
const corpus = Object.entries(training).flatMap(([t, ss]) =>
  ss.map((x) => ({ t: t as Kind, x: features(x) })),
);
function classify(text: string) {
  const vector = new Map(features(text));
  let best: Kind | undefined,
    score = 0.23;
  for (const { t, x } of corpus) {
    const sim = x.reduce((s, [k, v]) => s + v * (vector.get(k) || 0), 0);
    if (sim > score) {
      best = t;
      score = sim;
    }
  }
  return best;
}
const words: Record<string, number> = {
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiuno: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
};
function numbers(s: string) {
  return s
    .replace(/\.(?=\d{3}\b)/g, "")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/\b[a-z]+\b/g, (w) =>
      Object.hasOwn(words, w) ? String(words[w]) : w,
    )
    .replace(/\b([2-9]0) y ([1-9])\b/g, (_, a, b) => String(+a + +b))
    .replace(/\b([1-9]00) (\d{1,2})\b/g, (_, a, b) => String(+a + +b))
    .replace(/\b(\d+(?:\.\d+)?) (millon|millones|mil)\b/g, (_, a, b) =>
      String(+a * (b === "mil" ? 1000 : 1000000)),
    )
    .replace(/\bmil\b/g, "1000")
    .replace(/\b(\d+000) (\d{1,3})\b/g, (_, a, b) => String(+a + +b));
}
export function extract(text: string, reference = date) {
  const proposals: Row[] = [],
    warnings: string[] = [];
  const parts = text.split(
    /[\n;!?]+|\.(?!\d)|(?:,|\by\b)\s*(?=(?:se |hay |también |además |nos |ayer |hoy )*(?:naci|par[ií]|llov|cayer|compr|vend|pag|cobr|ingres|gast|muri|revis|vacun|arreg|pesam|hubo|queda|que |repar|control|despar|aplic|hay que))/i,
  );
  for (const fragment of parts) {
    const note = fragment.trim().replace(/^[, ]+/, "");
    if (!note) continue;
    let s = plain(note)
      .replace(/(\d+)\s*(?:hs|horas)\b/g, "")
      .replace(/teneros?\b/g, "terneros");
    const warn = (why: string) => warnings.push(why + " · " + note);
    if (
      /\b(no|ningun[oa]?|sin novedades|capaz|quizas|quiza|manana|podriamos|proxim[oa]|habria que vender|venderiamos|venderemos|vamos a|posible|presupuesto|si vendemos)\b/.test(
        s,
      )
    ) {
      warn("Negación o situación hipotética sin registrar");
      continue;
    }
    const when = s.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
    let d = reference;
    if (when) {
      const [, day, m, y] = when;
      d =
        (y ? (y.length === 2 ? "20" + y : y) : reference.slice(0, 4)) +
        "-" +
        m.padStart(2, "0") +
        "-" +
        day.padStart(2, "0");
      s = s.replace(when[0], "");
    } else if (/\bayer\b/.test(s))
      d = new Date(Date.parse(reference) - 86400000).toISOString().slice(0, 10);
    s = numbers(s);
    const sector = s.match(/\bpotrero\s*(\d+|norte|sur)\b/)?.[1];
    const zone =
      zones.find((z) => plain(z) === "potrero " + sector) ||
      (s.includes("monte")
        ? "Monte"
        : s.includes("casco")
          ? "Casco"
          : "General");
    if (sector && zone === "General")
      warn("Sector fuera del catálogo. Confirmá la ubicación");
    s = s
      .replace(
        /\b\d+\s+(vacas?|toros?|terner[ao]s?|vaquillonas?)\s*,?\s*(?:perdon|mejor dicho|corrijo)\s*,?\s*(\d+)/g,
        "$2 $1",
      )
      .replace(/potrero\s*\d+/g, "")
      .replace(
        /\b\d+\s*,?\s*(?:perdon|mejor dicho|corrijo)\s*,?\s*(?=\d)/g,
        "",
      );
    const cat = cats.find((c) =>
      new RegExp("\\b" + plain(c).slice(0, -1) + "s?\\b").test(s),
    );
    let t = classify(s);
    if (
      /\b(hay que|queda revisar|reparar|revisar|arreglar|pendiente)\b/.test(s)
    )
      t = "Tarea";
    else if (/\b(vendimos|vendi|venta|vendieron)\b/.test(s)) t = "Venta";
    else if (/\b(compramos|compre|compra)\b/.test(s))
      t =
        cat && !/alimento|bolsas|insumo|vacuna|medicamento/.test(s)
          ? "Compra"
          : "Gasto";
    else if (/\b(pagamos|pague|gastamos)\b/.test(s)) t = "Gasto";
    else if (/\b(cobre|cobramos)\b/.test(s)) t = "Ingreso";
    else if (/\bproducto\b.*\bml\b/.test(s)) t = "Sanidad";
    else if (/\b(nacio|nacieron|nacimientos?|pario|parieron)\b/.test(s))
      t = "Nacimiento";
    else if (/\bmm\b|llov|milimetros/.test(s)) t = "Lluvia";
    if (!t) {
      warn("No se pudo identificar el evento");
      continue;
    }
    const currency = /usd|u\$s|dolares?/.test(s)
      ? "USD"
      : /\bars\b|pesos?/.test(s)
        ? "ARS"
        : "";
    if (
      !["Tarea", "Sanidad"].includes(t) &&
      /\b(entre|unos|unas|aproximadamente|quizas)\b|\d+\s+o\s+\d+/.test(s)
    ) {
      warn("Cantidad dudosa");
      continue;
    }
    const values = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    const price = +(
      s.match(
        /(?:\bpor|\btotal|\bars|\busd|\$|\bpague|\bpagamos|\bcobramos)\s*(?:\$|ars|usd)?\s*(\d+(?:\.\d+)?)/,
      )?.[1] ||
      s.match(/(\d+(?:\.\d+)?)\s*(?:pesos?|dolares?|ars|usd)\b/)?.[1] ||
      0
    );
    const add = (k: Kind, n: number) =>
      proposals.push(
        row(k, n, note, {
          zone,
          d,
          cat:
            k === "Nacimiento"
              ? cat === "Terneras"
                ? "Terneras"
                : "Terneros"
              : cat || "Terneros",
          currency: cash(k) ? currency : "",
        }),
      );
    if (t === "Tarea") {
      add(t, 1);
      continue;
    }
    if (
      /por (kilo|kg|cabeza)|cada (uno|una)|el kilo|\/kg/.test(s) &&
      t !== "Pesaje"
    ) {
      warn("Precio unitario. Ingresá el total manualmente");
      continue;
    }
    if (cash(t)) {
      const n =
        price ||
        (values.length === 1 && !/bolsas|litros|kilos/.test(s) ? values[0] : 0);
      if (n) add(t, n);
      else warn("Falta el importe total");
      continue;
    }
    if (!cat && !["Nacimiento", "Lluvia"].includes(t)) {
      warn("Falta una categoría válida");
      continue;
    }
    if (t === "Nacimiento" && cat !== "Terneros" && cat !== "Terneras")
      warn("Categoría sin identificar. Confirmá si son terneros o terneras");
    const n =
      t === "Pesaje"
        ? +(s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilos)/)?.[1] || 0)
        : values[0];
    if (
      !n ||
      ((t === "Compra" || t === "Venta") && price === n && values.length === 1)
    ) {
      warn("Falta una cantidad clara");
      continue;
    }
    add(t, n);
    if ((t === "Venta" || t === "Compra") && price) {
      add(t === "Venta" ? "Ingreso" : "Gasto", price);
      proposals.at(-1)!.planned = true;
      warn("Importe previsto. Confirmá si se cobró o pagó");
    }
  }
  return { proposals, warnings };
}
