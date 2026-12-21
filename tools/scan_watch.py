#!/usr/bin/env python3
"""Exploración Bluetooth LE de lectura solamente para el Amazfit propio.

No lee datos personales, no escribe características GATT, no solicita claves,
no modifica configuraciones del dispositivo. La exploración opcional de servicios
requiere confirmación en consola y puede interrumpir la sincronización con Zepp.
"""
import argparse
import asyncio
from standard_ble import read_standard

try:
    from bleak import BleakClient, BleakScanner
except ImportError:
    raise SystemExit(
        "Falta Bleak. Instálalo con: py -m pip install 'bleak>=1.0,<4'"
    )


def obscure(identifier: str) -> str:
    """Mostrar identificadores parcialmente ocultos para compartir capturas."""
    return "…" + identifier[-5:] if len(identifier) > 5 else "…"


async def main(inspect: bool, standard: bool) -> None:
    print("Buscando dispositivos Bluetooth LE cercanos durante 12 segundos…")
    try:
        found = await BleakScanner.discover(timeout=12, return_adv=True)
    except Exception as error:
        print(f"Error de exploración: {type(error).__name__}")
        print("Revisa que tu PC tenga Bluetooth LE y esté habilitado.")
        return

    entries = sorted(
        [value for value in found.values()],
        key=lambda pair: (pair[1].local_name or pair[0].name or "").lower(),
    )
    if not entries:
        print("No se han detectado dispositivos. La ausencia no prueba incompatibilidad.")
        print("Comprueba Bluetooth de Windows, distancia, alimentación y si el reloj anuncia BLE.")
        return

    print(f"Detectados: {len(entries)} dispositivos. Los identificadores están ocultos.")
    for idx, (device, advert) in enumerate(entries, start=1):
        name = advert.local_name or device.name or "Sin nombre"
        print(f"  {idx:2}. {name[:45]} | ID {obscure(str(device.address))} | señal {advert.rssi} dBm")

    if not inspect and not standard:
        print("\nExploración terminada: sin conectar ni interactuar con ningún dispositivo.")
        print("Para enumerar servicios GATT (solo después de leer las advertencias):")
        print("  py tools/scan_watch.py --inspect")
        return

    print("\nATENCIÓN: conectar desde Windows podría desconectar temporalmente Zepp.")
    print("No desvincules el reloj ni restablezcas su configuración.")
    selected = input("Número del dispositivo que es TU reloj (0 = cancelar): ").strip()
    if not selected.isdigit() or not 1 <= int(selected) <= len(entries):
        print("Cancelado.")
        return
    action = "leer el modelo y la batería si están disponibles" if standard else "enumerar servicios GATT"
    response = input(f"¿Conectar para {action}? Escribe SI: ").strip().upper()
    if response != "SI":
        print("Cancelado.")
        return
    device = entries[int(selected) - 1][0]
    try:
        async with BleakClient(device, timeout=18) as client:
            if standard:
                print("Si aparece una solicitud de emparejamiento, cancélala.")
                values = await read_standard(client)
                for label, value in values.items():
                    print(f"{label}: {value}")
                if not values:
                    print("Sin características estándar legibles. Esto no descarta compatibilidad.")
                return
            print("Conexión establecida. Servicios disponibles:")
            for service in client.services:
                print(f"  Servicio {service.uuid}: {service.description}")
                for characteristic in service.characteristics:
                    props = ", ".join(characteristic.properties)
                    print(f"    Característica {characteristic.uuid} [{props}]")
            print("Enumeración terminada. No se han leído ni escrito valores.")
    except Exception as error:
        print(f"No se pudo enumerar: {type(error).__name__}")
        print("Puede deberse a cifrado, emparejamiento, falta de anuncios, o conexión con Zepp.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Explorar Bluetooth LE sin modificar el Amazfit")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--standard", action="store_true", help="Pedir permiso para leer modelo y batería")
    mode.add_argument("--inspect", action="store_true", help="Pedir permiso para conectar y enumerar servicios GATT")
    args = parser.parse_args()
    asyncio.run(main(args.inspect, args.standard))
