import UIKit

/// Genera un PDF (A4) con gastos, saldos, transferencias y las fotos de los tickets.
enum PDFExporter {
    private static let pageRect = CGRect(x: 0, y: 0, width: 595.2, height: 841.8)
    private static let margin: CGFloat = 40

    private static func attrs(_ size: CGFloat, bold: Bool = false, align: NSTextAlignment = .left) -> [NSAttributedString.Key: Any] {
        let p = NSMutableParagraphStyle()
        p.alignment = align
        p.lineBreakMode = .byTruncatingTail
        return [
            .font: bold ? UIFont.boldSystemFont(ofSize: size) : UIFont.systemFont(ofSize: size),
            .paragraphStyle: p,
            .foregroundColor: UIColor.black,
        ]
    }

    static func export(trip: Trip, store: Store) -> URL? {
        let safe = trip.name.components(separatedBy: CharacterSet.alphanumerics.inverted)
            .filter { !$0.isEmpty }.joined(separator: "-")
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("Cuentas-\(safe.isEmpty ? "viaje" : safe).pdf")

        let df = DateFormatter()
        df.locale = Locale(identifier: "es_ES")
        df.dateStyle = .short

        let renderer = UIGraphicsPDFRenderer(bounds: pageRect)
        let contentWidth = pageRect.width - margin * 2

        do {
            try renderer.writePDF(to: url) { ctx in
                var y: CGFloat = margin
                var pageOpen = false

                func ensure(_ height: CGFloat) {
                    if !pageOpen || y + height > pageRect.height - margin {
                        ctx.beginPage()
                        pageOpen = true
                        y = margin
                    }
                }
                func text(_ s: String, x: CGFloat, w: CGFloat, size: CGFloat = 11, bold: Bool = false, align: NSTextAlignment = .left) {
                    (s as NSString).draw(in: CGRect(x: x, y: y, width: w, height: size + 6),
                                         withAttributes: attrs(size, bold: bold, align: align))
                }
                func heading(_ s: String) {
                    ensure(40)
                    y += 10
                    text(s, x: margin, w: contentWidth, size: 14, bold: true)
                    y += 22
                }
                func twoColumns(_ left: String, _ right: String, bold: Bool = false) {
                    ensure(18)
                    text(left, x: margin, w: contentWidth * 0.65, bold: bold)
                    text(right, x: margin + contentWidth * 0.65, w: contentWidth * 0.35, bold: bold, align: .right)
                    y += 17
                }

                ensure(60)
                text(trip.name, x: margin, w: contentWidth, size: 22, bold: true)
                y += 30
                text("Cuentas de viaje · generado el \(df.string(from: Date()))", x: margin, w: contentWidth, size: 10)
                y += 18

                heading("Resumen")
                twoColumns("Total gastado", Money.format(trip.totalCents), bold: true)
                twoColumns("Viajeros", trip.travelers.map(\.name).joined(separator: ", "))

                heading("Gastos")
                ensure(18)
                text("Fecha", x: margin, w: 65, bold: true)
                text("Descripción", x: margin + 70, w: 210, bold: true)
                text("Pagó", x: margin + 285, w: 100, bold: true)
                text("Importe", x: margin + 390, w: contentWidth - 390, bold: true, align: .right)
                y += 17
                for e in trip.expenses.sorted(by: { $0.date < $1.date }) {
                    ensure(18)
                    text(df.string(from: e.date), x: margin, w: 65)
                    text(e.title, x: margin + 70, w: 210)
                    text(trip.travelerName(e.paidBy), x: margin + 285, w: 100)
                    text(Money.format(e.amountCents), x: margin + 390, w: contentWidth - 390, align: .right)
                    y += 16
                }

                let balances = Settlement.balances(travelers: trip.travelers, expenses: trip.expenses)
                heading("Saldos")
                for t in trip.travelers {
                    twoColumns(t.name, Money.format(balances[t.id] ?? 0))
                }

                heading("Quién paga a quién")
                let transfers = Settlement.simplify(balances)
                if transfers.isEmpty {
                    twoColumns("Todo está saldado.", "")
                }
                for tr in transfers {
                    twoColumns("\(trip.travelerName(tr.from)) paga a \(trip.travelerName(tr.to))", Money.format(tr.cents))
                }

                // Una página por ticket fotografiado.
                for e in trip.expenses where e.photoFile != nil {
                    guard let img = store.loadPhoto(e.photoFile) else { continue }
                    ctx.beginPage()
                    pageOpen = true
                    y = margin
                    text("Ticket: \(e.title) · \(Money.format(e.amountCents)) · \(df.string(from: e.date))",
                         x: margin, w: contentWidth, size: 12, bold: true)
                    y += 24
                    let maxW = contentWidth
                    let maxH = pageRect.height - y - margin
                    let scale = min(maxW / img.size.width, maxH / img.size.height, 1)
                    let w = img.size.width * scale
                    let h = img.size.height * scale
                    img.draw(in: CGRect(x: margin, y: y, width: w, height: h))
                }
            }
            return url
        } catch {
            return nil
        }
    }
}
