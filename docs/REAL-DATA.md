# Mis datos · 0.6

## Primer uso

1. Sincronizar Zepp y comprobar en Salud que aparecen las mediciones deseadas con su origen.
2. En la [app Salud de Apple](https://support.apple.com/es-es/guide/iphone/iph5ede58c3d/ios), abrir el perfil, exportar todos los datos y guardar el fichero en el propio dispositivo. El ZIP puede incluir información privada ajena al reloj.
3. Abrir la [sesión privada](https://health-watch-rho.vercel.app/real/) en Safari y seleccionar el archivo. Si falla la descompresión, extraerlo en Archivos y elegir el XML principal, excluyendo el documento clínico CDA. Seleccionar Zepp si está disponible. Si no aparece, revisar permisos y sincronización. Una exportación no puede recuperar campos que nunca se escribieron en Salud.
4. Si se necesita ayuda, revisar el diagnóstico antes de copiarlo. Incluye nombres de categorías y recuentos por intervalos. No incluye valores, identificadores, nombre del origen, horas ni fechas. El portapapeles del sistema puede estar sincronizado. No hay envío al asistente desde Pulso.
5. Vaciar sesión antes de dejar el teléfono a otra persona. El ZIP original permanece bajo control del usuario en Archivos.

## Comparativa funcional

| Servicio consultado | Función de referencia | Alternativa local y diferencia |
|---|---|---|
| [Zepp Aura Premium](https://eu.amazfit.com/pages/zepp-aura) | Informes detallados y recomendaciones personalizadas | Último bloque, fases, despertares explícitos, pulso durante el bloque y cuatro explicaciones con reglas. No hay IA remota ni contenido de audio. |
| [Oura](https://support.ouraring.com/hc/en-us/articles/4408961184147-General-FAQs) y [tendencias](https://support.ouraring.com/hc/en-us/articles/360055983614-Using-Trends) | Análisis detallados, evolución y referencias personales | Comparaciones de dos bloques de 7 o 30 días. Se muestran los días observados y se omiten medianas con menos de medio periodo. |
| [WHOOP Recovery Impacts](https://support.whoop.com/s/article/Recovery-Insights?language=en_US) | Comparar hábitos y recuperación | Comparar descanso tras trabajar o librar, con etiquetas voluntarias de sesión y horarios similares. Análisis independiente de actividad previa. Sin puntuación de recuperación. |

Se han implementado funciones propias a partir de ideas públicas. Estos cálculos no reproducen los algoritmos comerciales y no acreditan equivalencia ni superioridad clínica.

## Lectura y límites

- Se procesan fragmentos del ZIP o XML en un proceso del navegador separado de la interfaz. El ZIP admite un único XML principal, formato ZIP clásico almacenado o comprimido con deflate, sin contraseña ni ZIP64. Se verifica CRC. Límites de 2 GB y 300 000 registros recientes. Un teléfono puede quedarse sin memoria antes. El lector está diseñado para las etiquetas Record de Apple, no para validar XML genérico.
- Se consideran 91 días hacia atrás desde la apertura. Se conservan marcas de tiempo con su desplazamiento. Los nombres de origen se mantienen separados. Una aplicación podría agrupar varios dispositivos en una misma fuente. No se asume que todo provenga de una muñeca concreta.
- Se buscan sueño, pulso, pulso en reposo, variabilidad SDNN, saturación, respiración, pasos, energía activa, distancia, minutos de ejercicio y pulso medio caminando. Algunas categorías pueden faltar. No se equipara la variabilidad SDNN con RMSSD ni se reconstruye el estrés desde ella.
- Se descartan registros futuros, unidades no admitidas y conflictos en el mismo intervalo. La vigilia requiere segmentos explícitos entre tramos de sueño contiguos. Un hueco puede fragmentar un descanso. Un bloque puede ser siesta. Para la comparación de turnos se exige un solo bloque por fecha de fin y cinco observaciones por grupo a ±2 horas del inicio de referencia. Los umbrales son heurísticos. Los días incompletos pueden sesgar los resultados, por lo que se evitan alertas y diagnósticos.
- El informe se calcula por origen. Las ventanas terminan en la fecha del último dato de ese origen. El análisis de pasos usa el día civil previo al inicio y puede dividir turnos que crucen medianoche.
- Datos y etiquetas solo en memoria de la página y el proceso de lectura. Sin persistencia de mediciones ni envío por red. El código de la web y el modelo OCR son recursos públicos que pueden almacenarse en caché. El alojamiento recibe las solicitudes normales de acceso a la página. La fuente privada permanece separada de la demostración y su diario.

## Prueba directa de 60 segundos

En Windows y un navegador compatible con [Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth), abrir Mis datos y pulsar Buscar mi reloj. Seleccionar solo el dispositivo propio. Cancelar si pide vincular. La conexión puede interrumpir Zepp temporalmente. No desvincular ni restablecer. El selector muestra solo anuncios compatibles con el servicio estándar de pulso o el prefijo Amazfit. No encontrarlo no prueba incompatibilidad.

Se consultan modelo y batería si son legibles y se intenta la suscripción al [servicio de pulso estándar](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/HRS_v1.0/out/en/index-en.html). Los valores sin contacto indicado como válido se distinguen de los que confirman contacto. Una señal explícita de falta de contacto se descarta. El dato caduca a los diez segundos. No hay recuperación de históricos por esta vía. Detener o salir de la vista desconecta la sesión. En iOS existe código nativo separado, pendiente de firma e instalación.
