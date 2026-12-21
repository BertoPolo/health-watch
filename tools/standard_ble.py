"""Lecturas estándar optativas. Nunca consultar número de serie ni claves."""
BASE = "0000{}-0000-1000-8000-00805f9b34fb"
FIELDS = {
    BASE.format("180a"): (BASE.format("2a24"), "Modelo declarado"),
    BASE.format("180f"): (BASE.format("2a19"), "Batería"),
}


def decode(uuid, data):
    if uuid == BASE.format("2a19") and len(data) == 1 and data[0] <= 100:
        return f"{data[0]} %"
    if uuid == BASE.format("2a24") and 0 < len(data) <= 48:
        try:
            model = data.decode("utf-8").strip()
        except UnicodeDecodeError:
            return None
        if model and model.isprintable():
            return model
    return None


async def read_standard(client):
    results = {}
    for service in client.services:
        entry = FIELDS.get(service.uuid.lower())
        if not entry:
            continue
        uuid, label = entry
        for field in service.characteristics:
            if field.uuid.lower() != uuid or "read" not in field.properties:
                continue
            try:
                value = decode(uuid, await client.read_gatt_char(field))
            except Exception:
                results[label] = "No accesible"
            else:
                results[label] = value or "Valor descartado"
    return results
