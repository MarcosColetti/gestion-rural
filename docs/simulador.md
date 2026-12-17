# Margen y liquidez de una campaña

[Probar el simulador](https://gestion-rural-production.up.railway.app/#simulador)

Partí de una pregunta concreta. Si retengo más terneras, ¿cuántos kilos dejo de vender este año y cómo llego al próximo cobro?

## Escenario base

Los valores son ficticios. El cálculo está en [model.ts](../model.ts), en la función `simulate`.

| Concepto | Cuenta | Resultado |
|---|---|---|
| Destete | 60 vientres × 80 % | 48 crías |
| Venta | 48 crías menos 8 retenidas | 40 cabezas |
| Kilos vendidos | 40 × 165 kg | 6.600 kg |
| Ingreso por venta | 6.600 kg × USD 3 | USD 19.800 |
| Alquiler cobrado | 100 ha × USD 100 | USD 10.000 |
| Costos directos | 60 vientres × USD 180 | USD 10.800 |
| Margen directo | Venta + alquiler − costos | **USD 19.000** |

El destete se redondea al entero más cercano. El campo tiene 300 ha en el ejemplo. Si se alquilan 100 ha a un tercero, quedan 200 para la actividad propia. La carga resultante es orientativa. El cálculo no estima la oferta forrajera.

## El mes de cobro importa

Con USD 2.000 de saldo inicial y USD 900 de costos mensuales, antes de cobrar en junio el saldo de mayo llega a −USD 2.500. Si el cobro pasa a agosto, en julio faltan USD 4.300. Son USD 1.800 adicionales para sostener la misma campaña, con idéntico margen anual.

La proyección reparte los costos en doce meses y ubica el alquiler en septiembre. Cambiar los supuestos o guardar un escenario no genera movimientos en la caja del campo. Los escenarios guardados conservan los supuestos productivos. El saldo inicial y el mes de cobro son controles de la vista de liquidez.

El margen deja afuera gastos fijos, impuestos, financiamiento, inversiones y el valor futuro de los animales retenidos. La sensibilidad de precio muestra qué pasaría si el kilo valiera un 15 % más o menos. Son cálculos sobre los supuestos elegidos, sin predicciones de mercado.

![Simulación de una campaña de cría](screens/simulador.png)
