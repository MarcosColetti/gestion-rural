# Gestión rural

[Probar con datos ficticios](https://gestion-rural-production.up.railway.app/#proyecto) · [Abrir el tablero](https://gestion-rural-production.up.railway.app/) · [Simular una campaña](https://gestion-rural-production.up.railway.app/#simulador)

Estoy implementando esta aplicación para un establecimiento ganadero. Quería que la persona que recorre el campo pudiera mandar un audio desde el celular y que, al volver a la oficina, ya estuvieran separados los datos que hay que revisar.

En el primer audio de la versión pública se escucha esto.

> Hoy nacieron dos terneros en el potrero tres. Cayeron dieciocho milímetros y pagamos ochenta mil por el arreglo del bebedero.

Son tres registros distintos. El nacimiento cambia el rodeo, la lluvia se suma al mes y el arreglo es un gasto. Hay un detalle que el audio omite y que me interesaba conservar en el ejemplo. ¿En qué moneda se pagó?

Podés aprobar los dos primeros y dejar el gasto pendiente. Cuando confirmás que fueron pesos, el saldo pasa de $680.000 a $600.000. En **Métricas** queda visible qué dato corregiste.

[![Tablero con 92 cabezas, 54 mm de lluvia y el saldo actualizado](docs/screens/resumen.png)](https://gestion-rural-production.up.railway.app/)

## Qué se puede probar

La [versión pública](https://gestion-rural-production.up.railway.app/#proyecto) abre sin cuenta. Incluí un audio sintético, una planilla sanitaria y una venta. También podés grabar tu voz, subir una foto o escribir un parte. Los cambios se guardan en ese navegador. **Restaurar datos** vuelve a dejar el campo como estaba al empezar.

En el [simulador](https://gestion-rural-production.up.railway.app/#simulador) me interesa especialmente el momento del cobro. Probá mover la venta de junio a agosto. El margen anual se mantiene, pero cambia cuánto efectivo hace falta para llegar a la venta. Los escenarios están expresados en dólares y se pueden guardar para compararlos.

[![Revisión del audio y de los tres registros por separado](docs/screens/revision.png)](https://gestion-rural-production.up.railway.app/#revision)

## Cómo funciona el piloto

En el piloto privado uso Telegram para recibir texto, audios y fotos. Un proceso de Node.js guarda los originales en PostgreSQL y prepara las propuestas en segundo plano. GPT-Transcribe transcribe la voz y GPT-5.4 mini interpreta los partes. Si la API falla, intento recuperar la lectura en la PC con Whisper Small, Tesseract y reglas de extracción.

La web pública funciona sin el bot y sin credenciales. Para las cargas propias usa Whisper Tiny y Tesseract en el navegador. Comparte con el piloto los formularios en React y TypeScript, la revisión con LangGraph, las validaciones de Zod y los cálculos del simulador.

El audio del recorrido ya tiene una transcripción revisada. Para probar el reconocimiento desde cero, descargá [el mismo audio](public/parte.wav) y subilo desde **Nuevo parte → Audio**. En mi prueba, Whisper Tiny entendió las tres cantidades y escribió «bebé deero» en lugar de «bebedero». Podés corregir el texto antes de revisar los movimientos.

Lo que todavía tengo que validar en campo es la lectura de planillas con varias columnas, el vocabulario de cada lote y cuánto corrige la persona que revisa. Antes de usarlo como registro único también faltan copias de seguridad verificadas y permisos por usuario.

## Correr la web

Uso Node.js 24 y pnpm 11. Para la versión pública alcanza con lo siguiente.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abrí la dirección que imprime Vite y agregá `#proyecto` para ver el recorrido. Los modelos de la web están incluidos en el repositorio. La primera transcripción puede tardar según el equipo.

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
