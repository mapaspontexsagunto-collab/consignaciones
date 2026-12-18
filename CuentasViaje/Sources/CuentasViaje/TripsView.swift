import SwiftUI

struct TripsView: View {
    @Environment(Store.self) private var store
    @State private var showingNew = false
    @State private var newName = ""

    var body: some View {
        NavigationStack {
            List {
                if store.trips.isEmpty {
                    Text("Todavía no hay viajes. Pulsa + para crear uno.")
                        .foregroundStyle(.secondary)
                }
                ForEach(store.trips) { trip in
                    NavigationLink(value: trip.id) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(trip.name).font(.headline)
                            Text("\(trip.travelers.count) viajeros · \(Money.format(trip.totalCents))")
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        }
                    }
                }
                .onDelete { offsets in
                    let ids = offsets.map { store.trips[$0].id }
                    ids.forEach { store.deleteTrip($0) }
                }
            }
            .navigationTitle("Cuentas de Viaje")
            .navigationDestination(for: UUID.self) { id in
                TripDetailView(tripID: id)
            }
            .toolbar {
                Button { newName = ""; showingNew = true } label: { Image(systemName: "plus") }
            }
            .alert("Nuevo viaje", isPresented: $showingNew) {
                TextField("Nombre del viaje", text: $newName)
                Button("Crear") { store.addTrip(name: newName) }
                Button("Cancelar", role: .cancel) {}
            }
        }
    }
}
