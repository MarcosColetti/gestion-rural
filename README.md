# Gestión rural

Estoy implementando esta aplicación en un campo familiar que busca hacer crecer su rodeo de cría.

**[Abrir el tablero](https://gestion-rural-production.up.railway.app/)** · [Simular una campaña](https://gestion-rural-production.up.railway.app/#simulador)

## El problema

Las novedades del campo llegan por teléfono. Quien atiende la llamada tiene que acordarse después de cuántos terneros nacieron, qué lote se vacunó o dónde quedó un alambrado por arreglar. Cuando empezamos a trabajar en el proyecto, las cuentas se llevaban en Excel y el recuento del rodeo se hacía una vez al año.

Al renovar los contratos de alquiler, la familia necesita decidir cuántas hectáreas reservar para los animales y cuánto ingreso puede resignar para hacer crecer el rodeo.

## Cómo funciona

Quien recibe la llamada puede resumirla en un audio de Telegram. También puede mandar un texto o una foto de la planilla. La aplicación separa las novedades y completa los formularios para que alguien los revise contra el original. Si falta confirmar un gasto, se puede registrar el nacimiento y dejar el pago pendiente.

[![Revisión de un parte de campo antes de actualizar el rodeo y la caja](docs/screens/revision.png)](https://gestion-rural-production.up.railway.app/#revision)

El simulador permite comparar cuánto deja la cría frente al alquiler y proyectar la caja mes a mes. Por ejemplo, si la venta de terneros se cobra en agosto en vez de junio, ¿cuánta plata hace falta para cubrir esos dos meses?

El tablero abierto usa **datos ficticios** y guarda los cambios en el navegador. El bot y la API de OpenAI están reservados al establecimiento.

## Tecnologías

React y TypeScript en la interfaz, Node.js y Express en el servidor, PostgreSQL para los registros. Uso OpenAI para transcribir e interpretar los partes y LangGraph para gestionar la revisión.

[Arquitectura y pruebas](docs/arquitectura.md) · [Cálculos del simulador](docs/simulador.md) · [Instalación](docs/piloto.md) · [Recursos de terceros](docs/recursos.md)
