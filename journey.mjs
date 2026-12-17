import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const root = process.argv[2] || "http://127.0.0.1:4217/";
const browser = await chromium.launch(
  process.platform === "win32" ? { channel: "msedge" } : {},
);
const errors = [];
const captures = process.argv[3] || "docs/screens";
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
  await p.getByRole("heading", { name: "Resumen del campo" }).waitFor();
  await p.getByText("Telegram · 3 en bandeja").waitFor();
  await shot("proyecto");
  await click("Revisar partes");
  await p.locator("audio").evaluate((a) => a.play());
  await p.waitForFunction(
    () => document.querySelector("audio")?.currentTime > 0,
  );
  await p.locator("audio").evaluate((a) => a.pause());
  await click("Revisar propuestas (3)");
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
  await p
    .locator(".inbox-item")
    .nth(1)
    .getByRole("button", { name: "Revisar parte" })
    .click();
  await p.locator("img.scan").waitFor();
  await p
    .getByText(/Sanidad 28/)
    .last()
    .waitFor();
  await p.keyboard.press("Escape");
  await p
    .locator(".inbox-item")
    .last()
    .getByRole("button", { name: "Revisar parte" })
    .click();
  assert.match(await p.locator("textarea").inputValue(), /Vendimos 4 terneros/);
  await p.keyboard.press("Escape");
  p.once("dialog", (dialog) => dialog.accept());
  await click("Archivar");
  await p.reload();
  await p.getByText("Telegram · 2 en bandeja").waitFor();
  assert.equal(await p.getByText("Conectar bot").count(), 0);
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForFunction((w) => document.body.scrollWidth === w, width);
    if (width === 390) await shot("movil");
  }
  await click("Nuevo parte");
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
