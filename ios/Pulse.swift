import Foundation

// Bluetooth SIG 2A37. Un sensor sin detección de contacto no acredita uso.
struct Pulse {
    let bpm: Int
    let contact: Bool?

    init?(_ data: Data) {
        let bytes = [UInt8](data)
        guard bytes.count >= 2 else { return nil }
        let flags = bytes[0]
        guard flags & 0xE0 == 0, flags & 6 != 4 else { return nil }
        let wide = flags & 1 != 0
        guard !wide || bytes.count >= 3 else { return nil }
        let value = Int(bytes[1]) + (wide ? Int(bytes[2]) * 256 : 0)
        let remaining = bytes.count - (wide ? 3 : 2) - (flags & 8 != 0 ? 2 : 0)
        if flags & 16 != 0 {
            guard remaining >= 2, remaining.isMultiple(of: 2) else { return nil }
        } else if remaining != 0 { return nil }
        guard (1...300).contains(value) else { return nil }
        bpm = value
        contact = flags & 4 == 0 ? nil : true
    }
}
