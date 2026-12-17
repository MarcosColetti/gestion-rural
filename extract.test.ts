import { it, expect } from "vitest";
import { samples } from "./model";
import { extract } from "./extract";
const cases: [string, (string | number)[][]][] = [
  ["Nacieron tres terneros", [["Nacimiento", 3]]],
  ["Nació una ternera en el potrero dos", [["Nacimiento", 1]]],
  ["No murió ninguna vaca", []],
  ["Vendimos cinco vacas, perdón, cuatro vacas", [["Venta", 4]]],
  ["Capaz vendemos diez el mes que viene", []],
  ["Compramos alimento por ochenta mil", [["Gasto", 80000]]],
  ["Se vacunaron las mismas del lunes", []],
  [
    "Murieron 2 vacas y nacieron 4 terneros",
    [
      ["Baja", 2],
      ["Nacimiento", 4],
    ],
  ],
  ["Pagamos ciento veinte mil pesos en alimento", [["Gasto", 120000]]],
  [
    "Llovieron 12,5 mm. Revisar el alambrado",
    [
      ["Lluvia", 12.5],
      ["Tarea", 1],
    ],
  ],
  [
    "Vendimos dos vacas por 1.800.000 pesos",
    [
      ["Venta", 2],
      ["Ingreso", 1800000],
    ],
  ],
  [
    "Compramos tres terneras por 800 dólares",
    [
      ["Compra", 3],
      ["Gasto", 800],
    ],
  ],
  ["Recorrimos todo el campo", []],
  ["Pesamos 5 terneros, peso promedio 165 kg", [["Pesaje", 165]]],
  ["Vendimos 5 terneros a 2500 pesos el kilo", []],
  ["Cobramos 800 dólares por el alquiler", [["Ingreso", 800]]],
  [
    "Cayeron dieciocho milímetros y pagamos ochenta mil por el bebedero",
    [
      ["Lluvia", 18],
      ["Gasto", 80000],
    ],
  ],
  ["Hay que arreglar el molino del potrero 2", [["Tarea", 1]]],
  ["15/12/2026 Vacunación de 24 vacas. 2 ml por animal", [["Sanidad", 24]]],
  [
    "Vendimos 4 terneros y cobramos 960.000 pesos",
    [
      ["Venta", 4],
      ["Ingreso", 960000],
    ],
  ],
];
it.each(cases)("%s", (s, expected) =>
  expect(extract(s).proposals.map((r) => [r.t, r.n])).toEqual(expected),
);
it("no inventa moneda ni cobro", () => {
  const r = extract("Vendí 5 vacas por 900000").proposals[1];
  expect(r.currency).toBe("");
  expect(r.planned).toBe(true);
});
it("avisa si no se entiende la categoría del nacimiento", () => {
  expect(
    extract("Nacieron dos tenerous en el potrero 3").warnings.join(" "),
  ).toContain("Categoría sin identificar");
  expect(extract("Nacieron dos terneras").warnings).toEqual([]);
});
it("fecha y sector", () => {
  const r = extract("Ayer llovieron 4 mm en el potrero tres", "2026-12-17")
    .proposals[0];
  expect(r.d).toBe("2026-12-16");
  expect(r.zone).toBe("Potrero 3");
});

it.each(samples)("extrae $label", (s) =>
  expect(extract(s.text).proposals.map((r) => [r.t, r.n])).toEqual(
    s.proposals.map((r) => [r.t, r.n]),
  ),
);
