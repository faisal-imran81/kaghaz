import SwiftUI
import UIKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        KaghazViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// The web view that shows Kaghaz, set up to behave like an iPhone app.
final class KaghazViewController: CAPBridgeViewController {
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
    }
}
