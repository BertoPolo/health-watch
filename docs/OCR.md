# Lector de capturas · 0.5

## Qué hace

La pestaña «Leer captura» utiliza Tesseract.js 6.0.1 y el modelo inglés comprimido. Se distribuyen como archivos estáticos del mismo origen mediante [instalación local](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md). El lector carga el motor bajo demanda y procesa la imagen en memoria. Tras la primera ejecución correcta, la caché permite repetir la lectura sin red si el navegador conserva los archivos.

La selección admite PNG, JPEG y WebP hasta 12 MB y 16 megapíxeles. La imagen se ajusta a 1800 píxeles de lado mayor como máximo y se invierte si el fondo es oscuro. Se lee en dos niveles de contraste. Solo se muestran campos permitidos con el mismo valor en ambas pasadas. Los dos intentos comparten modelo y pueden cometer el mismo error. No hay porcentaje de exactitud establecido.

- Modelo alfanumérico con etiqueta de modelo, firmware y versión de ciberseguridad. «Number» (número) no se utiliza para inferir variante.
- Pulso en lpm, saturación en porcentaje, WASO en minutos y variabilidad en ms con etiquetas y unidades reconocidas. El lector no identifica el método de cálculo de variabilidad.
- Si no hay coincidencias, se descarta la extracción. Una etiqueta lejana al valor, texto pequeño, reflejos, compresión y otros diseños o idiomas pueden hacer fallar la lectura. No es un importador general de informes.
- La foto y el texto no se guardan en la aplicación, ni se añaden al diario, al portapapeles, al informe o al asistente. Los resultados siguen visibles hasta que se borren, se seleccione otra foto o se recargue la página. Usar solo la aplicación local o producción, no despliegues de revisión con herramientas de terceros.

## Reproducción

Ejecutar los pasos del README. La prueba tests/reader.py genera imágenes en memoria, revisa los campos y las peticiones del navegador y vuelve a leer tras recargar sin conexión. CHECK_OCR_PHOTOS=1 añade dos fotografías públicas de [OpenCV](https://github.com/opencv/opencv/tree/4.x/samples/data), box.png y box_in_scene.png. La prueba verifica el contenido por SHA-256 antes de comprobar que no produce falsos positivos. No se incluyen capturas personales en GitHub.

## Contexto del descanso

La vista Sueño conserva el reparto de la vigilia interna y compara horas de inicio con distancia circular. Se exigen cinco pares consecutivos disponibles en 14 días. No se recomiendan horarios convencionales ni se inventan los días ausentes. Los bloques de fases son ficticios.

El apartado Salud distingue el índice fisiológico de la percepción momentánea. La sensación se reinicia al cambiar de escenario y no afecta a las mediciones. Referencias de diseño consultadas [estrés diurno de Oura](https://support.ouraring.com/hc/en-us/articles/21205822135315-Daytime-Stress) y [constantes nocturnas de Apple](https://support.apple.com/guide/watch/vitals-apd15aa7ed96/watchos). No se han importado puntuaciones ni algoritmos de esos productos.
