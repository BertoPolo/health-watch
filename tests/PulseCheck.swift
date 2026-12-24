import Foundation
@main struct PulseCheck {
    static func main() {
        precondition(Pulse(Data([0, 62]))?.bpm == 62)
        precondition(Pulse(Data([0, 62]))?.contact == nil)
        precondition(Pulse(Data([7, 4, 1]))?.bpm == 260)
        precondition(Pulse(Data([6, 62]))?.contact == true)
        precondition(Pulse(Data([24, 80, 5, 0, 1, 2]))?.bpm == 80)
        for bytes: [UInt8] in [[], [0], [1, 42], [4, 61], [8, 92], [16, 62, 1], [0, 0], [32, 63]] {
            precondition(Pulse(Data(bytes)) == nil)
        }
        print("Pulso BLE · controles correctos")
    }
}
