import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cp } from "node:fs/promises";

// El servidor usa los mismos archivos del frontend y agrega Whisper Small para trabajar sin conexión.
const revision = "2d67713f236afa48a18992566e7647f6ca848e13";
const root = fileURLToPath(new URL("../", import.meta.url));
const cache = join(root, "node_modules/.cache/whisper-small", revision);
const files = {
  "config.json": "a239fdd538b77d3c496d13d085848eca67fe993a",
  "generation_config.json": "66f96818620f7b67c276aed4a35bedc4f6986dc3",
  "preprocessor_config.json": "91876762a536a746d268353c5cba57286e76b058",
  "tokenizer.json": "1e95340ff836fad1b5932e800fb7b8c5e6d78a74",
  "tokenizer_config.json": "d13b786c04765fb1a06492b53587752cd67665ea",
  "onnx/encoder_model_quantized.onnx":
    "969f5ac12974340386bf7a02ea6626003e5e2dee396ffc6ab0eec282bf55ba06",
  "onnx/decoder_model_merged_quantized.onnx":
    "fcfc6100dc7339e7507e10f8b274350be7c4f8d8b575f0293f94cc0e156d6d24",
};
for (const [file, hash] of Object.entries(files)) {
  const path = join(cache, file);
  const valid = (bytes) => {
    const digest =
      hash.length === 64
        ? createHash("sha256")
        : createHash("sha1").update("blob " + bytes.length + "\0");
    return digest.update(bytes).digest("hex") === hash;
  };
  if (await readFile(path).then(valid, () => false)) continue;
  console.log("Whisper Small ·", file);
  const res = await fetch(
    "https://huggingface.co/Xenova/whisper-small/resolve/" +
      revision +
      "/" +
      file,
    { signal: AbortSignal.timeout(240000) },
  );
  if (!res.ok) throw Error("Descarga fallida " + res.status);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (!valid(bytes)) throw Error("Archivo incompleto o modificado " + file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}
if (!process.argv.includes("--prepare")) {
  const outDir = process.argv.includes("--test")
    ? "dist-private-test"
    : "dist-private";
  await cp(join(root, "dist"), join(root, outDir), {
    recursive: true,
    filter: (src) => src !== join(root, "dist", "index.html"),
  });
  for (const file of Object.keys(files)) {
    const destination = join(root, outDir, "models/whisper-small", file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(join(cache, file), destination);
  }
  // Sólo cambia la declaración del espacio de trabajo. La API valida cada sesión.
  const html = await readFile(join(root, "dist", "index.html"), "utf8");
  await writeFile(
    join(root, outDir, "index.html"),
    html.replace("<html ", '<html data-workspace="server" '),
  );
}
