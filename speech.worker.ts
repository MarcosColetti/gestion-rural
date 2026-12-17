import { env, pipeline } from "@huggingface/transformers";
const pilot = import.meta.env.MODE === "pilot";
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/models/";
// Load the quantized decoder from two static chunks on small-file CDNs.
if (!pilot) {
  env.useCustomCache = true;
  env.customCache = {
    async match(key: string) {
      if (!key.endsWith("decoder_model_merged_quantized.onnx"))
        return undefined;
      const parts = await Promise.all(
        [".a", ".b"].map(async (suffix) => {
          const response = await fetch(key + suffix);
          if (!response.ok) throw Error("Falta un segmento del modelo");
          return response.blob();
        }),
      );
      const model = new Blob(parts);
      if (model.size !== 30727765) throw Error("Descarga incompleta");
      return new Response(model, {
        headers: {
          "Content-Length": String(model.size),
          "Content-Type": "application/octet-stream",
        },
      });
    },
    async put() {},
  };
}
const wasm = env.backends.onnx.wasm!;
wasm.wasmPaths = self.location.origin + "/ort/";
wasm.numThreads = 1;
self.onmessage = async ({ data }) => {
  try {
    const transcribe = await pipeline(
      "automatic-speech-recognition",
      pilot ? "whisper-small" : "whisper",
      { device: "wasm", dtype: "q8" },
    );
    self.postMessage({ status: "Transcribiendo en español…" });
    const output = await transcribe(data, {
      language: "spanish",
      task: "transcribe",
      chunk_length_s: 28,
      stride_length_s: 4,
      return_timestamps: false,
    });
    self.postMessage({
      text: Array.isArray(output) ? output[0].text : output.text,
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
