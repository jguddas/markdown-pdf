import AppKit
import PDFKit
import QuartzCore

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let url = URL(fileURLWithPath: CommandLine.arguments[1])
let window = NSWindow(
    contentRect: NSRect(x: 0, y: 0, width: 650, height: 800),
    styleMask: [.titled, .closable, .resizable, .miniaturizable],
    backing: .buffered, defer: false
)
window.title = url.lastPathComponent
window.setFrameAutosaveName("Markdown PDF Preview")
window.isReleasedWhenClosed = false
var view = PDFView()
let container = NSView(frame: window.contentView!.bounds)
container.wantsLayer = true
view.frame = container.bounds
view.autoresizingMask = [.width, .height]
container.addSubview(view)
window.contentView = container
NotificationCenter.default.addObserver(forName: NSWindow.willCloseNotification, object: window, queue: .main) { _ in
    app.terminate(nil)
}

var reloading = false
var pendingReload = false

func reload() {
    if reloading {
        pendingReload = true
        return
    }
    guard let document = PDFDocument(url: url), document.pageCount > 0 else { return }
    let previous = view
    let destination = previous.currentDestination
    let index = destination?.page?.pageRef?.pageNumber ?? 1
    let firstLoad = previous.document == nil
    let next = firstLoad ? previous : PDFView(frame: container.bounds)
    reloading = true
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    if !firstLoad {
        next.autoresizingMask = [.width, .height]
        container.addSubview(next, positioned: .below, relativeTo: previous)
    }
    next.document = document
    next.autoScales = firstLoad || previous.autoScales
    if !next.autoScales { next.scaleFactor = previous.scaleFactor }
    next.layoutDocumentView()
    if let destination, let page = document.page(at: min(index, document.pageCount) - 1) {
        next.go(to: PDFDestination(page: page, at: destination.point))
    }
    next.display()
    CATransaction.setCompletionBlock {
        DispatchQueue.main.async {
            if !firstLoad { previous.removeFromSuperview() }
            view = next
            reloading = false
            if pendingReload {
                pendingReload = false
                reload()
            }
        }
    }
    CATransaction.commit()
    if firstLoad { window.orderFrontRegardless() }
}

DispatchQueue.global().async {
    while readLine() != nil {
        DispatchQueue.main.async { reload() }
    }
    DispatchQueue.main.async { app.terminate(nil) }
}
app.run()