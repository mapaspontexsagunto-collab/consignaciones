import Foundation
import Observation
import UIKit

/// Almacén local: viajes en un JSON y fotos de tickets como JPEG en Documentos.
@Observable
final class Store {
    var trips: [Trip] = []

    @ObservationIgnored private let fileURL: URL
    @ObservationIgnored let photosDir: URL

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        fileURL = docs.appendingPathComponent("viajes.json")
        photosDir = docs.appendingPathComponent("Tickets", isDirectory: true)
        try? FileManager.default.createDirectory(at: photosDir, withIntermediateDirectories: true)
        load()
    }

    // MARK: Persistencia

    private func load() {
        guard let data = try? Data(contentsOf: fileURL),
              let decoded = try? JSONDecoder().decode([Trip].self, from: data) else { return }
        trips = decoded
    }

    func save() {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        if let data = try? encoder.encode(trips) {
            try? data.write(to: fileURL, options: .atomic)
        }
    }

    // MARK: Viajes

    func trip(_ id: UUID) -> Trip? { trips.first { $0.id == id } }

    private func index(_ id: UUID) -> Int? { trips.firstIndex { $0.id == id } }

    func addTrip(name: String) {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !n.isEmpty else { return }
        trips.insert(Trip(name: n), at: 0)
        save()
    }

    func renameTrip(_ id: UUID, to name: String) {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !n.isEmpty, let i = index(id) else { return }
        trips[i].name = n
        save()
    }

    func deleteTrip(_ id: UUID) {
        guard let i = index(id) else { return }
        for e in trips[i].expenses { deletePhoto(e.photoFile) }
        trips.remove(at: i)
        save()
    }

    // MARK: Viajeros

    func addTraveler(_ tripID: UUID, name: String) {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !n.isEmpty, let i = index(tripID) else { return }
        trips[i].travelers.append(Traveler(name: n))
        save()
    }

    /// Devuelve false si el viajero aparece en algún gasto (no se puede borrar).
    @discardableResult
    func removeTraveler(_ tripID: UUID, travelerID: UUID) -> Bool {
        guard let i = index(tripID) else { return false }
        let used = trips[i].expenses.contains { $0.paidBy == travelerID || $0.participants.contains(travelerID) }
        if used { return false }
        trips[i].travelers.removeAll { $0.id == travelerID }
        save()
        return true
    }

    // MARK: Gastos

    func upsertExpense(_ tripID: UUID, _ expense: Expense) {
        guard let i = index(tripID) else { return }
        if let k = trips[i].expenses.firstIndex(where: { $0.id == expense.id }) {
            trips[i].expenses[k] = expense
        } else {
            trips[i].expenses.insert(expense, at: 0)
        }
        save()
    }

    func deleteExpense(_ tripID: UUID, expenseID: UUID) {
        guard let i = index(tripID),
              let k = trips[i].expenses.firstIndex(where: { $0.id == expenseID }) else { return }
        deletePhoto(trips[i].expenses[k].photoFile)
        trips[i].expenses.remove(at: k)
        save()
    }

    // MARK: Fotos de tickets

    func savePhoto(_ image: UIImage) -> String? {
        let small = image.resized(maxSide: 1600)
        guard let data = small.jpegData(compressionQuality: 0.7) else { return nil }
        let name = UUID().uuidString + ".jpg"
        do {
            try data.write(to: photosDir.appendingPathComponent(name), options: .atomic)
            return name
        } catch {
            return nil
        }
    }

    func loadPhoto(_ name: String?) -> UIImage? {
        guard let name else { return nil }
        return UIImage(contentsOfFile: photosDir.appendingPathComponent(name).path)
    }

    func deletePhoto(_ name: String?) {
        guard let name else { return }
        try? FileManager.default.removeItem(at: photosDir.appendingPathComponent(name))
    }
}

extension UIImage {
    func resized(maxSide: CGFloat) -> UIImage {
        let longest = max(size.width, size.height)
        guard longest > maxSide else { return self }
        let ratio = maxSide / longest
        let newSize = CGSize(width: size.width * ratio, height: size.height * ratio)
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1
        return UIGraphicsImageRenderer(size: newSize, format: format).image { _ in
            self.draw(in: CGRect(origin: .zero, size: newSize))
        }
    }
}
