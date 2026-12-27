import SwiftUI
import UniformTypeIdentifiers

/// iPhone / iPad Topics browser: topics, subtopics and pages on the left; the selected HTML
/// page (rendered like an artifact) or Markdown file on the right.
struct VaultView: View {
    @EnvironmentObject var store: VaultStore
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var showImporter = false
    @State private var showGraph = false
    /// Topic sections the person has folded (comma-separated names), kept across launches.
    @AppStorage("collapsedTopicSections") private var collapsedSections = ""
    @State private var columnVisibility = NavigationSplitViewVisibility.all

    // Name-entry dialogs
    @State private var showNewFile = false
    @State private var showNewFolder = false
    @State private var newName = ""

    // Rename
    @State private var renameTarget: URL?
    @State private var renameText = ""

    var body: some View {
        NavigationSplitView(columnVisibility: $columnVisibility) {
            sidebar
                .navigationTitle(store.vaultName)
            #if os(iOS)
                .navigationBarTitleDisplayMode(.inline)
            #endif
        } detail: {
            detail
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Theme.background.ignoresSafeArea())
        }
        .background(Theme.background.ignoresSafeArea())
        #if os(iOS)
        .fullScreenCover(isPresented: $showGraph) { graph }
        #endif
        .fileImporter(isPresented: $showImporter, allowedContentTypes: [.folder]) { result in
            if case let .success(url) = result { store.openVault(at: url) }
        }
        .task {
            store.restoreVaultIfNeeded()
            #if DEBUG
            // `-debugOpenLibrary <path>` opens a folder the way the iCloud picker does (saving the
            // bookmark), so a plain relaunch afterwards tests that the choice is remembered.
            if let path = UserDefaults.standard.string(forKey: "debugOpenLibrary") {
                store.openVault(at: URL(fileURLWithPath: path, isDirectory: true))
            }
            // `-debugPane graph` opens the graph.
            if UserDefaults.standard.string(forKey: "debugPane") == "graph" { showGraph = true }
            // `-debugSelect <path relative to the library>` opens a page (screenshots, UI checks).
            if let rel = UserDefaults.standard.string(forKey: "debugSelect"), let root = store.rootURL {
                store.select(root.appendingPathComponent(rel))
            }
            #endif
        }
        // Bridge macOS menu commands
        .onChange(of: store.openVaultRequested) { _, v in if v { showImporter = true; store.openVaultRequested = false } }
        .onChange(of: store.newFileRequested) { _, v in if v { startNewFile(); store.newFileRequested = false } }
        // New file / folder dialogs
        .alert("New Page", isPresented: $showNewFile) {
            TextField("Title", text: $newName)
            Button("Create") { if let dir = topicFolder { store.createPage(titled: newName, in: dir) } }
            Button("Cancel", role: .cancel) { }
        } message: { Text("An HTML page in \(topicFolder?.lastPathComponent ?? "the selected topic")") }
        .alert(topicFolder == nil ? "New Topic" : "New Subtopic", isPresented: $showNewFolder) {
            TextField("Name", text: $newName)
            Button("Create") {
                if let dir = topicFolder { store.createSubtopic(named: newName, in: dir) }
                else { store.createTopic(named: newName) }
            }
            Button("Cancel", role: .cancel) { }
        }
        .alert("Rename", isPresented: Binding(get: { renameTarget != nil }, set: { if !$0 { renameTarget = nil } })) {
            TextField("Name", text: $renameText)
            Button("Rename") { if let t = renameTarget { store.rename(t, to: renameText) }; renameTarget = nil }
            Button("Cancel", role: .cancel) { renameTarget = nil }
        }
    }

    // MARK: - Sidebar

    /// iPad: the page keeps its links and next page under it, as on the Mac.
    private var hasRoom: Bool { sizeClass == .regular }

    /// Rows are cards on iPhone. The iPad and Mac sidebars keep their own rows, which show the selection.
    private var rowFill: Color? {
        #if os(iOS)
        sizeClass == .compact ? Theme.card : nil
        #else
        nil
        #endif
    }

    @ViewBuilder
    private var sidebar: some View {
        if store.rootNode == nil {
            #if os(iOS)
            if store.cloudConnecting {
                VStack(spacing: 14) {
                    ProgressView()
                    Text("Getting your library from iCloud…")
                        .font(.callout).foregroundStyle(Theme.mutedInk)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                emptyVault
            }
            #else
            emptyVault
            #endif
        } else {
            List(selection: $store.selectedFileURL) {
                Group {
                    #if os(iOS)
                    if store.isLocalOnlyLibrary {
                        Section { ICloudOffNote() }
                    } else if store.pendingDownloads > 0 {
                        Section {
                            Label("Downloading \(store.pendingDownloads) from iCloud…", systemImage: "icloud.and.arrow.down")
                                .font(.callout).foregroundStyle(Theme.mutedInk)
                        }
                    }
                    #endif
                    if store.isFilteringByTag {
                        let results = store.tagResults
                        Section(results.count == 1 ? "1 result" : "\(results.count) results") {
                            if results.isEmpty {
                                Text("No pages match.")
                                    .font(.callout).foregroundStyle(Theme.mutedInk)
                            }
                            ForEach(results, id: \.url) { page in
                                TagResultRow(page: page).tag(store.nodeURL(forPage: page.url))
                            }
                        }
                    } else if let children = store.rootNode?.children {
                        if children.isEmpty {
                            Text("No topics yet.\nUse + to create a topic.")
                                .font(.callout).foregroundStyle(Theme.mutedInk)
                        }
                        topicSections
                    }
                }
                .listRowBackground(rowFill)
            }
            .listStyle(.sidebar)
            .scrollContentBackground(.hidden)
            .background(Theme.background)
            .safeAreaInset(edge: .top, spacing: 0) { TagFilterBar() }
            .toolbar { sidebarToolbar }
        }
    }

    /// Topics grouped as on the Mac, by the tags on their overview pages. Topics without a section
    /// tag come last, with no heading.
    @ViewBuilder
    private var topicSections: some View {
        ForEach(TopicSection.allCases.filter { $0 != .other }) { section in
            let topics = store.topics(in: section)
            if !topics.isEmpty {
                Section(isExpanded: expansion(of: section)) {
                    outline(topics)
                } header: {
                    Label(section.rawValue, systemImage: section.symbol)
                }
            }
        }
        Section { outline(store.topics(in: .other)) }
        Section {
            Button { showGraph = true } label: {
                Label("Graph", systemImage: "point.3.connected.trianglepath.dotted")
            }
            .foregroundStyle(Theme.accent)
            .accessibilityHint("A 3D map of how your pages link to each other")
        }
    }

    private func outline(_ topics: [FileNode]) -> some View {
        OutlineGroup(topics, id: \.id, children: \.children) { nodeLabel($0) }
    }

    private func expansion(of section: TopicSection) -> Binding<Bool> {
        Binding(get: { !collapsedSections.split(separator: ",").contains(Substring(section.rawValue)) },
                set: { open in
                    var closed = Set(collapsedSections.split(separator: ",").map(String.init))
                    if open { closed.remove(section.rawValue) } else { closed.insert(section.rawValue) }
                    collapsedSections = closed.sorted().joined(separator: ",")
                })
    }

    #if os(iOS)
    private var graph: some View {
        NavigationStack {
            LibraryGraphView { page in
                store.select(page)
                showGraph = false
            }
            .ignoresSafeArea(edges: .bottom)
            .background(Theme.background)
            .navigationTitle("Graph")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { showGraph = false } } }
        }
        .tint(Theme.accent)
    }
    #endif

    @ViewBuilder
    private func nodeLabel(_ node: FileNode) -> some View {
        if node.isDirectory {
            Label(store.sidebarLabel(for: node), systemImage: node.systemImage)
                .foregroundStyle(Theme.accent)
                .tag(node.url)
                .contextMenu { nodeMenu(node) }
        } else {
            Label(store.sidebarLabel(for: node), systemImage: node.systemImage)
                .tag(node.url)
                .contextMenu { nodeMenu(node) }
        }
    }

    @ViewBuilder
    private func nodeMenu(_ node: FileNode) -> some View {
        if node.isDirectory {
            Button { store.selectedFileURL = node.url; startNewFile() } label: { Label("New Page Here", systemImage: "doc.badge.plus") }
            Button { store.selectedFileURL = node.url; startNewFolder() } label: { Label("New Subtopic Here", systemImage: "folder.badge.plus") }
            Divider()
        }
        Button { renameTarget = node.url; renameText = node.name } label: { Label("Rename", systemImage: "pencil") }
        Button(role: .destructive) { store.delete(node.url) } label: { Label("Delete", systemImage: "trash") }
    }

    @ToolbarContentBuilder
    private var sidebarToolbar: some ToolbarContent {
        ToolbarItemGroup(placement: .primaryAction) {
            Menu {
                Button { store.selectedFileURL = nil; startNewFolder() } label: { Label("New Topic", systemImage: "books.vertical") }
                    .keyboardShortcut("n", modifiers: [.command, .shift])
                if topicFolder != nil {
                    Button { startNewFolder() } label: { Label("New Subtopic", systemImage: "folder.badge.plus") }
                    Button { startNewFile() } label: { Label("New Page", systemImage: "doc.badge.plus") }
                        .keyboardShortcut("n")
                }
                Divider()
                Button { showImporter = true } label: { Label("Open Library Folder…", systemImage: "folder") }
                Button { store.refresh() } label: { Label("Refresh", systemImage: "arrow.clockwise") }
                    .keyboardShortcut("r")
            } label: {
                Image(systemName: "plus")
            }
        }
    }

    private var emptyVault: some View {
        VStack(spacing: 18) {
            Image(systemName: "folder.badge.questionmark")
                .font(.system(size: 52))
                .foregroundStyle(Theme.accent)
            Text("Open a Library")
                .font(.title2.bold())
            Text("Choose a folder to hold your topics — each topic is a folder of HTML pages.")
                .font(.callout)
                .multilineTextAlignment(.center)
                .foregroundStyle(Theme.mutedInk)
                .frame(maxWidth: 320)
            Button {
                showImporter = true
            } label: {
                Label("Open Folder…", systemImage: "folder")
                    .padding(.horizontal, 8)
            }
            .buttonStyle(.borderedProminent).tint(Theme.solid)

            Button {
                store.openDefaultLibrary()
            } label: {
                Label("Use Default Library", systemImage: "books.vertical")
            }
            .buttonStyle(.bordered)
        }
        .padding(30)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.background)
    }

    // MARK: - Detail
    @ViewBuilder
    private var detail: some View {
        if let selected = store.selectedFileURL {
            let url = store.pageURL(for: selected) ?? selected
            let node = FileNode(url: url, name: url.lastPathComponent,
                                isDirectory: store.isDirectory(url), children: nil)
            if node.isHTML {
                VStack(spacing: 0) {
                    if store.canTag(url) {
                        PageTagBar(page: url).id(url)
                        Divider()
                    }
                    HTMLPageView(url: url,
                                 readAccessURL: store.rootURL ?? url.deletingLastPathComponent(),
                                 revision: store.modificationDate(url),
                                 linkScript: store.links.script(for: url),
                                 onOpenLocal: { store.select($0) })
                        .ignoresSafeArea(edges: hasRoom ? [] : .bottom)
                    if hasRoom {
                        LinksBar(page: url)
                        PageFooterNav(url: selected).background(Theme.card, ignoresSafeAreaEdges: .bottom)
                    }
                }
                    .navigationTitle(store.sidebarLabel(for: node))
                    #if os(iOS)
                    .navigationBarTitleDisplayMode(.inline)
                    #endif
            } else if node.isDirectory {
                ContentUnavailableView(node.displayName,
                                       systemImage: "folder",
                                       description: Text("This folder has no overview page yet. Pick a page from the sidebar."))
            } else if node.isEditable {
                MarkdownEditorView(url: url)
                    .id(url)
            } else if node.isImage {
                ImageFileView(url: url)
            } else {
                ContentUnavailableView("Unsupported File",
                                       systemImage: "doc",
                                       description: Text(url.lastPathComponent))
            }
        } else {
            ContentUnavailableView("No Page Selected",
                                   systemImage: "books.vertical",
                                   description: Text("Pick a topic or page from the sidebar, or create a new one."))
        }
    }

    /// The folder new pages and subtopics go into (nil at the library root → new topic).
    private var topicFolder: URL? {
        guard let sel = store.selectedFileURL, store.topicURL(for: sel) != nil else { return nil }
        return store.isDirectory(sel) ? sel : sel.deletingLastPathComponent()
    }

    // MARK: - Dialog launchers
    private func startNewFile() { newName = "Untitled"; showNewFile = true }
    private func startNewFolder() { newName = "New Folder"; showNewFolder = true }
}

#if os(iOS)
/// Shown while the library is the app's own folder on this device, which happens only when
/// iCloud Drive is off. With iCloud on, the app opens its iCloud library by itself.
struct ICloudOffNote: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Label("iCloud is off", systemImage: "icloud.slash")
                .font(.headline)
                .foregroundStyle(Theme.accent)
            Text("This library is only on this device. Sign in to iCloud and turn on iCloud Drive in the Settings app, and your topics from the Mac appear here by themselves.")
                .font(.callout)
                .foregroundStyle(Theme.mutedInk)
        }
        .padding(.vertical, 6)
    }
}
#endif

/// Simple full-bleed viewer for image attachments selected in the tree.
struct ImageFileView: View {
    let url: URL
    var body: some View {
        Group {
            if let data = try? Data(contentsOf: url), let img = Image(platformData: data) {
                img.resizable().scaledToFit().padding()
            } else {
                ContentUnavailableView("Cannot Preview Image", systemImage: "photo")
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.background)
        .navigationTitle(url.lastPathComponent)
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
    }
}
