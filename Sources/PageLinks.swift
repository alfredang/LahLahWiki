import SwiftUI

// What sits under a page on the Mac and iPad: its links, and the way to the pages before and after it.

/// Obsidian-style linked mentions under a page: backlinks (pages linking here) and
/// outgoing links, collapsible. Counts come from `VaultStore.links`.
struct LinksBar: View {
    @EnvironmentObject var store: VaultStore
    let page: URL
    @AppStorage("links.expanded") private var expanded = false

    var body: some View {
        let back = store.links.backlinks(to: page)
        let out = store.links.outlinks(from: page)
        VStack(spacing: 0) {
            Divider()
            Button {
                withAnimation(.easeInOut(duration: 0.15)) { expanded.toggle() }
            } label: {
                HStack(spacing: 14) {
                    Image(systemName: "chevron.right")
                        .rotationEffect(.degrees(expanded ? 90 : 0))
                        .font(.caption.weight(.semibold))
                    Label("\(back.count) backlink\(back.count == 1 ? "" : "s")", systemImage: "arrow.uturn.backward")
                    Label("\(out.count) outgoing", systemImage: "arrow.up.right")
                    Spacer()
                    // Only once the index has reached this page: until then "no backlinks" means nothing.
                    if back.isEmpty, store.links.pages[page.standardizedFileURL] != nil,
                       !page.lastPathComponent.lowercased().hasPrefix("index") {
                        Text("Orphan: nothing links here yet").foregroundStyle(Theme.highlight)
                    }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                .padding(.horizontal, 14)
                .padding(.vertical, 7)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help("Linked mentions: pages that link here, and pages this one links to")

            if expanded {
                HStack(alignment: .top, spacing: 0) {
                    column("Linked mentions", empty: "No page links here yet.", pages: back)
                    Divider()
                    column("Links from this page", empty: "This page links nowhere yet.", pages: out)
                }
                .frame(height: 190)
            }
        }
        .background(Theme.card, ignoresSafeAreaEdges: .bottom)
    }

    private func column(_ title: String, empty: String, pages: [LinkIndex.Page]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title.uppercased()).font(.caption2.weight(.semibold)).foregroundStyle(.secondary)
            if pages.isEmpty {
                Text(empty).font(.callout).foregroundStyle(.tertiary)
                Spacer()
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 2) {
                        ForEach(pages, id: \.url) { p in
                            LinkRow(page: p, folder: store.relativePath(p.url.deletingLastPathComponent())) {
                                store.select(p.url)
                            }
                        }
                    }
                }
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct LinkRow: View {
    let page: LinkIndex.Page
    let folder: String
    var action: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 1) {
                Text(page.title).font(.callout).foregroundStyle(Theme.accent).lineLimit(1)
                Text(folder).font(.caption2).foregroundStyle(.secondary).lineLimit(1).truncationMode(.middle)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.vertical, 4)
            .padding(.horizontal, 6)
            .background(RoundedRectangle(cornerRadius: 6).fill(hovering ? Theme.accent.opacity(0.08) : .clear))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
        .help(page.summary)
    }
}

/// "‹ Previous page · Next page ›" under the page, for when the reader reaches the end.
struct PageFooterNav: View {
    @EnvironmentObject var store: VaultStore
    let url: URL

    var body: some View {
        let n = store.neighbours(of: url)
        if n.previous != nil || n.next != nil {
            VStack(spacing: 0) {
                Divider()
                HStack {
                    if let p = n.previous { link(p, forward: false) }
                    Spacer(minLength: 16)
                    if let p = n.next { link(p, forward: true) }
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 8)
            }
        }
    }

    private func link(_ node: FileNode, forward: Bool) -> some View {
        Button { store.select(node.url) } label: {
            HStack(spacing: 6) {
                if !forward { Image(systemName: "chevron.left") }
                VStack(alignment: forward ? .trailing : .leading, spacing: 0) {
                    Text(forward ? "Next" : "Previous").font(.caption2).foregroundStyle(.secondary)
                    Text(store.sidebarLabel(for: node)).font(.callout).lineLimit(1)
                }
                if forward { Image(systemName: "chevron.right") }
            }
            .foregroundStyle(Theme.accent)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
