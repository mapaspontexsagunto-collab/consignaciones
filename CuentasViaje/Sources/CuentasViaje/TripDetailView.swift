import SwiftUI

struct TripDetailView: View {
    @Environment(Store.self) private var store
    let tripID: UUID

    @State private var showingTraveler = false
    @State private var travelerName = ""
    @State private var showingRename = false
    @State private var renameText = ""
    @State private var editing: ExpenseTarget?
    @State private var blockedMessage: String?

    var body: some View {
        if let trip = store.trip(tripID) {
            List {
                Section("Viajeros") {
                    if trip.travelers.isEmpty {
                        Text("Añade al menos un viajero para registrar gastos.")
                            .foregroundStyle(.secondary)
                    }
                    ForEach(trip.travelers) { t in
                        Text(t.name)
                    }
                    .onDelete { offsets in
                        for o in offsets {
                            let id = trip.travelers[o].id
                            if !store.removeTraveler(tripID, travelerID: id) {
                                blockedMessage = "No se puede quitar a \(trip.travelers[o].name): aparece en algún gasto."
                            }
                        }
                    }
                    Button { travelerName = ""; showingTraveler = true } label: {
                        Label("Añadir viajero", systemImage: "person.badge.plus")
                    }
                }

                Section("Gastos · \(Money.format(trip.totalCents))") {
                    if trip.expenses.isEmpty {
                        Text("Todavía no hay gastos.").foregroundStyle(.secondary)
                    }
                    ForEach(trip.expenses) { e in
                        Button { editing = ExpenseTarget(expense: e) } label: {
                            ExpenseRow(trip: trip, expense: e)
                        }
                        .buttonStyle(.plain)
                    }
                    .onDelete { offsets in
                        let ids = offsets.map { trip.expenses[$0].id }
                        ids.forEach { store.deleteExpense(tripID, expenseID: $0) }
                    }
                    Button { editing = ExpenseTarget(expense: nil) } label: {
                        Label("Nuevo gasto", systemImage: "plus.circle")
                    }
                    .disabled(trip.travelers.isEmpty)
                }

                Section {
                    NavigationLink {
                        SettlementView(tripID: tripID)
                    } label: {
                        Label("Liquidación y PDF", systemImage: "scalemass")
                    }
                }
            }
            .navigationTitle(trip.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                Button { renameText = trip.name; showingRename = true } label: { Image(systemName: "pencil") }
            }
            .alert("Nuevo viajero", isPresented: $showingTraveler) {
                TextField("Nombre", text: $travelerName)
                Button("Añadir") { store.addTraveler(tripID, name: travelerName) }
                Button("Cancelar", role: .cancel) {}
            }
            .alert("Renombrar viaje", isPresented: $showingRename) {
                TextField("Nombre", text: $renameText)
                Button("Guardar") { store.renameTrip(tripID, to: renameText) }
                Button("Cancelar", role: .cancel) {}
            }
            .alert("Aviso", isPresented: Binding(get: { blockedMessage != nil }, set: { if !$0 { blockedMessage = nil } })) {
                Button("Vale", role: .cancel) {}
            } message: {
                Text(blockedMessage ?? "")
            }
            .sheet(item: $editing) { target in
                ExpenseFormView(tripID: tripID, existing: target.expense)
            }
        } else {
            Text("Viaje no encontrado")
        }
    }
}

struct ExpenseTarget: Identifiable {
    let id = UUID()
    let expense: Expense?
}

private struct ExpenseRow: View {
    @Environment(Store.self) private var store
    let trip: Trip
    let expense: Expense

    var body: some View {
        HStack {
            if let img = store.loadPhoto(expense.photoFile) {
                Image(uiImage: img)
                    .resizable().scaledToFill()
                    .frame(width: 44, height: 44)
                    .clipShape(RoundedRectangle(cornerRadius: 6))
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(expense.title).font(.headline)
                Text("Pagó \(trip.travelerName(expense.paidBy)) · \(expense.participants.count) participan")
                    .font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Text(Money.format(expense.amountCents)).monospacedDigit()
        }
        .contentShape(Rectangle())
    }
}
