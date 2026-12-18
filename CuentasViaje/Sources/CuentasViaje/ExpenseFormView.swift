import SwiftUI
import PhotosUI

struct ExpenseFormView: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss

    let tripID: UUID
    let existing: Expense?

    @State private var title = ""
    @State private var amountText = ""
    @State private var paidBy: UUID?
    @State private var participants: Set<UUID> = []
    @State private var date = Date()
    @State private var photo: UIImage?
    @State private var photoChanged = false
    @State private var pickerItem: PhotosPickerItem?
    @State private var showingCamera = false
    @State private var loaded = false

    private var travelers: [Traveler] { store.trip(tripID)?.travelers ?? [] }
    private var cents: Int? { Money.parseCents(amountText) }
    private var canSave: Bool {
        !title.trimmingCharacters(in: .whitespaces).isEmpty && cents != nil && paidBy != nil && !participants.isEmpty
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Gasto") {
                    TextField("Descripción (ej. Cena del sábado)", text: $title)
                    TextField("Importe (€)", text: $amountText).keyboardType(.decimalPad)
                    DatePicker("Fecha", selection: $date, displayedComponents: .date)
                }
                Section("Pagado por") {
                    Picker("Pagó", selection: $paidBy) {
                        ForEach(travelers) { t in Text(t.name).tag(Optional(t.id)) }
                    }
                }
                Section("Participan en este gasto") {
                    ForEach(travelers) { t in
                        Toggle(t.name, isOn: Binding(
                            get: { participants.contains(t.id) },
                            set: { on in
                                if on { participants.insert(t.id) } else { participants.remove(t.id) }
                            }))
                    }
                }
                Section("Foto del ticket") {
                    if let photo {
                        Image(uiImage: photo).resizable().scaledToFit().frame(maxHeight: 240)
                        Button("Quitar foto", role: .destructive) { self.photo = nil; photoChanged = true }
                    }
                    PhotosPicker(selection: $pickerItem, matching: .images) {
                        Label("Elegir de la galería", systemImage: "photo")
                    }
                    if UIImagePickerController.isSourceTypeAvailable(.camera) {
                        Button { showingCamera = true } label: {
                            Label("Hacer foto", systemImage: "camera")
                        }
                    }
                }
            }
            .navigationTitle(existing == nil ? "Nuevo gasto" : "Editar gasto")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancelar") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Guardar") { save() }.disabled(!canSave) }
            }
            .onAppear(perform: loadExisting)
            .onChange(of: pickerItem) { _, item in
                guard let item else { return }
                Task {
                    if let data = try? await item.loadTransferable(type: Data.self),
                       let img = UIImage(data: data) {
                        photo = img
                        photoChanged = true
                    }
                }
            }
            .fullScreenCover(isPresented: $showingCamera) {
                CameraPicker { img in
                    photo = img
                    photoChanged = true
                }
                .ignoresSafeArea()
            }
        }
    }

    private func loadExisting() {
        guard !loaded else { return }
        loaded = true
        if let e = existing {
            title = e.title
            amountText = String(format: "%.2f", Double(e.amountCents) / 100)
            paidBy = e.paidBy
            participants = Set(e.participants)
            date = e.date
            photo = store.loadPhoto(e.photoFile)
        } else {
            paidBy = travelers.first?.id
            participants = Set(travelers.map(\.id))
        }
    }

    private func save() {
        guard let cents, let paidBy else { return }
        var photoFile = existing?.photoFile
        if photoChanged {
            store.deletePhoto(photoFile)
            photoFile = photo.flatMap { store.savePhoto($0) }
        }
        // Mantiene el orden original de los viajeros.
        let ordered = travelers.map(\.id).filter { participants.contains($0) }
        var expense = existing ?? Expense(title: "", amountCents: 0, paidBy: paidBy, participants: [])
        expense.title = title.trimmingCharacters(in: .whitespaces)
        expense.amountCents = cents
        expense.paidBy = paidBy
        expense.participants = ordered
        expense.date = date
        expense.photoFile = photoFile
        store.upsertExpense(tripID, expense)
        dismiss()
    }
}

struct CameraPicker: UIViewControllerRepresentable {
    var onImage: (UIImage) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ parent: CameraPicker) { self.parent = parent }

        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let img = info[.originalImage] as? UIImage { parent.onImage(img) }
            parent.dismiss()
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            parent.dismiss()
        }
    }
}
