# Gestión rural

[Abrir Gestión rural](https://gestion-rural-production.up.railway.app/) · [Simular una campaña](https://gestion-rural-production.up.railway.app/#simulador) · [Instalar el piloto](docs/piloto.md)

Estoy implementando esta aplicación para un establecimiento ganadero. Quería que la persona que recorre el campo pudiera mandar un audio desde el celular y que, al volver a la oficina, ya estuvieran separados los datos que hay que revisar.

En el tablero, tocá **Revisar partes**. El primer audio dice algo así.

> Hoy nacieron dos terneros en el potrero tres. Cayeron dieciocho milímetros y pagamos ochenta mil por el arreglo del bebedero.

Son tres registros distintos. El nacimiento cambia el rodeo, la lluvia se suma al mes y el arreglo es un gasto. Hay un detalle que el audio omite y que me interesaba conservar en el ejemplo. ¿En qué moneda se pagó?

Tocá **Revisar propuestas (3)**. Podés aprobar los dos primeros y dejar el gasto pendiente. Cuando confirmás que fueron pesos, el saldo pasa de $680.000 a $600.000. En **Métricas** queda visible qué dato corregiste.

[![Tablero del establecimiento y bandeja de Telegram](docs/screens/proyecto.png)](https://gestion-rural-production.up.railway.app/)

## Cómo probarlo

El [tablero](https://gestion-rural-production.up.railway.app/) abre sin cuenta. Para mostrar cómo trabajo con los partes de Telegram, dejé en la bandeja tres mensajes ficticios con su lectura inicial. Podés escuchar el audio, ver la planilla sanitaria o revisar la venta. Desde **Nuevo parte** también podés grabar tu voz, subir una foto o escribir. Los cambios quedan en tu navegador. **Restaurar datos** vuelve al punto de partida.

En el [simulador](https://gestion-rural-production.up.railway.app/#simulador) me interesa especialmente el momento del cobro. Probá mover la venta de junio a agosto. El margen anual se mantiene, pero cambia cuánto efectivo hace falta para llegar a la venta. Los escenarios están expresados en dólares y se pueden guardar para compararlos.

[![Revisión del audio y de los tres registros por separado](docs/screens/revision.png)](https://gestion-rural-production.up.railway.app/#revision)

## Cómo lo implementé

En el establecimiento recibo los partes por Telegram. Un proceso de Node.js guarda los originales en PostgreSQL, transcribe los audios con GPT-Transcribe y usa GPT-5.4 mini para proponer los registros. Si falla la API, intento recuperar la lectura en la PC con Whisper Small, Tesseract y reglas de extracción.

Uso una sola aplicación en React y TypeScript. La bandeja, la revisión con LangGraph, las validaciones de Zod, el historial y los cálculos son los mismos para todos. El acceso del establecimiento permite administrar el bot y guardar en PostgreSQL. Quien entra por el enlace abierto recibe un campo ficticio y trabaja en su navegador, sin acceso a los chats ni a la API de OpenAI.

Para probar el reconocimiento de voz desde cero, descargá [el audio](public/parte.wav) y subilo desde **Nuevo parte → Audio**. En mi prueba, Whisper Tiny entendió las tres cantidades y escribió «bebé deero» en lugar de «bebedero». Podés corregir el texto antes de revisar los movimientos.

Lo que todavía tengo que validar en campo es la lectura de planillas con varias columnas, el vocabulario de cada lote y cuánto corrige la persona que revisa. Antes de usarlo como registro único también faltan copias de seguridad verificadas y permisos por usuario.

## Correr el proyecto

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

Con la vista previa abierta, en otra terminal ejecutá `pnpm run test:journey`. Usa Edge en Windows y Chromium en los demás sistemas. En este último caso, instalá el navegador con `pnpm exec playwright install chromium`. El recorrido comprueba la aprobación parcial, la persistencia, el cambio de caja, el simulador y la carga de otro parte. También actualiza las [capturas](docs/screens).

Para probar la transcripción y la lectura de fotos, ejecutá `pnpm run test:media`. La prueba carga el audio y una imagen generada en el momento. Comprueba los eventos y las cantidades que llegan al formulario.

- [Cómo se procesa un parte y dónde se guarda cada decisión](docs/arquitectura.md)
- [Instalación y pruebas del piloto privado en Windows](docs/piloto.md)
- [Supuestos del simulador y ejemplos de cálculo](docs/simulador.md)
- [Modelos y recursos de terceros](docs/recursos.md)
