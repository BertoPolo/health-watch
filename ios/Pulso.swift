import SwiftUI
import CoreBluetooth

// Prototipo de diagnóstico en primer plano. Sin persistencia ni tráfico de red.
final class Probe: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    @Published var status = "Sin conexión"
    @Published var found: [CBPeripheral] = []
    @Published var results: [String] = []
    @Published var pulse = "Sin pulso reciente"
    private var expiry: Timer?
    private var notification: CBCharacteristic?
    private var central: CBCentralManager?
    private var device: CBPeripheral?
    private var requested = false
    private var timer: Timer?
    private let fields = ["180A": "2A24", "180F": "2A19", "180D": "2A37"]

    func scan() {
        stop()
        requested = true
        found = []
        results = []
        if central == nil {
            central = CBCentralManager(delegate: self, queue: .main)
        } else if let manager = central {
            centralManagerDidUpdateState(manager)
        }
    }

    private func timeout(_ seconds: TimeInterval) {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in
            self?.stop()
        }
    }

    func stop() {
        requested = false
        expiry?.invalidate()
        pulse = "Sin pulso reciente"
        if let field = notification, field.isNotifying, device?.state == .connected {
            device?.setNotifyValue(false, for: field)
        }
        notification = nil
        timer?.invalidate()
        if central?.state == .poweredOn {
            central?.stopScan()
            if let device = device { central?.cancelPeripheralConnection(device) }
        }
        device = nil
        status = "Detenido"
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .unknown || central.state == .resetting { return }
        guard central.state == .poweredOn else {
            stop()
            status = "Bluetooth no disponible. Revisa permisos y estado."
            return
        }
        guard requested else { return }
        status = "Buscando durante 12 segundos…"
        central.scanForPeripherals(withServices: nil)
        timeout(12)
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) {
        guard requested, peripheral.name != nil,
              !found.contains(where: { $0.identifier == peripheral.identifier }) else { return }
        found.append(peripheral)
    }

    func inspect(_ peripheral: CBPeripheral) {
        stop()
        guard central?.state == .poweredOn else { return }
        device = peripheral
        results = []
        status = "Conectando…"
        timeout(60)
        central?.connect(peripheral)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard peripheral === device else { return }
        status = "Consultando servicios estándar…"
        peripheral.delegate = self
        peripheral.discoverServices(fields.keys.map { CBUUID(string: $0) })
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        guard peripheral === device else { return }
        stop()
        status = "No se pudo conectar"
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        if peripheral === device { stop() }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard peripheral === device else { return }
        guard error == nil, let services = peripheral.services, !services.isEmpty else {
            results.append("Sin servicios estándar accesibles")
            stop()
            return
        }
        for service in services {
            if let field = fields[service.uuid.uuidString] {
                peripheral.discoverCharacteristics([CBUUID(string: field)], for: service)
            }
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard peripheral === device else { return }
        guard error == nil, let field = service.characteristics?.first(where: {
            $0.uuid.uuidString == fields[service.uuid.uuidString] && $0.properties.contains(service.uuid.uuidString == "180D" ? .notify : .read)
        }) else {
            results.append("Sin lectura disponible en \(service.uuid)")
            return
        }
        if field.uuid.uuidString == "2A37" {
            notification = field
            peripheral.setNotifyValue(true, for: field)
        } else {
            peripheral.readValue(for: field)
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor field: CBCharacteristic, error: Error?) {
        guard peripheral === device, field === notification else { return }
        status = error == nil && field.isNotifying ? "Escuchando pulso" : "Pulso no disponible"
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor field: CBCharacteristic, error: Error?) {
        guard peripheral === device else { return }
        if field.uuid.uuidString == "2A37" {
            guard field === notification else { return }
            expiry?.invalidate()
            guard error == nil, let data = field.value, let sample = Pulse(data) else {
                pulse = "Sin muestra fiable"
                return
            }
            pulse = String(sample.bpm) + " lpm" + (sample.contact == true ? " · contacto indicado" : " · contacto desconocido")
            expiry = Timer.scheduledTimer(withTimeInterval: 10, repeats: false) { [weak self] _ in
                self?.pulse = "Sin pulso reciente"
            }
            return
        }
        guard error == nil, let data = field.value else {
            results.append("Lectura no disponible")
            return
        }
        switch field.uuid.uuidString {
        case "2A19" where data.count == 1 && data[0] <= 100:
            results.append("Batería · \(data[0]) %")
        case "2A24":
            if let model = String(data: data, encoding: .utf8), !model.isEmpty {
                results.append("Modelo declarado · \(model.prefix(48))")
            }
        default: results.append("Valor descartado")
        }
    }
}

@main
struct Pulso: App {
    @StateObject private var probe = Probe()
    @State private var selected: CBPeripheral?
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            NavigationStack {
                List {
                    Section("Diagnóstico Bluetooth") {
                        Text(probe.status)
                        Text(probe.pulse)
                        Button("Buscar dispositivos cercanos") { probe.scan() }
                        Button("Detener y desconectar") { probe.stop() }
                        ForEach(probe.results.indices, id: \.self) { Text(probe.results[$0]) }
                    }
                    Section("Elige solo tu reloj. El nombre no verifica la identidad.") {
                        ForEach(probe.found, id: \.identifier) { item in
                            Button(item.name ?? "Sin nombre") { selected = item }
                        }
                    }
                }
                .navigationTitle("Pulso · Prueba")
                .alert("¿Leer modelo, batería y pulso?", isPresented: Binding(
                    get: { selected != nil }, set: { if !$0 { selected = nil } }
                ), presenting: selected) { item in
                    Button("Conectar") { probe.inspect(item) }
                    Button("Cancelar", role: .cancel) {}
                } message: { _ in
                    Text("Se activará la recepción de pulso hasta 60 segundos si está disponible. Puede interrumpir Zepp. Cancela si se solicita emparejamiento.")
                }
            }
            .onChange(of: phase) { phase in if phase == .background { probe.stop() } }
        }
    }
}
