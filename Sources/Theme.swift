import SwiftUI

/// The LahLah family look: warm paper, dark ink and one ember accent, with white cards.
/// Single source of truth for the brand palette. Reference these tokens everywhere,
/// never raw `Color` literals (see the `mobile-ios-design` skill).
enum Theme {
    static let ember = Color(hex: 0xE8743B)        // the brand ember, for marks and tints
    /// Deep ember in light, soft ember in dark: reads as text, icons and links on both.
    static let primary = Color(light: 0xB24A18, dark: 0xF2935F)
    static let secondary = Color(light: 0x6B6961, dark: 0xB3AFA5)
    static let highlight = Color(light: 0x9A6200, dark: 0xF2B155)   // amber for warnings

    static let accent = primary
    /// Text and icons on an accent fill: white on deep ember, ink on soft ember.
    static let onAccent = Color(light: 0xFFFFFF, dark: 0x1C1B19)
    /// Fill for prominent buttons, whose label is white in light and dark.
    static let solid = Color(hex: 0xB24A18)

    static let background = Color(light: 0xF3F1EB, dark: 0x1C1B19)
    static let surface = Color(light: 0xE9E6DD, dark: 0x262421)
    static let card = Color(light: 0xFFFFFF, dark: 0x2D2B28)

    static let ink = Color(light: 0x1C1B19, dark: 0xF3F1EB)
    static let mutedInk = Color(light: 0x6B6961, dark: 0xB3AFA5)
    static let hairline = Color(light: 0xE4E0D6, dark: 0x45423D)
    /// Outlines of things to press on a card of the same colour.
    static let hairlineStrong = Color(light: 0xC4BFB3, dark: 0x635F57)

    /// The AI assistant's panel, as in LahLah OPC and LahLah Video.
    static let panel = Color(light: 0xFFFFFF, dark: 0x232120)
    /// Text on a solid ember fill, in both themes.
    static let onEmber = Color(hex: 0x141417)
    static let ok = Color(light: 0x146339, dark: 0x7FDDAE)
    static let danger = Color(light: 0x9C1208, dark: 0xFFB8B0)
    static let dangerSoft = Color(light: 0xFDE6E3, dark: 0x46201D)
}

/// The user's appearance choice (Settings → Appearance). Light is the default.
/// HTML pages follow it too: WKWebView reports it to `prefers-color-scheme`.
enum AppAppearance: String, CaseIterable, Identifiable {
    case light, dark, system

    static let storageKey = "appearance.theme"
    static let defaultValue = AppAppearance.light

    var id: String { rawValue }
    var title: String {
        switch self {
        case .light:  return "Light"
        case .dark:   return "Dark"
        case .system: return "System"
        }
    }
    var symbol: String {
        switch self {
        case .light:  return "sun.max"
        case .dark:   return "moon"
        case .system: return "circle.lefthalf.filled"
        }
    }
    /// For `.preferredColorScheme` (nil = follow the system).
    var colorScheme: ColorScheme? {
        switch self {
        case .light:  return .light
        case .dark:   return .dark
        case .system: return nil
        }
    }

    static var current: AppAppearance {
        AppAppearance(rawValue: UserDefaults.standard.string(forKey: storageKey) ?? "") ?? defaultValue
    }

    #if os(macOS)
    /// Applies the choice app-wide (windows, sheets, alerts, web views). Using NSApp's
    /// appearance rather than `.preferredColorScheme` so "System" really reverts.
    func apply() {
        switch self {
        case .light:  NSApp.appearance = NSAppearance(named: .aqua)
        case .dark:   NSApp.appearance = NSAppearance(named: .darkAqua)
        case .system: NSApp.appearance = nil
        }
    }
    #endif
}

extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        let r = Double((hex >> 16) & 0xFF) / 255
        let g = Double((hex >> 8) & 0xFF) / 255
        let b = Double(hex & 0xFF) / 255
        self.init(.sRGB, red: r, green: g, blue: b, opacity: alpha)
    }
}

extension Color {
    /// One colour for light mode and one for dark mode.
    init(light: UInt32, dark: UInt32) {
        #if os(macOS)
        self.init(nsColor: NSColor(name: nil) { appearance in
            NSColor(Color(hex: appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light))
        })
        #else
        self.init(uiColor: UIColor { UIColor(Color(hex: $0.userInterfaceStyle == .dark ? dark : light)) })
        #endif
    }
}

/// Reusable elevated card surface — white/elevated, continuous corners, hairline border.
struct AppCard: ViewModifier {
    var padding: CGFloat = 16
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(Theme.hairline)
            )
    }
}

extension View {
    func appCard(padding: CGFloat = 16) -> some View { modifier(AppCard(padding: padding)) }
}
