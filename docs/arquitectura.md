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

## Una aplicación y dos formas de entrar

Compilo la interfaz con `pnpm build`. [workspace.ts](../workspace.ts) selecciona dónde leer y guardar según el HTML que sirve el anfitrión. La autenticación y los permisos del establecimiento se controlan en el servidor. Cambiar una dirección o el HTML no da acceso a ningún dato.

El [tablero abierto](https://gestion-rural-production.up.railway.app/) carga tres mensajes de ejemplo en el mismo componente de bandeja que usa el bot. Construyo las propuestas con el texto de cada parte y las reglas de extracción. El stock y el saldo iniciales son movimientos ficticios. Las decisiones se guardan en el navegador y los adjuntos propios en IndexedDB. Para repetir el recorrido usá **Restaurar datos**. En un equipo compartido, cada persona debería abrir su propia ventana privada.

En el establecimiento, `pnpm run build:pilot` empaqueta esos mismos archivos con Whisper Small y marca la conexión local en el HTML. El servidor exige una sesión para leer la bandeja real, administrar Telegram y registrar cambios en PostgreSQL. Los permisos no dependen de una variable de compilación.

Para publicar en el servicio Website de Railway ya vinculado, ejecuto `pnpm build` y después `railway up dist --path-as-root --website --service gestion-rural`. El servidor de la PC, sus credenciales y la base de datos quedan fuera del despliegue. Esta publicación no abre conexiones periódicas con el bot ni consume saldo de OpenAI.

## Desarrollo y pruebas locales

Uso Node.js 24 y pnpm 11. Para abrirlo con los datos de ejemplo ejecutá estos comandos.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abrí la dirección que imprime Vite. Los modelos del navegador están en el repositorio. La primera transcripción puede tardar según el equipo.

```sh
pnpm test
pnpm build
pnpm exec vite preview --host 127.0.0.1 --port 4217
```

Con la vista previa abierta, en otra terminal ejecutá `pnpm run test:journey`. Usa Edge en Windows y Chromium en los demás sistemas. En este último caso, instalá el navegador con `pnpm exec playwright install chromium`. El recorrido comprueba la aprobación parcial, la persistencia, el cambio de caja, el simulador y la carga de otro parte. También actualiza las [capturas](screens).

Para probar la transcripción y la lectura de fotos, ejecutá `pnpm run test:media`. La prueba carga el audio y una imagen generada en el momento. Comprueba los eventos y las cantidades que llegan al formulario.
