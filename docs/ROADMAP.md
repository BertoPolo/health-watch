# Seguimiento · 21 de diciembre de 2026

## Cambios de 0.3 a 0.4

- Auditoría de la versión 151ea15. Las 18 pruebas originales pasaban pese a que una copia de la última noche podía producir un patrón y una fecha imposible con uso desconocido resultaba válida. Se corrigió también el identificador de descarga del repositorio en integración continua.
- Validación temporal y de origen, episodios, horarios comparables, exclusión manual, 18 escenarios y cinco métricas auxiliares. Historial con medianas, diario sin sustitución automática de notas, asistente de reglas y caché sin red.
- Windows incorpora lectura opcional estándar. Se añade una sonda Swift independiente. Ninguna lectura física validada.

## Verificación reproducible

41 pruebas de Node.js correctas con Europe/Berlin, America/New_York y Asia/Tokyo. Dos pruebas Python correctas con Bluetooth simulado. Chromium 138 local pasó las seis vistas con 320, 375, 414 y 1280 píxeles de ancho, selección de escenarios, agrupación mensual, exclusión persistente, diario, recarga sin red y copia sin notas ni peticiones externas. Resultados de compilación y repetición remota en [GitHub Actions](https://github.com/BertoPolo/health-watch/actions). No se ha probado Safari, un teléfono ni el reloj real.

## Orden siguiente

1. Comprobar qué servicios expone sin cambiar el vínculo. Validar el prototipo en un teléfono con firma autorizada.
2. Obtener una medición de lectura repetible por una interfaz permitida y documentar su tiempo, método y calidad. Validar por separado sueño, pulso, HRV y actividad contra registros de referencia voluntarios. Sin cobertura conocida no emitir alertas.
3. Antes de conservar historiales reales, crear almacenamiento cifrado con restauración probada. Diseñar un adaptador por sensor, distinguir fallos de conexión de ausencia de uso, gestionar zonas, días partidos y duplicados entre fuentes.
4. Medir precisión y falsas alertas en series reales, añadir sensaciones estructuradas y validar las comparaciones de actividad. Posponer aprendizaje automático hasta disponer de suficientes datos y una evaluación independiente.
5. Después, estudiar entrenamientos y rutas, alarmas, notificaciones y ajustes por separado. Sin actualizaciones de firmware ni desvinculación.

## 0.5 · 22 de diciembre de 2026

Lector local aislado, regularidad de horarios con medianoche, desglose de vigilia y percepción de estrés. 21 escenarios. El lector no sustituye al adaptador Bluetooth. Pendientes el contraste con distintas pantallas reales, Safari y el rendimiento en el teléfono. Mantener el requisito de confirmar el modelo explícitamente antes de desarrollar funciones específicas de hardware.

Verificación 0.5 en Chromium local y Node 24. Las 47 pruebas de JavaScript y dos de Python de Bluetooth pasaron. Comprobados los 21 escenarios, recarga sin red, extracción de versiones en una captura real y rechazo de cuatro imágenes públicas ajenas a las mediciones. La verificación con una captura no permite estimar precisión general.

## 0.6 · 24 de diciembre de 2026

Implementados lectura en memoria de Salud, informes por origen, prueba BLE web, recepción de pulso en el prototipo iOS y sonda Zepp OS. 61 pruebas de Node y dos de Python, más pruebas de navegador con datos sintéticos. Se procesó un ZIP con 100 000 muestras de pulso sintéticas en unos 1,3 segundos en Node local. No extrapolar al teléfono. El paquete Zepp OS se ha compilado con zpm. Consultar el resultado actualizado de la integración continua en GitHub.

Prioridad inmediata: obtener el diagnóstico voluntario de compatibilidad de una exportación real y contrastar la misma fecha con Zepp. A continuación comprobar servicios estándar desde Windows. Preparar una prueba física de la miniaplicación con identificador propio si faltan datos. No hay confirmación de lectura de hardware, sesión propietaria ni sincronización automática.
