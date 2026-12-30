import SwiftUI

/// Settings — library management and display preferences.
struct SettingsView: View {
    @EnvironmentObject var store: VaultStore
    @AppStorage("settings.previewDefault") private var previewDefault = false
    @AppStorage(AppAppearance.storageKey) private var appearanceRaw = AppAppearance.defaultValue.rawValue

    @State private var showRename = false
    @State private var renameText = ""
    #if os(iOS)
    // The Topics tab's folder picker can't open from this tab, so Settings has its own.
    @State private var showImporter = false
    #endif

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                Text("Settings").font(.largeTitle.bold())

                // Vault
                Text("LIBRARY").font(.caption.weight(.semibold)).foregroundStyle(Theme.mutedInk)
                VStack(alignment: .leading, spacing: 0) {
                    HStack {
                        Label("Current Library", systemImage: "books.vertical.fill")
                        Spacer()
                        Text(store.vaultName).foregroundStyle(Theme.mutedInk)
                        Button {
                            renameText = store.vaultName
                            showRename = true
                        } label: {
                            Image(systemName: "pencil")
                        }
                        .buttonStyle(.borderless)
                        .help("Rename this library")
                        .disabled(store.rootURL == nil)
                    }
                    .padding(.vertical, 14)
                    Divider()
                    #if os(iOS)
                    HStack {
                        Label("Sync", systemImage: store.isLocalOnlyLibrary ? "iphone" : "icloud")
                        Spacer()
                        Text(store.isLocalOnlyLibrary ? "On this device only (iCloud is off)"
                             : store.pendingDownloads > 0 ? "Downloading \(store.pendingDownloads)…"
                             : store.isCloudLibrary ? "iCloud, up to date" : "Folder from Files")
                            .foregroundStyle(Theme.mutedInk)
                    }
                    .padding(.vertical, 14)
                    if !store.isCloudLibrary {
                        Divider()
                        Button {
                            store.openCloudLibrary()
                        } label: {
                            Label("Use the iCloud Library", systemImage: "icloud")
                        }
                        .padding(.vertical, 14)
                    }
                    Divider()
                    Button {
                        showImporter = true
                    } label: {
                        Label("Open Another Folder…", systemImage: "folder")
                    }
                    .padding(.vertical, 14)
                    #else
                    if store.canMoveToCloud {
                        Button {
                            store.offerCloudMoveIfNeeded(force: true)
                        } label: {
                            VStack(alignment: .leading, spacing: 3) {
                                Label("Move Library to iCloud…", systemImage: "icloud.and.arrow.up")
                                Text("So it appears on your iPhone and iPad by itself")
                                    .font(.caption).foregroundStyle(Theme.mutedInk)
                            }
                        }
                        .padding(.vertical, 14)
                        Divider()
                    }
                    Button {
                        store.requestOpenVault()
                    } label: {
                        Label("Open Another Library Folder…", systemImage: "folder.badge.plus")
                    }
                    .padding(.vertical, 14)
                    Divider()
                    Button {
                        store.openDefaultLibrary()
                    } label: {
                        Label("Open Default Library (Documents/\(TopicLibrary.folderName))", systemImage: "house")
                    }
                    .padding(.vertical, 14)
                    #endif
                }
                .padding(.horizontal, 16)
                .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Theme.hairline))

                // Recent vaults — one-click switching, Obsidian-style.
                let others = store.recentVaults.filter { $0.standardizedFileURL != store.rootURL?.standardizedFileURL }
                if !others.isEmpty {
                    Text("RECENT LIBRARIES").font(.caption.weight(.semibold)).foregroundStyle(Theme.mutedInk)
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(Array(others.enumerated()), id: \.element) { index, url in
                            if index > 0 { Divider() }
                            HStack {
                                Button {
                                    store.openVault(at: url)
                                } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Label(store.displayName(for: url), systemImage: "folder")
                                        Text(url.path)
                                            .font(.caption2)
                                            .foregroundStyle(Theme.mutedInk)
                                            .lineLimit(1)
                                            .truncationMode(.middle)
                                    }
                                }
                                .buttonStyle(.plain)
                                Spacer()
                                Button {
                                    store.removeRecent(url)
                                } label: {
                                    Image(systemName: "xmark")
                                }
                                .buttonStyle(.borderless)
                                .help("Remove from recent list")
                            }
                            .padding(.vertical, 12)
                        }
                    }
                    .padding(.horizontal, 16)
                    .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Theme.hairline))
                }

                // Appearance
                Text("APPEARANCE").font(.caption.weight(.semibold)).foregroundStyle(Theme.mutedInk)
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 12) {
                        ForEach(AppAppearance.allCases) { option in
                            ThemeSwatch(option: option, selected: appearanceRaw == option.rawValue) {
                                appearanceRaw = option.rawValue
                            }
                        }
                    }
                    Text("Light is the default. Pages in the library switch with the app (they use prefers-color-scheme).")
                        .font(.caption)
                        .foregroundStyle(Theme.mutedInk)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Theme.hairline))

                // Display
                Text("DISPLAY").font(.caption.weight(.semibold)).foregroundStyle(Theme.mutedInk)
                VStack(alignment: .leading, spacing: 0) {
                    Toggle(isOn: $store.showHiddenFiles) {
                        Label("Show Hidden Files", systemImage: "eye")
                    }
                    .padding(.vertical, 12)
                    Divider()
                    Toggle(isOn: $previewDefault) {
                        Label("Open Markdown Files in Preview", systemImage: "doc.text.image")
                    }
                    .padding(.vertical, 12)
                }
                .padding(.horizontal, 16)
                .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Theme.hairline))
                .tint(Theme.accent)

                #if os(macOS)
                UpdateSettings()
                #endif
            }
            .padding(22)
            .frame(maxWidth: 640)
            .frame(maxWidth: .infinity)
        }
        .background(Theme.background)
        #if os(iOS)
        .fileImporter(isPresented: $showImporter, allowedContentTypes: [.folder]) { result in
            if case let .success(url) = result { store.openVault(at: url) }
        }
        #endif
    }
}

#if os(macOS)
/// Settings ▸ Updates: the version, the switch and the button.
private struct UpdateSettings: View {
    @ObservedObject private var updates = AppUpdates.shared

    var body: some View {
        Text("UPDATES").font(.caption.weight(.semibold)).foregroundStyle(Theme.mutedInk)
        VStack(alignment: .leading, spacing: 0) {
            Toggle(isOn: $updates.automatic) {
                Label("Update LahLah Wiki Automatically", systemImage: "arrow.down.circle")
            }
            .padding(.vertical, 12)
            Divider()
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(AppUpdates.versionLabel)
                    Text(updates.status).font(.caption).foregroundStyle(Theme.mutedInk)
                }
                Spacer()
                if updates.ready != nil {
                    Button("Restart to Update") { updates.restart() }
                } else {
                    Button("Check for Updates") { updates.check() }.disabled(!updates.canCheck)
                }
            }
            .padding(.vertical, 12)
        }
        .padding(.horizontal, 16)
        .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Theme.hairline))
        .tint(Theme.accent)
    }
}

/// Under the sidebar, once a new version is downloaded.
struct RestartToUpdate: View {
    @ObservedObject private var updates = AppUpdates.shared

    var body: some View {
        if let ready = updates.ready {
            VStack(alignment: .leading, spacing: 2) {
                Text("New version \(ready) is available.")
                Button("Restart to update") { updates.restart() }.buttonStyle(.link)
            }
            .font(.caption)
        }
    }
}
#endif

/// A clickable preview tile for one appearance option.
private struct ThemeSwatch: View {
    let option: AppAppearance
    let selected: Bool
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 8) {
                ZStack {
                    switch option {
                    case .light:  tile(bg: Color(hex: 0xF3F1EB), fg: Color(hex: 0x1C1B19))
                    case .dark:   tile(bg: Color(hex: 0x1C1B19), fg: Color(hex: 0xF3F1EB))
                    case .system:
                        HStack(spacing: 0) {
                            tile(bg: Color(hex: 0xF3F1EB), fg: Color(hex: 0x1C1B19))
                            tile(bg: Color(hex: 0x1C1B19), fg: Color(hex: 0xF3F1EB))
                        }
                    }
                }
                .frame(minWidth: 0, maxWidth: 112).frame(height: 70)   // shrinks to fit an iPhone
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(selected ? Theme.accent : Theme.hairline, lineWidth: selected ? 2.5 : 1))
                Label(option.title, systemImage: option.symbol)
                    .font(.callout.weight(selected ? .semibold : .regular))
                    .foregroundStyle(selected ? Theme.accent : Theme.ink)
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func tile(bg: Color, fg: Color) -> some View {
        ZStack(alignment: .topLeading) {
            bg
            VStack(alignment: .leading, spacing: 5) {
                RoundedRectangle(cornerRadius: 2).fill(Theme.ember).frame(width: 30, height: 5)
                RoundedRectangle(cornerRadius: 2).fill(fg.opacity(0.75)).frame(width: 52, height: 5)
                RoundedRectangle(cornerRadius: 2).fill(fg.opacity(0.35)).frame(width: 40, height: 5)
            }
            .padding(10)
        }
    }
}
