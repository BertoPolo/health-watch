# Comunicación directa y límites de iOS

## Objetivo A2433 · Active 2 Round NFC

La [declaración europea del Active 2 Round](https://support.amazfit.com/amazfit_active_2%28round%29/imgs/eu-conformity.pdf) indica A2433 y A2437. El [manual de la familia](https://support.amazfit.com/us/amazfit_active_2%28round%29/imgs/electronic_manual.pdf) distingue la versión NFC. La identificación del dispositivo físico sigue pendiente de prueba de conexión. Los [identificadores de Zepp OS](https://docs.zepp.com/docs/reference/related-resources/device-list/) para aplicaciones del reloj no equivalen necesariamente al modelo impreso. El nombre anunciado no prueba la variante.

## Qué está sustentado

| Vía | Evidencia y límite |
|---|---|
| Bluetooth estándar | [Bluetooth SIG](https://www.bluetooth.com/wp-content/uploads/Files/Specification/Assigned_Numbers.pdf) asigna 180A/2A24 a información de dispositivo y modelo, 180F/2A19 a batería. La web e iOS también buscan el servicio de pulso 180D y la característica 2A37. No consta que el reloj los exponga. |
| Zepp OS | [Gadgetbridge para Amazfit](https://gadgetbridge.org/gadgets/wearables/amazfit/) identifica Active 2. Su [lista de funciones](https://gadgetbridge.org/basics/topics/zeppos/) incluye actividad, sueño, pulso, variabilidad, oxígeno, estrés, entrenamientos y funciones de control según dispositivo. No prueba disponibilidad en esta unidad ni en iOS. |
| Aplicación en reloj | La [API Sleep](https://docs.zepp.com/docs/reference/device-app-api/newAPI/sensor/Sleep/) necesita permiso en el reloj. Hay un prototipo local en watch/, sin transferencia al teléfono. |
| iOS | [Core Bluetooth](https://developer.apple.com/documentation/corebluetooth) permite desarrollar un cliente central. Descubrimiento en primer plano, acceso a servicios, soporte en segundo plano y sincronización histórica son pruebas distintas. |
| Alarmas | [AlarmKit](https://developer.apple.com/documentation/alarmkit) documenta alarmas de la propia aplicación. No se ha acreditado acceso general a las alarmas de Reloj. [Atajos](https://support.apple.com/en-il/guide/shortcuts/apd932ff833f/ios) puede ejecutar una automatización al detener una alarma. Una futura acción local podría guardar la hora como contexto, nunca como despertar confirmado. |

## Código abierto

Revisión de la copia histórica de [ZeppOsSupport.java](https://github.com/Freeyourgadget/Gadgetbridge/blob/master/app/src/main/java/nodomain/freeyourgadget/gadgetbridge/service/devices/huami/zeppos/ZeppOsSupport.java), objeto Git 426a35f56fc6ff361515c163018d585ef0e123bf. La cabecera indica AGPL-3.0 o posterior. Separa servicios de configuración, archivos, alarmas y notificaciones. El repositorio de GitHub está archivado y no sustituye al [proyecto actual](https://codeberg.org/Freeyourgadget/Gadgetbridge). Sin código copiado ni portado. La implementación de Android no es una biblioteca para iOS. No se han verificado el intercambio propietario de esta versión, los permisos de lectura ni la recuperación de sesiones.

## Prototipo nativo

El flujo de GitHub Actions intenta construir Pulso.app para simulador arm64 con SwiftUI y Core Bluetooth, sin certificados ni datos personales. Usa un [ejecutor estándar de repositorio público](https://docs.github.com/en/actions/concepts/billing-and-usage). El identificador de aplicación es provisional. La compilación no instala la app ni demuestra conectividad. En Windows se puede lanzar la prueba al subir una rama con solicitud de integración. Para el teléfono todavía faltan firma y aprovisionamiento. No entregar credenciales personales a la integración continua.

La búsqueda es manual y temporal. Elegir un dispositivo por nombre no lo autentica. Confirmar una conexión puede interrumpir Zepp. Cancelar solicitudes de emparejamiento. La suscripción al pulso habilita temporalmente las notificaciones estándar de la característica. No se leen números de serie ni se reconfigura el reloj. No hay sincronización de historial desde Bluetooth. Mantener Zepp hasta comprobar lectura repetible, integridad, reconexión y recuperación.
