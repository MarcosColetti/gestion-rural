import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const root = process.argv[2] || "http://127.0.0.1:4217/";
const browser = await chromium.launch(
  process.platform === "win32" ? { channel: "msedge" } : {},
);
const errors = [];
const captures = "docs/screens";
await mkdir(captures, { recursive: true });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(16000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.url().includes("/api/") || r.url().includes("telegram.org"))
      errors.push("Unexpected API call");
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(450);
    await p.screenshot({
      path: captures + "/" + name + ".png",
      fullPage: name === "proyecto",
      animations: "disabled",
    });
  };
  await p.goto(root + "#proyecto");
  await p.getByRole("heading", { name: "Revisá un parte de campo" }).waitFor();
  await shot("proyecto");
  await click("Escuchar parte");
  await p.waitForFunction(
    () => document.querySelector("audio")?.currentTime > 0,
  );
  await click("Pausar audio");
  await click("Planilla");
  await p.getByRole("cell", { name: "28" }).waitFor();
  await click("Texto");
  await p.getByText(/Vendimos 4 terneros y cobramos/).waitFor();
  await click("Audio");
  await click("Revisar propuestas");
  await p.locator(".review").waitFor();
  await shot("revision");
  await click("Aprobar 2 registros");
  await p.locator(".missing select").last().selectOption("ARS");
  await click("Aprobar 1 registro");
  await p.getByText("Gasto · Aprobado").waitFor();
  await click("Ver métricas");
  await p.getByText("Corregido", { exact: true }).waitFor();
  await shot("auditoria");
  await click("Resumen");
  await p.reload();
  await p.locator(".metric").first().waitFor();
  const values = await p.locator(".metric strong").allTextContents();
  assert.match(values[0], /92/);
  assert.match(values[1], /54/);
  assert.match(values[2], /600\.000/);
  await shot("resumen");
  await click("Simular escenario");
  await p.locator(".result").waitFor();
  await shot("simulador");
  await click("Adverso");
  await click("Guardar escenario");
  await p.getByText("Comparar escenarios guardados").waitFor();
  await click("Restaurar datos");
  await click("Restaurar ejemplos");
  assert.match(await p.locator(".metric").first().innerText(), /90/);
  await click("Ver proyecto");
  await p.locator(".case").waitFor();
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 844 });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    if (width === 390) await shot("movil");
  }
  await click("Cargar mi propio parte");
  await p.locator("textarea").fill("Llovieron 9 mm en el potrero 1.");
  await click("Revisar propuestas (1)");
  await click("Aprobar 1 registro");
  await p.getByText("Lluvia · Aprobado").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "OK · audio, planilla, texto, revisión parcial, moneda, auditoría, caja, simulación, restauración y carga libre.",
    values,
  );
} finally {
  await browser.close();
}
