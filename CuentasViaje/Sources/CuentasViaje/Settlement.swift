import Foundation

struct Transfer: Identifiable {
    let id = UUID()
    let from: UUID
    let to: UUID
    let cents: Int
}

/// Lógica de reparto en céntimos (enteros) para evitar errores de redondeo.
enum Settlement {
    /// Reparte `total` entre `n` partes; los céntimos sobrantes van a las primeras partes.
    static func splitCents(_ total: Int, _ n: Int) -> [Int] {
        guard n > 0 else { return [] }
        let base = total / n
        let rem = total % n
        return (0..<n).map { $0 < rem ? base + 1 : base }
    }

    /// Saldo por viajero: positivo = le deben dinero, negativo = debe dinero.
    static func balances(travelers: [Traveler], expenses: [Expense]) -> [UUID: Int] {
        var result: [UUID: Int] = [:]
        for t in travelers { result[t.id] = 0 }
        for e in expenses {
            result[e.paidBy, default: 0] += e.amountCents
            let shares = splitCents(e.amountCents, e.participants.count)
            for (i, p) in e.participants.enumerated() {
                result[p, default: 0] -= shares[i]
            }
        }
        return result
    }

    private struct Entry {
        let id: UUID
        var cents: Int
    }

    /// Reduce los saldos a pocas transferencias (máximo n-1).
    static func simplify(_ balance: [UUID: Int]) -> [Transfer] {
        func ordered(_ items: [Entry]) -> [Entry] {
            items.sorted { $0.cents != $1.cents ? $0.cents > $1.cents : $0.id.uuidString < $1.id.uuidString }
        }
        var creditors = ordered(balance.filter { $0.value > 0 }.map { Entry(id: $0.key, cents: $0.value) })
        var debtors = ordered(balance.filter { $0.value < 0 }.map { Entry(id: $0.key, cents: -$0.value) })
        var transfers: [Transfer] = []
        var i = 0, j = 0
        while i < debtors.count && j < creditors.count {
            let amount = min(debtors[i].cents, creditors[j].cents)
            if amount > 0 {
                transfers.append(Transfer(from: debtors[i].id, to: creditors[j].id, cents: amount))
            }
            debtors[i].cents -= amount
            creditors[j].cents -= amount
            if debtors[i].cents == 0 { i += 1 }
            if creditors[j].cents == 0 { j += 1 }
        }
        return transfers
    }
}
