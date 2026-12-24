# Pulso Local · prueba Zepp OS

Miniaplicación independiente orientada a [Active 2 Round de 466 × 466](https://docs.zepp.com/docs/reference/related-resources/device-list/). Usa las variantes físicas de la familia documentadas por Zepp. El identificador de aplicación es provisional y no acredita registro oficial.

Al abrirla se intenta leer [uso](https://docs.zepp.com/docs/reference/device-app-api/newAPI/sensor/Wear/), pasos, [resumen de sueño y número de tramos](https://docs.zepp.com/docs/reference/device-app-api/newAPI/sensor/Sleep/), último pulso, oxígeno con código de éxito e índice de estrés. No inicia una medición. La pantalla es una instantánea. Cierra y vuelve a abrir para repetirla. Si el reloj no confirma uso, se ocultan pulso, saturación e índice, aunque el sistema devuelva datos antiguos. El uso actual no acredita cobertura histórica. No hay almacenamiento, sincronización, componente de teléfono ni red.

## Compilación independiente

La integración continua usa Node y el empaquetador oficial zpm incluido con @zeppos/zeus-cli 1.10.3. Desde el directorio watch en Linux o WSL, con el directorio de instalación fuera del proyecto, ejecutar:

```sh
npm install --prefix "$HOME/pulso-tools" --ignore-scripts --no-audit --no-fund @zeppos/zeus-cli@1.10.3
"$HOME/pulso-tools/node_modules/.bin/zpm" build -p "$PWD"
```

El paquete .zab resultante en dist prueba la compilación, no la ejecución en el reloj. No instalar el identificador de prueba en una unidad personal. Para una prueba física habrá que asignar un identificador de desarrollo propio, verificar permisos y seguir la [vista previa oficial](https://docs.zepp.com/docs/guides/quick-start/preview/) con autorización del propietario. No se han activado cuentas ni modo de desarrollo. No compartir claves ni identificadores.
