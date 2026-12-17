# Recursos de la aplicación

Incluí los archivos de inferencia del navegador para que la versión pública se pueda usar sin cuentas ni servicios de IA remotos. Esto explica la mayor parte del tamaño de la descarga del repositorio. La aplicación carga el modelo de voz cuando hace falta transcribir.

| Recurso | Uso y procedencia |
|---|---|
| [Whisper Tiny](https://huggingface.co/Xenova/whisper-tiny/tree/5332fcc35e32a33b86612b9a57a89be7906102b1) | Modelo multilingüe cuantizado. El decodificador se conserva en dos segmentos que se unen en [speech.worker.ts](../speech.worker.ts). [Licencia](../public/models/LICENSE.txt). |
| [Whisper Small](https://huggingface.co/Xenova/whisper-small/tree/2d67713f236afa48a18992566e7647f6ca848e13) | Descarga exclusiva del piloto, controlada por [private/build.mjs](../private/build.mjs). |
| [Transformers.js](https://github.com/huggingface/transformers.js) y [ONNX Runtime](https://github.com/microsoft/onnxruntime) | Ejecución de modelos. [Licencia de Transformers.js](../public/models/transformers-license.txt) y [licencia de ONNX Runtime](../public/ort/LICENSE.txt). |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | Reconocimiento de texto impreso. Incluye datos de español de `@tesseract.js-data/spa`. [Licencia](../public/ocr/LICENSE.txt). |
| DM Sans | Tipografía local. [SIL Open Font License](../public/FONT-LICENSE.txt). |
| [Lucide](https://lucide.dev/) | Iconos de la interfaz. [Licencia](../public/ICON-LICENSE.txt). |

El audio de ejemplo es sintético. Las capturas se generan con [journey.mjs](../journey.mjs) sobre las muestras de [model.ts](../model.ts).
