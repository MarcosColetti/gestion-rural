import { chromium } from "playwright";
import assert from "node:assert/strict";

const root = process.argv[2] || "http://127.0.0.1:4217/";
const browser = await chromium.launch(
  process.platform === "win32" ? { channel: "msedge" } : {},
);
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push([response.status(), response.url()]);
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();

  // La imagen se arma en otra pestaña para aislarla del CSS de la aplicación.
  const sheet = await browser.newPage();
  await sheet.setContent(
    '<div style="font:40px Arial; padding:60px">Vacunamos 22 vacas en el potrero 1<br>LLOVIERON 23 mm</div>',
  );
  const buffer = await sheet.locator("div").screenshot();
  await sheet.close();

  await page.goto(root);
  async function check(type, file, expected) {
    await click("Nuevo parte");
    await click(type);
    await page.locator("input[type=file]").setInputFiles(file);
    await page.locator(".capture textarea").waitFor({ timeout: 120000 });
    const proposals = await page.locator(".tokens span").allTextContents();
    console.log(type, proposals);
    assert.deepEqual(
      proposals.map((s) => s.replace(/\s+/g, "")),
      expected,
    );
    await page.keyboard.press("Escape");
  }
  await check("Audio", "public/parte.wav", [
    "Nacimiento2",
    "Lluvia18",
    "Gasto80.000",
  ]);
  await check(
    "Imagen",
    { name: "planilla.png", mimeType: "image/png", buffer },
    ["Sanidad22", "Lluvia23"],
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
