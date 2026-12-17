# Piloto privado en Windows

El piloto está pensado para una PC que recibe partes de un establecimiento. Probé el servidor en Windows x64 con Node.js 24, pnpm 11, FFmpeg en el PATH y Edge. La aplicación inicia PostgreSQL 17 localmente. Para recorrer el producto con datos de ejemplo alcanza con la [versión pública](https://gestion-rural-production.up.railway.app/#proyecto).

## Primera ejecución

Desde la raíz del repositorio ejecutá lo siguiente.

```powershell
pnpm install --frozen-lockfile
pnpm run build:pilot
node private/launch.mjs
```

El primer build descarga los archivos de Whisper Small (unos 252 MB) y verifica sus huellas antes de copiarlos. El primer inicio crea la base vacía, la contraseña local y el acceso del navegador en `%LOCALAPPDATA%\GestionRural\piloto`. Si ya hay un piloto en ese perfil de Windows, comparte esa instalación. Para probar sin tocarla, usá `pnpm run test:pilot`, que limpia y reconstruye su propia base de pruebas.

El servidor escucha en `127.0.0.1:54792` y PostgreSQL en `127.0.0.1:55438`. Mantené ambos en la interfaz local. Si el navegador se queda en «Acceso privado», elegí **Solicitar código** y ejecutá `node private/launch.mjs --approve` en otra terminal. Ingresá el código que muestra tu pestaña. Vence en dos minutos. No compartas el archivo de acceso ni códigos de vinculación.

## Telegram

1. Creá un bot exclusivo desde [BotFather](https://t.me/BotFather). Usá **Conectar bot** en el panel para ingresar el token. El servidor lo mantiene en memoria durante esa sesión y rechaza los bots con un webhook configurado.
2. En **Administrar bot**, generá un enlace para el remitente. Abrilo desde su cuenta de Telegram y tocá **Iniciar**. El enlace se puede usar una vez y vence a los diez minutos. Una invitación nueva reemplaza la anterior.
3. Verificá el contador de chats vinculados. Probá con «Llovieron 12 mm en el potrero 1». El acuse se envía al chat de origen. Cuando el mensaje esté listo, elegí **Revisar parte** y contrastá la propuesta con el original.
4. Si el envío contiene un error, corregí el texto o los campos antes de aprobar. Si se edita el texto, se recalcula localmente. Para descartar el mensaje sin crear registros usá **Archivar**.

Cada adjunto admite hasta 15 MB. Las notas de voz admiten hasta 90 segundos. Las fotos pueden ser JPEG, PNG o WebP. Para una planilla de Excel o un PDF, mandá una captura legible o pegá el texto. Las cifras manuscritas y las tablas con varias columnas requieren especial atención.

## Procesamiento y costos

Sin credenciales de OpenAI, el servidor intenta leer los partes localmente. Si decidís usar la API, configurá `OPENAI_API_KEY` en `private/.env.local` y reiniciá el servidor. Ese archivo está excluido de Git. No uses variables que empiecen por `VITE_` para guardar secretos.

| Opción | Efecto |
|---|---|
| `PILOT_OPENAI=0` | Las nuevas entradas se preparan en la PC aunque exista una clave. |
| `PILOT_OPENAI=1` | Con una clave configurada, usa la API para nuevos partes de Telegram. Es el modo predeterminado si está presente el archivo privado con la clave. |
| `PILOT_RECEIPTS=0` | Desactiva las respuestas automáticas al remitente. |

Con la API activa, el contenido de los nuevos mensajes se envía a OpenAI y se factura según el uso. Informá a cada remitente antes de vincularlo. Las cargas directas desde el navegador se procesan en el equipo. Consultá los [controles de datos](https://developers.openai.com/api/docs/guides/your-data) y los [precios de la API](https://developers.openai.com/api/docs/pricing).

## Operación

Cargar el stock inicial por categoría antes de registrar movimientos. La caja del piloto comienza en cero. Los parámetros económicos y el mapa son ilustrativos. Cerrar la pestaña mantiene el proceso activo. Al apagar la PC o usar **Cerrar piloto**, hay que volver a iniciar y reconectar el bot. Las cuentas vinculadas se conservan.

Para las pruebas uso los puertos 54793 y 55439, datos sintéticos y Telegram simulado. No apuntes la carpeta de pruebas a datos del establecimiento. La exportación CSV cubre los movimientos filtrados. El piloto aún necesita una estrategia de copias y restauración para originales, borradores y decisiones.
