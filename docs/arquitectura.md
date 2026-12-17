# Del mensaje al registro

El original, la interpretación y el movimiento aprobado se guardan por separado. Esto permite corregir un importe sin perder lo que decía el parte.

```mermaid
flowchart TD
    T[Chat privado vinculado] --> B[Bot de Telegram]
    B --> I[(Bandeja y adjuntos en PostgreSQL)]
    I --> Q[Preparación en segundo plano]
    Q --> A[OpenAI o lectura local]
    A --> P[Propuestas por evento]
    W[Carga desde el navegador] --> L[Whisper / Tesseract / texto]
    L --> P
    P --> H{Revisión humana}
    H -->|Corregir| P
    H -->|Aprobar| V[Validar stock, moneda y fecha]
    H -->|Rechazar| D[Historial de decisiones]
    V --> R[Movimientos confirmados]
    R --> D
    R --> M[Rodeo, lluvia y caja]
```

## Un mensaje puede afectar varios registros

En [telegram.mjs](../private/telegram.mjs) uso consultas salientes a Telegram. Esto permite que la PC reciba mensajes sin publicar un servidor local en internet. Solo acepto chats privados vinculados. Cada invitación dura diez minutos y se consume una vez.

La combinación de bot, chat y mensaje identifica la entrega. También se controla el identificador de actualización de Telegram. Primero se confirma la transacción que guarda el mensaje y el adjunto. Después se intenta responder al remitente. El acuse confirma recepción. Si falla el envío del acuse, el parte sigue en la bandeja.

[prepare.mjs](../private/prepare.mjs) toma un mensaje a la vez. PostgreSQL mantiene la cola. Si se interrumpe el proceso mientras prepara un parte, al reiniciar vuelve a intentarlo en modo local para evitar repetir una llamada facturable. Una lectura fallida deja el original disponible para completar a mano.

[openai.mjs](../private/openai.mjs) transforma el audio en WAV mono a 16 kHz. Para la interpretación uso una respuesta estructurada y valido cada propuesta. El modelo no tiene herramientas para modificar la base. Si se corrige el texto o la fecha en pantalla, se vuelven a aplicar las [reglas locales](../extract.ts).

## Revisión y auditoría

En [flow.ts](../flow.ts) el grafo recibe las propuestas ya extraídas. Se pausa en la revisión y retoma solo con los registros seleccionados. Su estado en memoria se reconstruye al volver a abrir el parte. En el piloto la persistencia corresponde a PostgreSQL, con una revisión del espacio de trabajo que detecta escrituras simultáneas. El servidor comprueba de nuevo las reglas de [model.ts](../model.ts).

- `inbox` y `attachments` contienen los mensajes recibidos y los archivos originales.
- `workspace` guarda partes, borradores y escenarios. Archivar un mensaje lo quita de la bandeja.
- `decisions` conserva la propuesta y el resultado de la revisión. `movements` contiene los registros aprobados y las cargas manuales.
- `senders` y `telegram_offset` guardan las vinculaciones y el avance de lectura del bot.

La tasa de corrección cuenta los registros aprobados que cambiaron respecto de la propuesta inicial. No mide la calidad de la transcripción. Una venta y un cobro también se revisan por separado. Tener el precio de la operación no significa que la plata haya entrado en caja.

## Separación de entornos

| | Web pública | Piloto privado |
|---|---|---|
| Entrada | Ejemplos y cargas del visitante | Telegram vinculado y cargas directas |
| Archivos | IndexedDB del navegador | PostgreSQL en la PC |
| Estado | Zustand y almacenamiento del navegador | API Express y PostgreSQL |
| Procesamiento | Local en el navegador | En segundo plano para Telegram, local para cargas directas |
| Publicación | Solo la carpeta `dist` | `dist-private` servido en la interfaz local |

El sitio de Railway se compila con `pnpm build`. Solo se sube `dist`. En una instalación de Railway ya vinculada a un servicio Website uso `railway up dist --path-as-root --website --service gestion-rural`. El bot sigue en la PC aunque la web esté abierta al público.
