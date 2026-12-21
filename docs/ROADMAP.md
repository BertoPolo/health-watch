# Seguimiento · 21 de diciembre de 2026

## Cambios de 0.3 a 0.4

- Auditoría de la versión 151ea15. Las 18 pruebas originales pasaban pese a que una copia de la última noche podía producir un patrón y una fecha imposible con uso desconocido resultaba válida. Se corrigió también el identificador de descarga del repositorio en integración continua.
- Validación temporal y de origen, episodios, horarios comparables, exclusión manual, 18 escenarios y cinco métricas auxiliares. Historial con medianas, diario sin sustitución automática de notas, asistente de reglas y caché sin red.
- Windows incorpora lectura opcional estándar. Se añade una sonda Swift independiente. Ninguna lectura física validada.

## Verificación reproducible

41 pruebas de Node.js correctas con Europe/Berlin, America/New_York y Asia/Tokyo. Dos pruebas Python correctas con Bluetooth simulado. Chromium 138 local pasó las seis vistas con 320, 375, 414 y 1280 píxeles de ancho, selección de escenarios, agrupación mensual, exclusión persistente, diario, recarga sin red y copia sin notas ni peticiones externas. Resultados de compilación y repetición remota en [GitHub Actions](https://github.com/BertoPolo/health-watch/actions). No se ha probado Safari, un teléfono ni el reloj real.

## Orden siguiente

1. Confirmar modelo y versión del dispositivo. Comprobar qué servicios expone sin cambiar el vínculo. Validar el prototipo en un teléfono con firma autorizada.
2. Obtener una medición de lectura repetible por una interfaz permitida y documentar su tiempo, método y calidad. Validar por separado sueño, pulso, HRV y actividad contra registros de referencia voluntarios. Sin cobertura conocida no emitir alertas.
3. Antes de importar historiales reales, crear almacenamiento cifrado con restauración probada. Diseñar un adaptador por sensor, distinguir fallos de conexión de ausencia de uso, gestionar zonas, días partidos y duplicados entre fuentes.
4. Medir precisión y falsas alertas en series reales, añadir sensaciones estructuradas y validar las comparaciones de actividad. Posponer aprendizaje automático hasta disponer de suficientes datos y una evaluación independiente.
5. Después, estudiar entrenamientos y rutas, alarmas, notificaciones y ajustes por separado. Sin actualizaciones de firmware ni desvinculación.
