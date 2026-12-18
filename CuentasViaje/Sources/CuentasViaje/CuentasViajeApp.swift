import SwiftUI

@main
struct CuentasViajeApp: App {
    @State private var store = Store()

    var body: some Scene {
        WindowGroup {
            TripsView()
                .environment(store)
        }
    }
}
