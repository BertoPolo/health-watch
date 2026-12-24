# Pulso · Health Watch 0.6

[Mis datos](https://health-watch-rho.vercel.app/real/) permite leer en memoria un ZIP o XML de Salud. Abre esta sección en el iPhone, sincroniza Zepp y exporta desde Salud → perfil → Exportar todos los datos de salud. Guarda el archivo en el propio teléfono y selecciónalo en Pulso. Elige la fuente de las mediciones. No subas el ZIP a GitHub ni lo compartas por chat.

El [simulador](https://health-watch-rho.vercel.app/) sigue usando datos ficticios. El lector de imágenes es independiente. Hay una prueba Bluetooth para Windows y prototipos nativos para iOS y Zepp OS. El objetivo actual es el Amazfit Active 2 Round NFC A2433. No se ha validado con una unidad física. Mantén Zepp instalado y vinculado.

## Probar en Windows

Con Node 22 o 24 y Python 3.11 o posterior desde la raíz del proyecto, ejecuta `npm install --ignore-scripts`, luego `npm run build` y `py -m http.server 4182 --directory dist --bind 127.0.0.1` y abre http://127.0.0.1:4182/ en Chrome o Edge. El simulador no requiere cuentas, claves, Apple Salud ni dispositivos. En móvil usa el enlace HTTPS. Tras la primera carga completa se guardan los archivos de la aplicación para recargarla sin red, sujeto a la política de almacenamiento del navegador.

- Selecciona «Fecha duplicada» y comprueba que no hay interpretación. Cambia a «WASO alto tres noches» y prueba a excluir el último descanso y volver a incluirlo.
- En «Tres meses de historial», abre Histórico, elige 30 días y revisa el número de registros. En Asistente compara actividad previa y minutos de vigilia tras conciliar el sueño (WASO).
- El asistente local ofrece seis preguntas cerradas. Copiar el resumen es voluntario. La aplicación no lo envía a nadie. El diario de prueba conserva hasta 20 notas **sin cifrar** en el navegador. No introduzcas datos clínicos ni identificadores.
- La sonda nativa y la utilidad Windows están separadas del simulador. No hay sincronización automática ni avisos reales.

## Lector local y contexto

«Leer captura» descarga el motor desde este mismo sitio cuando se selecciona una imagen. Tras una lectura correcta puede volver a usarse sin conexión mientras se conserve la caché. Los campos se presentan para revisión y quedan fuera de los análisis y del diario. Pulsa «Borrar lectura» al terminar. [Alcance y pruebas](docs/OCR.md).

En Sueño se compara la hora de inicio de días seguidos durante 14 días. En Salud se puede indicar la sensación del momento sin modificar el sensor ni convertir el índice en un diagnóstico.

## Pruebas

Con Node.js 22 o 24 ejecuta `node --test`. Con Python ejecuta `py -m unittest discover -s tests`. Para la prueba opcional de navegador instala Playwright para Python en un entorno virtual con `py -m pip install playwright==1.55.0`, deja Chrome en la ruta de ejecutables y el servidor local activo y ejecuta `py tests/browser.py` y `py tests/reader.py`. Verifica también `py tests/private.py`. La integración continua prueba Chromium y la vista privada con WebKit emulando el iPhone 11 en Linux. Los pasos de compilación con el SDK del simulador de iOS se encuentran en [.github/workflows/tests.yml](.github/workflows/tests.yml).

## Documentación

- [Sesión privada y funciones comparadas](docs/REAL-DATA.md)
- [Prueba nativa del reloj](watch/README.md)

- [Arquitectura, decisiones y límites](docs/ARCHITECTURE.md)
- [Cambios, pruebas y prioridades](docs/ROADMAP.md)
- [Comunicación directa, iOS y alarmas](docs/DIRECT-BLE.md)
- [Prueba opcional desde Windows](docs/BLUETOOTH-WINDOWS.md)
- [Asistente y privacidad](docs/AI-INTEGRATION.md)

No publiques datos de salud, identificadores Bluetooth, claves ni archivos de firma. Mantén cualquier exportación privada fuera del repositorio y de la carpeta servida por HTTP.
