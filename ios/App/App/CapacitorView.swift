import SwiftUI
import UIKit
import WebKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        KaghazViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// The web view that shows Kaghaz, set up to behave like an iPhone app.
final class KaghazViewController: CAPBridgeViewController {
    // The web view holds its navigation delegate weakly, so it is kept here.
    private var downloads: DownloadingNavigationDelegate?
    private var printing: PrintMessageHandler?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let webView else { return }

        // Swipe from the left edge to go back, as in Safari and Settings.
        webView.allowsBackForwardNavigationGestures = true

        // The colour behind the page while it loads and when it is pulled past
        // its ends. "Paper" has a light and a dark version in Assets.
        let paper = UIColor(named: "Paper") ?? .systemBackground
        view.backgroundColor = paper
        webView.backgroundColor = paper
        webView.scrollView.backgroundColor = paper
        webView.isOpaque = false

        // Files the server sends as attachments (your data, the tax CSV, a
        // calendar file) open in the share sheet, where they can be saved to
        // Files or sent on. Everything else still goes to Capacitor.
        let downloads = DownloadingNavigationDelegate(original: webView.navigationDelegate, presenter: self)
        webView.navigationDelegate = downloads
        self.downloads = downloads

        // A web view ignores window.print(), so the page's Print button asks
        // the app to open the iPhone's own print sheet instead.
        let printing = PrintMessageHandler(webView: webView, presenter: self)
        let controller = webView.configuration.userContentController
        controller.add(printing, name: PrintMessageHandler.name)
        controller.addUserScript(WKUserScript(
            source: "window.print = function () { window.webkit.messageHandlers.\(PrintMessageHandler.name).postMessage(null); };",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))
        self.printing = printing
    }
}

/// Stands in front of Capacitor's navigation delegate to turn attachments into
/// downloads, and passes every other call through to Capacitor unchanged.
final class DownloadingNavigationDelegate: NSObject, WKNavigationDelegate, WKDownloadDelegate {
    private weak var original: WKNavigationDelegate?
    private weak var presenter: UIViewController?
    private var destinations: [ObjectIdentifier: URL] = [:]

    init(original: WKNavigationDelegate?, presenter: UIViewController) {
        self.original = original
        self.presenter = presenter
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || (original?.responds(to: selector) ?? false)
    }

    override func forwardingTarget(for selector: Selector!) -> Any? {
        if original?.responds(to: selector) == true { return original }
        return super.forwardingTarget(for: selector)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationResponse: WKNavigationResponse,
        decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void
    ) {
        let disposition = (navigationResponse.response as? HTTPURLResponse)?
            .value(forHTTPHeaderField: "Content-Disposition")?
            .lowercased() ?? ""
        if disposition.hasPrefix("attachment") || !navigationResponse.canShowMIMEType {
            decisionHandler(.download)
        } else {
            decisionHandler(.allow)
        }
    }

    // A response turned into a download ends its navigation with "frame load
    // interrupted". That is not a failed load, so Capacitor must not see it, or
    // it would swap the page for the offline page.
    private static func isDownloadInterruption(_ error: Error) -> Bool {
        let error = error as NSError
        return error.domain == "WebKitErrorDomain" && error.code == 102
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if Self.isDownloadInterruption(error) { return }
        original?.webView?(webView, didFailProvisionalNavigation: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if Self.isDownloadInterruption(error) { return }
        original?.webView?(webView, didFail: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(
        _ download: WKDownload,
        decideDestinationUsing response: URLResponse,
        suggestedFilename: String,
        completionHandler: @escaping @MainActor (URL?) -> Void
    ) {
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        } catch {
            completionHandler(nil)
            return
        }
        let file = folder.appendingPathComponent(suggestedFilename)
        destinations[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = destinations.removeValue(forKey: ObjectIdentifier(download)),
              let presenter else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        // On iPad the sheet is a popover and needs somewhere to point.
        sheet.popoverPresentationController?.sourceView = presenter.view
        sheet.popoverPresentationController?.sourceRect = CGRect(
            x: presenter.view.bounds.midX, y: presenter.view.bounds.maxY, width: 0, height: 0)
        presenter.present(sheet, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        destinations.removeValue(forKey: ObjectIdentifier(download))
    }
}

/// Opens the iPhone print sheet for the page when the page calls window.print().
final class PrintMessageHandler: NSObject, WKScriptMessageHandler {
    static let name = "kaghazPrint"
    private weak var webView: WKWebView?
    private weak var presenter: UIViewController?

    init(webView: WKWebView, presenter: UIViewController) {
        self.webView = webView
        self.presenter = presenter
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let webView else { return }
        let info = UIPrintInfo.printInfo()
        info.outputType = .general
        info.jobName = webView.title ?? "Kaghaz"
        let printer = UIPrintInteractionController.shared
        printer.printInfo = info
        printer.printFormatter = webView.viewPrintFormatter()
        if let presenter, UIDevice.current.userInterfaceIdiom == .pad {
            printer.present(from: CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 0, height: 0),
                            in: presenter.view, animated: true)
        } else {
            printer.present(animated: true)
        }
    }
}
