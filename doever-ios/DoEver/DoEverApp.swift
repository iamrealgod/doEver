import SwiftUI

@main
struct DoEverApp: App {
    @StateObject private var access = AccessStore.shared

    var body: some Scene {
        WindowGroup {
            TabView {
                Home()
                    .tabItem { Label("首页", systemImage: "square.grid.2x2") }
                NavigationStack { Profile() }
                    .tabItem { Label("我的", systemImage: "person") }
            }
            .tint(.emphasis)
            .environmentObject(access)
        }
    }
}

enum Tool: String, CaseIterable, Decodable, Hashable {
    case voice, qr, convert, time, compress, photo = "id-photo", ledger, inventory

    @ViewBuilder var screen: some View {
        switch self {
        case .voice: VoiceView()
        case .qr: QRView()
        case .convert: ConverterView()
        case .time: WorldView()
        case .compress: CompressionView()
        case .photo: IDPhotoView()
        case .ledger: LedgerView()
        case .inventory: InventoryView()
        }
    }
}

struct Entry: Decodable, Identifiable {
    let slug: String
    let title, description, category, keywords, icon: String
    let order: Int
    var id: String { slug }

    static let catalog: [Entry] = {
        guard let url = Bundle.main.url(forResource: "catalog", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let tools = try? JSONDecoder().decode([Entry].self, from: data) else { return [] }
        return tools.filter { Tool(rawValue: $0.slug) != nil }.sorted { $0.order < $1.order }
    }()

    static func filtered(_ filter: String, query: String, stars: [String], recent: [String]) -> [Entry] {
        let term = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let tools = filter == "最近" ? recent.compactMap { id in catalog.first { $0.id == id } } : catalog
        return tools.filter { entry in
            let show = filter == "全部" || filter == "最近" || filter == entry.category
                || (filter == "收藏" && stars.contains(entry.id))
            return show && (term.isEmpty || [entry.id, entry.title, entry.description, entry.keywords, entry.category]
                .joined(separator: " ").localizedCaseInsensitiveContains(term))
        }
    }
}

private struct Home: View {
    @AppStorage("stars") private var stars = ""
    @AppStorage("recent") private var recent = ""
    @AppStorage("useList") private var list = false
    @State private var filter = "全部"
    @State private var query = ""
    @State private var path: [Tool] = []
    @State private var searching = false
    @FocusState private var focus: Bool
    @Environment(\.dynamicTypeSize) private var size
    @Environment(\.horizontalSizeClass) private var width

    private var favorites: [String] { stars.split(separator: ",").map(String.init) }
    private var visits: [String] { recent.split(separator: ",").map(String.init) }
    private var categories: [String] {
        Entry.catalog.reduce(into: ["全部", "收藏", "最近"]) { result, tool in
            if !result.contains(tool.category) { result.append(tool.category) }
        }
    }

    var body: some View {
        NavigationStack(path: $path) { content }
    }

    private var content: some View {
        let items = Entry.filtered(filter, query: query, stars: favorites, recent: visits)
        let rows = list || size.isAccessibilitySize
        return ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Brand()
                    Spacer()
                    Button {
                        searching = true
                        focus = true
                    } label: {
                        Image(systemName: "magnifyingglass").font(.title3)
                            .frame(width: 48, height: 48)
                    }.accessibilityLabel("搜索工具")
                    Button {
                        list.toggle()
                    } label: {
                        Image(systemName: list ? "square.grid.2x2" : "list.bullet")
                            .font(.title3.weight(.medium)).frame(width: 48, height: 48)
                    }
                    .accessibilityLabel(list ? "网格视图" : "列表视图")
                }
                if searching || !query.isEmpty {
                    HStack {
                        Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                        TextField("搜索工具或用途", text: $query).focused($focus)
                            .onAppear { focus = true }
                            .autocorrectionDisabled().submitLabel(.search)
                        Button("取消") { searching = false; query = "" }
                    }
                    .padding(.horizontal).frame(minHeight: 48)
                    .background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
                }
                ScrollView(.horizontal) {
                    HStack(spacing: 4) {
                        ForEach(categories, id: \.self) { name in
                            let active = filter == name
                            Button { filter = name } label: {
                                Text(name).font(.subheadline.weight(.semibold))
                                    .foregroundStyle(active ? Color.paper : Color.primary)
                                    .padding(.horizontal, 12).frame(height: 36)
                                    .background(active ? Color.primary : Color.clear, in: Capsule())
                                    .frame(minHeight: 48).contentShape(Rectangle())
                            }
                            .accessibilityAddTraits(active ? .isSelected : [])
                        }
                    }
                }.scrollIndicators(.hidden)
                if items.isEmpty {
                    ContentUnavailableView {
                        Label(!query.isEmpty ? "没有找到工具" : filter == "最近" ? "还没有使用记录" : "还没有收藏",
                              systemImage: query.isEmpty ? "tray" : "magnifyingglass")
                    } actions: {
                        Button("查看全部") { filter = "全部"; query = ""; searching = false }
                    }.padding(.vertical, 48)
                } else {
                    LazyVGrid(columns: rows ? [GridItem()] : [GridItem(.adaptive(minimum: 154, maximum: 270), spacing: 12)],
                              spacing: 12) {
                        ForEach(items) { entry in
                            tile(entry, rows: rows)
                        }
                    }
                }
            }
            .buttonStyle(.plain)
            .padding(.horizontal, width == .regular ? 24 : 16)
            .padding(.bottom, 24)
            .frame(maxWidth: rows ? 760 : 1100).frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas)
        .toolbar(.hidden, for: .navigationBar)
        .navigationDestination(for: Tool.self) { tool in
            tool.screen.navigationBarTitleDisplayMode(.inline).toolbar(.hidden, for: .tabBar)
        }
        .onChange(of: path) { _, value in
            guard let id = value.last?.rawValue else { return }
            recent = ([id] + visits.filter { $0 != id }).prefix(12).joined(separator: ",")
        }
    }

    private func tile(_ item: Entry, rows: Bool) -> some View {
        let liked = favorites.contains(item.id)
        let layout = rows ? AnyLayout(HStackLayout(spacing: 12)) : AnyLayout(VStackLayout(alignment: .leading, spacing: 0))
        return NavigationLink(value: Tool(rawValue: item.id)!) {
            layout {
                let art = Image(uiImage: UIImage(named: item.icon) ?? UIImage()).resizable()
                if rows {
                    art.scaledToFill().frame(width: 56, height: 56)
                        .clipShape(RoundedRectangle(cornerRadius: 14)).accessibilityHidden(true)
                } else {
                    Color.clear.aspectRatio(2, contentMode: .fit)
                        .overlay { art.scaledToFill() }.clipped().accessibilityHidden(true)
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text(item.title).font(.headline).fixedSize(horizontal: false, vertical: true)
                    if rows {
                        Text(item.description).font(.subheadline).foregroundStyle(Color.themed(0x565653, 0xc7c7c3))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(rows ? 0 : 12)
            }
            .padding(rows ? 16 : 0).padding(.trailing, rows ? 40 : 0)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.paper, in: RoundedRectangle(cornerRadius: 16))
            .clipShape(RoundedRectangle(cornerRadius: 16))
            .contentShape(Rectangle())
        }
        .accessibilityIdentifier("tool." + item.id)
        .overlay(alignment: rows ? .trailing : .topTrailing) {
            Button {
                stars = (liked ? favorites.filter { $0 != item.id } : favorites + [item.id]).joined(separator: ",")
            } label: {
                Image(systemName: liked ? "star.fill" : "star")
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(liked ? Color.brand : (rows ? Color.secondary : Color.black))
                    .frame(width: 30, height: 30)
                    .background(rows ? Color.clear : Color.white.opacity(0.9), in: Circle())
                    .frame(width: 48, height: 48).contentShape(Rectangle())
            }
            .accessibilityLabel((liked ? "取消收藏" : "收藏") + item.title)
            .accessibilityIdentifier("star." + item.id)
            .sensoryFeedback(.selection, trigger: liked)
        }
    }
}

private struct Profile: View {
    @EnvironmentObject var access: AccessStore
    @AppStorage("recent") private var recent = ""
    @State private var clear = false

    var body: some View {
        List {
            Section {
                NavigationLink { AccessView() } label: {
                    Label(access.code.isEmpty ? "连接个人访问码" : "访问码与用量", systemImage: "key")
                }
            } footer: {
                Text("云端朗读、语音转写与智能记账共用个人访问码。")
            }
            Section("我的内容") {
                NavigationLink { VoiceHistoryView() } label: { Label("历史任务与收藏", systemImage: "waveform") }
                NavigationLink { TermsView() } label: { Label("术语读音", systemImage: "character.book.closed") }
            }
            Section("隐私与帮助") {
                NavigationLink { CloudConsentView() } label: { Label("云端数据授权", systemImage: "hand.raised") }
                if let policy = SupportSite.page("privacy") {
                    Link(destination: policy) { Label("隐私政策", systemImage: "lock.shield") }
                }
                if let support = SupportSite.page("support") {
                    Link(destination: support) { Label("技术支持", systemImage: "questionmark.circle") }
                }
                if let email = SupportSite.email {
                    Link(destination: email) { Label(email.path, systemImage: "envelope") }
                }
            }
            Section {
                Button { clear = true } label: { Label("清空最近使用", systemImage: "clock.arrow.circlepath") }
                    .disabled(recent.isEmpty)
            } footer: {
                Text("收藏和最近使用仅保存工具名称。账本、物品及物品照片保存在本机，退出访问码后仍可查看。")
            }
            HStack { Spacer(); Brand(); Spacer() }.listRowBackground(Color.clear)
        }
        .navigationTitle("我的")
        .confirmationDialog("清空最近使用的工具？", isPresented: $clear, titleVisibility: .visible) {
            Button("清空记录", role: .destructive) { recent = "" }
        }
    }
}
