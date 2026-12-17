import { z } from "zod";
export const cats = [
  "Vacas",
  "Vaquillonas",
  "Terneros",
  "Terneras",
  "Toros",
] as const;
export const zones = [
  "General",
  "Potrero 1",
  "Potrero 2",
  "Potrero 3",
  "Monte",
  "Casco",
] as const;
export const types = [
  "Nacimiento",
  "Lluvia",
  "Gasto",
  "Ingreso",
  "Compra",
  "Venta",
  "Baja",
  "Sanidad",
  "Tarea",
  "Cambio de categoría",
  "Pesaje",
  "Stock inicial",
] as const;
export type Kind = (typeof types)[number];
export const livestock = (t: Kind) =>
  [
    "Stock inicial",
    "Compra",
    "Venta",
    "Baja",
    "Nacimiento",
    "Cambio de categoría",
  ].includes(t);
export const cash = (t: Kind) => t === "Ingreso" || t === "Gasto";
export const date = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Argentina/Buenos_Aires",
}).format(new Date());
export function period(offset = 0) {
  const d = new Date(date.slice(0, 7) + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}
export const schema = z.object({
  id: z.string(),
  t: z.enum(types),
  zone: z.enum(zones),
  cat: z.enum(cats),
  to: z.enum(cats),
  note: z.string().trim().min(1, "Completá el detalle."),
  d: z.iso.date(),
  n: z.number().positive("Ingresá una cantidad positiva.").max(1e10),
  currency: z.enum(["ARS", "USD", ""]),
  planned: z.boolean(),
  done: z.boolean(),
});
export type Row = z.infer<typeof schema>;
export const row = (
  t: Kind,
  n: number,
  note: string,
  other: Partial<Row> = {},
): Row => ({
  id: crypto.randomUUID(),
  d: date,
  t,
  n,
  note,
  zone: "General",
  cat: "Terneros",
  to: "Vaquillonas",
  currency: cash(t) ? "ARS" : "",
  done: false,
  planned: false,
  ...other,
});
export const seed = () => {
  const a: Row[] = [];
  const recent = (days: number) =>
    new Date(Date.parse(date) - days * 86400000).toISOString().slice(0, 10);
  for (let m = 1; m <= 12; m++) {
    const dt = (day: string) => {
      const target = period(m - 12) + "-" + day;
      return target > date ? date : target;
    };
    a.push(
      row(
        "Ingreso",
        [520, 300, 450, 790, 680, 360, 470, 610, 530, 880, 430, 540][m - 1] *
          1000,
        m % 3 ? "Pastoreo de terceros" : "Alquiler de chacra",
        { d: dt("02") },
      ),
      row(
        "Gasto",
        [390, 470, 490, 450, 430, 680, 710, 420, 630, 550, 600, 420][m - 1] *
          1000,
        "Gastos de explotación",
        { d: dt("05") },
      ),
      row(
        "Lluvia",
        [89, 41, 98, 64, 55, 43, 20, 16, 70, 94, 83, 36][m - 1],
        "Pluviómetro central",
        { d: dt("10") },
      ),
    );
  }
  return [
    ...openingEntries(),
    ...a,
    row("Ingreso", 230000, "Pastoreo de terceros", {
      planned: true,
      d: period(1) + "-10",
    }),
    row("Gasto", 370000, "Suplementación", {
      planned: true,
      d: period(1) + "-22",
    }),
    row("Gasto", 130000, "Mantenimiento", {
      planned: true,
      d: period(2) + "-11",
    }),
    row("Nacimiento", 2, "Parición en el lote sur", {
      zone: "Potrero 2",
      d: recent(3),
    }),
    row("Sanidad", 24, "Vacunación · Producto A · 2 ml por animal", {
      cat: "Vacas",
      zone: "Potrero 1",
      d: recent(2),
    }),
    row("Tarea", 1, "Revisar el alambrado", { zone: "Monte", d: recent(4) }),
    row("Tarea", 1, "Controlar los bebederos", {
      zone: "Potrero 2",
      d: recent(3),
    }),
    row("Pesaje", 165, "Peso medio al destete", {
      zone: "Potrero 1",
      d: recent(5),
    }),
  ];
};
export const opening = {
  Vacas: 0,
  Vaquillonas: 0,
  Terneros: 0,
  Terneras: 0,
  Toros: 0,
};
export function openingEntries() {
  const d = period(-12) + "-01";
  return [
    ...cats.map((cat, i) =>
      row(
        "Stock inicial",
        [60, 12, 8, 6, 2][i],
        "Inventario al inicio del registro",
        { d, cat },
      ),
    ),
    row("Ingreso", 360000, "Saldo de apertura", { d }),
  ];
}
export function stock(rows: Row[]) {
  const b = { ...opening };
  for (const r of rows.slice().sort((a, b) => a.d.localeCompare(b.d))) {
    if (!livestock(r.t)) continue;
    b[r.cat] +=
      r.n * (["Stock inicial", "Compra", "Nacimiento"].includes(r.t) ? 1 : -1);
    if (b[r.cat] < 0)
      throw Error(
        "Stock insuficiente de " + r.cat.toLowerCase() + " al " + r.d,
      );
    if (r.t === "Cambio de categoría") b[r.to] += r.n;
  }
  return b;
}
export function validate(before: Row[], add: Row[]) {
  const initialCats = new Set(
    before.filter((a) => a.t === "Stock inicial").map((a) => a.cat),
  );
  for (const a of add) {
    if (a.t === "Stock inicial") {
      if (initialCats.has(a.cat))
        throw Error("Stock inicial ya cargado para esta categoría.");
      initialCats.add(a.cat);
    }
    const parsed = schema.safeParse(a);
    if (!parsed.success)
      throw Error(parsed.error.issues[0]?.message || "Revisá los valores.");
    if (cash(a.t) && !a.currency) throw Error("Falta confirmar la moneda.");
    if (a.d > date && !a.planned && a.t !== "Tarea")
      throw Error("Fecha futura. Usá un movimiento previsto.");
    if (a.t === "Cambio de categoría" && a.to === a.cat)
      throw Error("Elegí una categoría de destino diferente.");
    if (a.t === "Nacimiento" && !["Terneros", "Terneras"].includes(a.cat))
      throw Error("Seleccioná una categoría de cría.");
    if ((livestock(a.t) || a.t === "Sanidad") && !Number.isInteger(a.n))
      throw Error("La cantidad debe ser entera.");
  }
  const all = [...before, ...add];
  if (new Set(all.map((r) => r.id)).size !== all.length)
    throw Error("Este registro ya fue aprobado.");
  stock(all);
  return all;
}
export const total = (a: Row[]) => a.reduce((n, r) => n + r.n, 0);
export const net = (a: Row[]) =>
  total(a.filter((r) => r.t === "Ingreso")) -
  total(a.filter((r) => r.t === "Gasto"));
export const initial = 0;
export const fmt = (n: number) =>
  n.toLocaleString("es-AR", { maximumFractionDigits: 2 });
export const money = (n: number) => "$ " + fmt(n);
export const count = (a: Row[]) =>
  Object.values(stock(a)).reduce((x, y) => x + y);
export const rainfall = (a: Row[]) =>
  total(a.filter((r) => r.t === "Lluvia" && r.d.startsWith(period())));
export const balance = (a: Row[], currency = "ARS") =>
  (currency === "ARS" ? initial : 0) +
  net(a.filter((r) => r.currency === currency && !r.planned));
export const base = {
  cows: 60,
  rate: 80,
  weight: 165,
  keep: 8,
  price: 3,
  cost: 180,
  land: 100,
  rent: 100,
};
export type Scenario = typeof base;
export function simulate(s: Scenario) {
  const births = Math.round((s.cows * s.rate) / 100),
    sold = Math.max(0, births - s.keep),
    kg = sold * s.weight,
    revenue = kg * s.price,
    rent = s.land * s.rent,
    expenses = s.cows * s.cost,
    margin = revenue + rent - expenses;
  return {
    births,
    sold,
    kg,
    revenue,
    rent,
    expenses,
    margin,
    area: 300 - s.land,
    breakEven: kg ? expenses / kg : null,
  };
}
export const samples = [
  {
    label: "Audio de campo",
    type: "Audio",
    source: "Audio sintético",
    text: "Hoy nacieron dos terneros en el potrero tres. Cayeron dieciocho milímetros y pagamos ochenta mil por el arreglo del bebedero.",
    proposals: [
      row("Nacimiento", 2, "Dos terneros en el potrero 3", {
        zone: "Potrero 3",
      }),
      row("Lluvia", 18, "Pluviómetro central"),
      row("Gasto", 80000, "Reparación del bebedero", { currency: "" }),
    ],
  },
  {
    label: "Planilla sanitaria",
    type: "Imagen",
    source: "Planilla inicial",
    text: "Potrero 1 · Vacas · 28 · Producto B · 2 ml por animal",
    proposals: [
      row("Sanidad", 28, "Producto B · 2 ml por animal", {
        zone: "Potrero 1",
        cat: "Vacas",
      }),
    ],
  },
  {
    label: "Mensaje del encargado",
    type: "Texto",
    source: "Parte inicial",
    text: "Vendimos 4 terneros y cobramos 960.000 pesos. Queda revisar el alambre del potrero 3.",
    proposals: [
      row("Venta", 4, "Venta de terneros"),
      row("Ingreso", 960000, "Cobro por venta de terneros"),
      row("Tarea", 1, "Revisar alambrado", { zone: "Potrero 3" }),
    ],
  },
];
samples.forEach((s, i) =>
  s.proposals.forEach((r, j) => (r.id = "parte-" + i + "-" + j)),
);
