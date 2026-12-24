# Arquitectura y decisiones · 21 de diciembre de 2026

## Flujo y responsabilidades

1. **Adquisición.** Solo `lib/scenarios.mjs` alimenta la web. Las sondas de Windows e iOS no le envían datos. La aplicación no solicita acceso a Salud.
2. **Tiempo.** `lib/sleep.mjs` ordena tramos, elimina copias exactas, rechaza solapamientos y separa huecos. Resta instantes absolutos y conserva la fecha local del final. Cuenta vigilia entre el primer y último tramo de sueño, juntando vigilia contigua. No presume que una pausa sea un despertar. El adaptador debe determinar si el episodio es completo y distinguir siestas. La demostración etiqueta la siesta de forma explícita.
3. **Calidad.** `lib/analysis.mjs` exige origen, horas ISO con zona, fecha real, uso confirmado, cobertura y duración. Los duplicados ambiguos y descansos solapados quedan excluidos. Ante una última noche inválida no se recupera otra para el informe. Sincronización y final del descanso tienen límites independientes de 24 h. Los resúmenes antiguos sin horas se rechazan.
4. **Referencias.** Comparar solo el mismo origen con inicio local a ±2 h en un reloj circular. La mediana de WASO usa los días 3 a 35 anteriores, con tres registros como mínimo. La observación repetida requiere el último valor y al menos otro en los tres días de calendario finales. El filtro heredado exige simultáneamente 45 min, 1,5 veces la referencia y 20 min sobre ella. Un cambio aislado queda como información.
5. **Sensores.** `lib/daily.mjs` define unidad y rango técnico de cada agregado ficticio. Una lectura inválida no se sustituye por cero. Se compara con al menos cinco valores previos. Una tendencia exige tres días consecutivos más allá de tres desviaciones absolutas medianas en una dirección, con una unidad mínima. Los bloques retrospectivos de 7 o 30 días exigen tres valores, muestran su recuento y no equivalen a semanas o meses completos. Los pasos son del día anterior al inicio del episodio. La comparación exploratoria separa días a ambos lados de la mediana de pasos, elimina empates y exige 14 pares con cinco por grupo. No controla factores de confusión.
6. **Interfaz.** `src/app.mjs` recalcula al abrir, volver a primer plano o cambiar de escenario. El historial puede mostrar mediciones antiguas con su fecha. No hay ejecución diaria en segundo plano. La exclusión reversible se guarda por escenario y fecha y no entrena un modelo. El diario queda separado. `sw.js` solo almacena una lista fija de archivos estáticos. Incrementar su versión al cambiar recursos. Cerrar pestañas antiguas para activar la actualización.
7. **Privacidad.** `lib/ai-contract.mjs` selecciona campos para la vista previa. No usar texto del diario. Los datos del simulador se regeneran, no existe almacén clínico ni copia de seguridad cifrada. La versión real necesitará almacenamiento protegido por iOS, gestión de claves y pruebas de restauración antes de aceptar datos.

## Contrato de un descanso de prueba

```json
{
  "lastSyncAt": "2026-03-16T12:00:00Z",
  "nights": [{
    "source": "demo", "date": "2026-03-16",
    "start": "2026-03-16T03:00:00Z", "end": "2026-03-16T10:00:00Z",
    "complete": true, "worn": true, "wearCoverage": 0.96,
    "recordedMinutes": 420, "sleepMinutes": 398, "wasoMinutes": 22,
    "metrics": {"pulse": 58, "hrv": 45, "spo2": 97, "stress": 38, "steps": 6300}
  }]
}
```

Los minutos del intervalo son sueño más vigilia interna. Las métricas se vinculan al episodio por simplificación del simulador. El contrato real deberá añadir intervalo propio, método, unidad, dispositivo, calidad y hora de recepción por sensor. No asignar RMSSD a un valor HRV cuyo método sea desconocido. Una señal ausente no demuestra que se haya quitado el reloj.

## Límites deliberados

Los filtros son experimentales. El mínimo de 240 minutos de registro, 120 de sueño y 80 % de cobertura puede excluir una noche corta auténtica. No aplicar estos criterios como límites médicos. No se diagnostica estrés psicológico ni recuperación y no se generan avisos clínicos. El motor aún no identifica automáticamente turnos variables, siestas, viajes o descansos fragmentados en varios episodios.

## 0.6 · Sesión privada

La ruta real/ y el simulador tienen interfaces y estados separados. archive.mjs lee el contenedor. health.mjs normaliza, separa orígenes y filtra conflictos. import-worker.mjs conserva las muestras en memoria hasta liberar la sesión. report.mjs genera comparaciones y explicaciones sin usar los datos ficticios. ble.mjs e ios/Pulse.swift procesan pulso estándar. watch/page/read.js es independiente de las otras vías. El perfil de calidad de los archivos importados permite descripciones, nunca veredictos de uso ni alertas. Ver [límites](REAL-DATA.md).
