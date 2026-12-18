import Foundation

struct Traveler: Identifiable, Codable, Hashable {
    var id = UUID()
    var name: String
}

struct Expense: Identifiable, Codable, Hashable {
    var id = UUID()
    var title: String
    var amountCents: Int
    var paidBy: UUID
    var participants: [UUID]
    var date = Date()
    /// Nombre del archivo JPEG dentro de la carpeta de tickets (nil si no hay foto).
    var photoFile: String?
}

struct Trip: Identifiable, Codable, Hashable {
    var id = UUID()
    var name: String
    var travelers: [Traveler] = []
    var expenses: [Expense] = []

    func travelerName(_ id: UUID) -> String {
        travelers.first { $0.id == id }?.name ?? "—"
    }

    var totalCents: Int { expenses.reduce(0) { $0 + $1.amountCents } }
}

enum Money {
    private static let formatter: NumberFormatter = {
        let f = NumberFormatter()
        f.numberStyle = .currency
        f.currencyCode = "EUR"
        f.locale = Locale(identifier: "es_ES")
        return f
    }()

    static func format(_ cents: Int) -> String {
        formatter.string(from: NSNumber(value: Double(cents) / 100)) ?? "\(cents) c"
    }

    /// Acepta "12,50" o "12.50". Devuelve nil si no es un importe positivo.
    static func parseCents(_ text: String) -> Int? {
        let t = text.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".")
        guard let v = Double(t), v > 0, v < 10_000_000 else { return nil }
        return Int((v * 100).rounded())
    }
}
