import { it, expect } from "vitest";
import {
  seed,
  stock,
  samples,
  count,
  rainfall,
  balance,
  row,
  validate,
  simulate,
  base,
} from "./model";
it("confirma dos hechos sin cambiar caja", () => {
  const r = validate(seed(), samples[0].proposals.slice(0, 2));
  expect([count(r), rainfall(r), balance(r)]).toEqual([92, 54, 680000]);
  expect(() => validate(r, [samples[0].proposals[0]])).toThrow();
  expect(() => validate(r, [samples[0].proposals[2]])).toThrow();
  expect(
    balance(validate(r, [{ ...samples[0].proposals[2], currency: "ARS" }])),
  ).toBe(600000);
});
it("rechaza stock negativo y decimales", () => {
  expect(() => validate(seed(), [row("Venta", 200, "venta")])).toThrow();
  expect(() => validate(seed(), [row("Venta", 0.2, "venta")])).toThrow();
});
it("mantiene stock total en recategorización", () => {
  const a = validate(seed(), [
    row("Cambio de categoría", 2, "pase", { cat: "Terneras" }),
  ]);
  expect(stock(a).Vaquillonas).toBe(14);
  expect(count(a)).toBe(90);
});
it("separa saldos por moneda", () => {
  const r = validate(seed(), [
    row("Ingreso", 100, "pago", { currency: "USD" }),
  ]);
  expect(balance(r, "USD")).toBe(100);
  expect(balance(r)).toBe(680000);
});
it("compara escenarios", () => {
  expect(simulate(base).margin).toBe(19000);
  expect(
    simulate({ ...base, cows: 74, rate: 85, keep: 12, land: 80 }).margin,
  ).toBe(19925);
  expect(simulate({ ...base, keep: 48 }).breakEven).toBeNull();
});
