import SwiftUI

struct SettlementView: View {
    @Environment(Store.self) private var store
    let tripID: UUID
    @State private var pdfURL: URL?
    @State private var pdfFailed = false

    var body: some View {
        if let trip = store.trip(tripID) {
            let balances = Settlement.balances(travelers: trip.travelers, expenses: trip.expenses)
            let transfers = Settlement.simplify(balances)
            List {
                Section("Resumen") {
                    row("Total gastado", Money.format(trip.totalCents))
                    if !trip.travelers.isEmpty {
                        row("Media por viajero", Money.format(trip.totalCents / trip.travelers.count))
                    }
                }
                Section("Saldos") {
                    ForEach(trip.travelers) { t in
                        let b = balances[t.id] ?? 0
                        HStack {
                            Text(t.name)
                            Spacer()
                            Text(Money.format(b)).monospacedDigit()
                                .foregroundStyle(b > 0 ? .green : (b < 0 ? .red : .secondary))
                        }
                    }
                }
                Section("Quién paga a quién") {
                    if transfers.isEmpty {
                        Text("Todo está saldado.").foregroundStyle(.secondary)
                    }
                    ForEach(transfers) { tr in
                        HStack {
                            Text("\(trip.travelerName(tr.from)) → \(trip.travelerName(tr.to))")
                            Spacer()
                            Text(Money.format(tr.cents)).monospacedDigit()
                        }
                    }
                }
                Section("PDF") {
                    Button {
                        pdfURL = PDFExporter.export(trip: trip, store: store)
                        pdfFailed = pdfURL == nil
                    } label: {
                        Label("Generar PDF", systemImage: "doc.richtext")
                    }
                    if let pdfURL {
                        ShareLink(item: pdfURL) {
                            Label("Compartir / guardar PDF", systemImage: "square.and.arrow.up")
                        }
                    }
                    if pdfFailed {
                        Text("No se pudo generar el PDF.").foregroundStyle(.red)
                    }
                }
            }
            .navigationTitle("Liquidación")
            .onChange(of: trip) { _, _ in pdfURL = nil }
        } else {
            Text("Viaje no encontrado")
        }
    }

    private func row(_ label: String, _ value: String) -> some View {
        HStack { Text(label); Spacer(); Text(value).monospacedDigit() }
    }
}
