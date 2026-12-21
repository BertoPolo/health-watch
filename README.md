# Pulso · Health Watch 0.4

[Simulador](https://health-watch-rho.vercel.app/) de análisis local. Todos los registros son ficticios. El reloj personal sigue sin identificar. Mantén Zepp instalado y vinculado.

## Probar en Windows

Con Python 3.11 o posterior desde la raíz del proyecto, ejecuta `py -m http.server 4182 --bind 127.0.0.1` y abre http://127.0.0.1:4182/ en Chrome o Edge. No hacen falta cuenta, claves, Apple Salud ni dispositivos. En móvil usa el enlace HTTPS. Tras la primera carga completa se guardan los archivos de la aplicación para recargarla sin red, sujeto a la política de almacenamiento del navegador.

- Selecciona «Fecha duplicada» y comprueba que no hay interpretación. Cambia a «WASO alto tres noches» y prueba a excluir el último descanso y volver a incluirlo.
- En «Tres meses de historial», abre Histórico, elige 30 días y revisa el número de registros. En Asistente compara actividad previa y minutos de vigilia tras conciliar el sueño (WASO).
- El asistente local ofrece seis preguntas cerradas. Copiar el resumen es voluntario. La aplicación no lo envía a nadie. El diario de prueba conserva hasta 20 notas **sin cifrar** en el navegador. No introduzcas datos clínicos ni identificadores.
- La sonda nativa y la utilidad Windows están separadas del simulador. No hay sincronización de salud ni avisos reales.

## Pruebas

Con Node.js 22 o 24 ejecuta `node --test`. Con Python ejecuta `py -m unittest discover -s tests`. Para la prueba opcional de navegador instala Playwright para Python en un entorno virtual con `py -m pip install playwright==1.55.0`, deja Chrome en la ruta de ejecutables y el servidor local activo y ejecuta `py tests/browser.py`. La integración continua usa un navegador de Linux. Los pasos de compilación con el SDK del simulador de iOS se encuentran en [.github/workflows/tests.yml](.github/workflows/tests.yml).

## Documentación

- [Arquitectura, decisiones y límites](docs/ARCHITECTURE.md)
- [Cambios, pruebas y prioridades](docs/ROADMAP.md)
- [Comunicación directa, iOS y alarmas](docs/DIRECT-BLE.md)
- [Prueba opcional desde Windows](docs/BLUETOOTH-WINDOWS.md)
- [Asistente y privacidad](docs/AI-INTEGRATION.md)

No publiques datos de salud, identificadores Bluetooth, claves ni archivos de firma. Mantén cualquier exportación privada fuera del repositorio y de la carpeta servida por HTTP.
