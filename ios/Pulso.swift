import SwiftUI
import CoreBluetooth

// Prototipo de diagnóstico en primer plano. Sin persistencia ni tráfico de red.
final class Probe: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    @Published var status = "Sin conexión"
    @Published var found: [CBPeripheral] = []
    @Published var results: [String] = []
    private var central: CBCentralManager?
    private var device: CBPeripheral?
    private var requested = false
    private var timer: Timer?
    private let fields = ["180A": "2A24", "180F": "2A19"]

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
        timeout(18)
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
            $0.uuid.uuidString == fields[service.uuid.uuidString] && $0.properties.contains(.read)
        }) else {
            results.append("Sin lectura disponible en \(service.uuid)")
            return
        }
        peripheral.readValue(for: field)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor field: CBCharacteristic, error: Error?) {
        guard peripheral === device else { return }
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
                .alert("¿Leer modelo y batería?", isPresented: Binding(
                    get: { selected != nil }, set: { if !$0 { selected = nil } }
                ), presenting: selected) { item in
                    Button("Conectar") { probe.inspect(item) }
                    Button("Cancelar", role: .cancel) {}
                } message: { _ in
                    Text("Puede interrumpir Zepp. Cancela si se solicita emparejamiento.")
                }
            }
            .onChange(of: phase) { phase in if phase == .background { probe.stop() } }
        }
    }
}
