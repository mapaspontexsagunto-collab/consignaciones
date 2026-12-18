// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "CuentasViaje",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "CuentasViaje", targets: ["CuentasViaje"]),
    ],
    targets: [
        .target(name: "CuentasViaje"),
    ],
    swiftLanguageModes: [.v5]
)
