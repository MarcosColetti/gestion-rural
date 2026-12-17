// One child per attachment. Exit releases native model memory while idle.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const dist = new URL(
  process.env.PILOT_TEST === "1" ? "../dist-private-test/" : "../dist-private/",
  import.meta.url,
);

async function read(kind, data) {
  if (kind === "Imagen") {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("spa", 1, {
      langPath: fileURLToPath(new URL("ocr", dist)),
      cacheMethod: "none",
    });
    try {
      return (await worker.recognize(data)).data.text;
    } finally {
      await worker.terminate();
    }
  }
  const raw = execFileSync(
    "ffmpeg.exe",
    [
      "-v",
      "error",
      "-protocol_whitelist",
      "pipe",
      "-i",
      "pipe:0",
      "-t",
      "91",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-f",
      "f32le",
      "pipe:1",
    ],
    {
      input: data,
      windowsHide: true,
      maxBuffer: 6000000,
      timeout: 20000,
      stdio: ["pipe", "pipe", "ignore"],
    },
  );
  if (!raw.length || raw.length > 90 * 16000 * 4)
    throw Error("Duración no admitida");
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = fileURLToPath(new URL("models/", dist));
  const transcribe = await pipeline(
    "automatic-speech-recognition",
    "whisper-small",
    {
      device: "cpu",
      dtype: "q8",
      session_options: { intraOpNumThreads: 4 },
    },
  );
  try {
    const samples = new Float32Array(
      raw.buffer,
      raw.byteOffset,
      raw.length / 4,
    );
    const result = await transcribe(samples, {
      language: "spanish",
      task: "transcribe",
      chunk_length_s: 28,
      stride_length_s: 4,
    });
    return result.text;
  } finally {
    await transcribe.dispose();
  }
}
process.once("message", async ({ kind, data }) => {
  try {
    const text = await read(kind, data);
    process.send({ text }, () => process.exit(0));
  } catch {
    process.exit(1);
  }
});
