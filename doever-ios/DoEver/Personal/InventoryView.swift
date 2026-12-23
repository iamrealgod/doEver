import SwiftUI

extension LocalRecords where Row == StoredItem {
    func photoURL(_ id: UUID) -> URL { directory.appending(path: id.uuidString + ".jpg") }

    mutating func commit(_ draft: InventoryDraft, delete: Bool) throws {
        let next = try delete ? rows.filter { $0.id != draft.item.id } : draft.applying(to: rows)
        let message: String
        if delete { message = "已删除物品" }
        else if !draft.moving.isEmpty { message = "已搬动 \(draft.moving.count) 种物品" }
        else if draft.editing { message = "已更新物品" }
        else { message = "已收纳 \(next.count - rows.count) 种物品" }

        var created: URL?
        if !delete, let bytes = draft.photoData, let id = draft.item.photo {
            let url = photoURL(id)
            try write(bytes, to: url)
            created = url
        }
        do {
            try save(next, message: message)
            removeUnusedPhotos()
        } catch {
            if let created { try? FileManager.default.removeItem(at: created) }
            throw error
        }
    }

    func removeUnusedPhotos() {
        guard !blocked,
              let urls = try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
        else { return }
        // A batch can share one photo. Keep files referenced by either snapshot.
        let keep = Set((rows + (previous ?? [])).compactMap(\.photo))
        for url in urls where url.pathExtension == "jpg" {
            if let key = UUID(uuidString: url.deletingPathExtension().lastPathComponent), !keep.contains(key) {
                try? FileManager.default.removeItem(at: url)
            }
        }
    }
}

struct InventoryView: View {
    @State private var book = LocalRecords<StoredItem>()
    @State private var query = ""
    @State private var room = ""
    @State private var draft: InventoryDraft?
    @State private var preview: StoredItem?
    @State private var copied: UUID?

    var body: some View {
        let found = StoredItem.search(book.rows, query: query, room: room)
        let shelves = Dictionary(grouping: found, by: \.place)
        let addresses = found.filter { $0.id == shelves[$0.place]?.first?.id }
        RecordsPage(book: $book, afterUndo: {
            reset()
            book.removeUnusedPhotos()
        }) {
            header(count: found.reduce(0) { $0 + $1.quantity }, places: shelves.count)
            if !book.rows.isEmpty {
                RecordsSearch(label: "搜物品、别名、位置", query: $query)
                roomChoices
                HStack {
                    DictationButton { text in
                        room = ""
                        query = StoredItem.spokenQuery(text)
                    }
                    Spacer()
                    if !query.isEmpty || !room.isEmpty { Button("清除筛选", action: reset) }
                }
            }
            if addresses.isEmpty {
                ContentUnavailableView(book.rows.isEmpty ? "清单是空的" : "没有匹配的物品",
                                       systemImage: "shippingbox",
                                       description: Text(book.rows.isEmpty ? "照片和清单仅保存在本机" : "试试其他名字"))
            }
            ForEach(addresses) { address in
                shelf(address)
                ForEach(shelves[address.place] ?? []) { row in
                    itemRow(row)
                }
            }
        }
        .navigationTitle("家庭储物清单")
        .onDisappear {
            guard draft == nil, preview == nil, (try? book.releaseUndo()) != nil else { return }
            book.removeUnusedPhotos()
        }
        .sheet(item: $draft) { draft in
            InventoryEditor(draft: draft, book: book) { value, delete in
                try book.commit(value, delete: delete)
                reset()
            }
        }
        .sheet(item: $preview) { item in
            NavigationStack {
                if let id = item.photo {
                    InventoryImage(url: book.photoURL(id))
                        .navigationTitle(item.name).navigationBarTitleDisplayMode(.inline)
                        .toolbar {
                            ToolbarItem(placement: .confirmationAction) { Button("完成") { preview = nil } }
                        }
                }
            }
        }
    }

    private func reset() {
        query = ""
        room = ""
        copied = nil
    }

    private func header(count: Int, places: Int) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 6) {
                Label(room.isEmpty ? "我的家" : room, systemImage: "house.fill")
                    .font(.headline)
                Text("\(places) 处 · \(count) 件")
                    .font(.title2.bold()).monospacedDigit()
            }
            Spacer()
            Button("收纳", systemImage: "plus") {
                draft = InventoryDraft(item: StoredItem(room: room))
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .tint(.black)
            .foregroundStyle(.white)
        }
        .foregroundStyle(.black)
        .padding(20)
        .background(Color(rgb: 0xb9eedc), in: RoundedRectangle(cornerRadius: 16))
    }

    private var roomChoices: some View {
        let groups = Dictionary(grouping: book.rows, by: { $0.place[0] })
        let rooms = groups.values.compactMap(\.first?.room).sorted()
        return ScrollView(.horizontal, showsIndicators: false) {
            HStack {
                ForEach([""] + rooms, id: \.self) { name in
                    Button(name.isEmpty ? "全部" : name) { room = room == name ? "" : name }
                        .buttonStyle(.plain)
                        .frame(minHeight: 44)
                        .padding(.horizontal, 16)
                        .foregroundStyle(room == name ? Color.paper : Color.primary)
                        .background(room == name ? Color.primary : Color.paper, in: Capsule())
                        .accessibilityAddTraits(room == name ? .isSelected : [])
                }
            }
        }
    }

    private func shelf(_ address: StoredItem) -> some View {
        HStack {
            Label(address.address, systemImage: "archivebox.fill")
                .font(.headline)
                .frame(maxWidth: .infinity, alignment: .leading)
            if query.isEmpty {
                Button("整处搬动", systemImage: "shippingbox.and.arrow.backward") {
                    draft = InventoryDraft(item: StoredItem(room: address.room, spot: address.spot),
                                           moving: book.rows.filter { $0.place == address.place })
                }
                .labelStyle(.iconOnly).frame(width: 44, height: 44)
            }
            Button("放这里", systemImage: "plus.circle") {
                draft = InventoryDraft(item: StoredItem(room: address.room, spot: address.spot))
            }
            .labelStyle(.iconOnly).frame(width: 44, height: 44)
        }
        .padding(.top, 4)
    }

    private func itemRow(_ row: StoredItem) -> some View {
        HStack {
            if let id = row.photo {
                Button { preview = row } label: {
                    InventoryImage(url: book.photoURL(id), thumbnail: true)
                        .frame(width: 48, height: 48).clipShape(RoundedRectangle(cornerRadius: 8))
                }
                .accessibilityLabel("查看\(row.name)照片")
            }
            Button {
                draft = InventoryDraft(item: row, editing: true, quantity: String(row.quantity))
            } label: {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(row.name).font(.body.weight(.medium))
                        if !row.note.isEmpty { Text(row.note).font(.subheadline).foregroundStyle(.secondary) }
                    }
                    Spacer()
                    Text("× \(row.quantity)").foregroundStyle(.secondary).monospacedDigit()
                }
                .frame(minHeight: 48).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            Button("复制\(row.name)的位置", systemImage: copied == row.id ? "checkmark" : "doc.on.doc") {
                UIPasteboard.general.string = row.label
                copied = row.id
            }
            .labelStyle(.iconOnly).frame(width: 44, height: 44)
        }
        .padding(12)
        .background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
    }
}

private struct InventoryImage: View {
    let url: URL
    var thumbnail = false
    @State private var image: UIImage?
    @State private var failed = false

    var body: some View {
        Group {
            if let image {
                Image(uiImage: image).resizable().aspectRatio(contentMode: thumbnail ? .fill : .fit)
            } else if failed {
                Label("照片已失效", systemImage: "exclamationmark.triangle").font(.caption)
            } else { ProgressView() }
        }
        .task(id: url) {
            let edge = thumbnail ? 160 : 1280
            let path = url
            image = await Task.detached(priority: .userInitiated) {
                try? PhotoCodec.decode(Data(contentsOf: path), edge: edge)
            }.value
            failed = image == nil
        }
    }
}

private struct InventoryEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State var draft: InventoryDraft
    let book: LocalRecords<StoredItem>
    let save: (InventoryDraft, Bool) throws -> Void
    @State private var error: String?
    @State private var processing = false
    @State private var confirm = false

    var body: some View {
        NavigationStack {
            Form {
                if let original = draft.moving.first {
                    Section(original.address) { Text(draft.moving.map(\.name).joined(separator: "、")) }
                } else {
                    Section(draft.editing ? "名称" : "物品名称 · 可用顿号分隔") {
                        TextField("护照、户口本放在书房文件柜", text: $draft.item.name, axis: .vertical)
                            .lineLimit(2...6)
                        DictationButton { text in
                            draft.item.name = text
                            fill()
                        }
                        Button("一句话填表", systemImage: "text.badge.checkmark", action: fill)
                            .disabled(draft.item.name.isEmpty)
                    }
                    photo
                }
                Section(draft.moving.isEmpty ? "存放位置" : "搬到哪里") {
                    TextField("房间（选填）", text: $draft.item.room)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(["客厅", "卧室", "书房", "厨房", "玄关", "卫生间"], id: \.self) { room in
                                Button(room) { draft.item.room = room }
                                    .buttonStyle(.bordered)
                                    .tint(draft.item.room == room ? Color.emphasis : .secondary)
                                    .frame(minHeight: 44)
                            }
                        }
                    }
                    TextField("具体位置，如文件柜第二层", text: $draft.item.spot)
                }
                if draft.moving.isEmpty {
                    Section {
                        LabeledContent("每种数量") {
                            TextField("1", text: $draft.quantity)
                                .keyboardType(.numberPad).multilineTextAlignment(.trailing)
                        }
                        TextField("别名或备注（选填）", text: $draft.item.note)
                    }
                }
                if draft.editing {
                    Button("删除物品", role: .destructive) { confirm = true }
                        .confirmationDialog("删除\(draft.item.name)？", isPresented: $confirm, titleVisibility: .visible) {
                            Button("删除", role: .destructive) { commit(true) }
                        }
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle(draft.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("取消") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(draft.moving.isEmpty ? "保存" : "搬动") { commit(false) }.disabled(processing)
                }
            }
            .alert("请核对", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
                Button("好") {}
            } message: { Text(error ?? "") }
        }
    }

    private var photo: some View {
        Section {
            if processing { ProgressView("处理照片…") }
            else {
                PhotoInput(title: draft.item.photo == nil ? "添加照片" : "替换照片") { input in
                    guard let first = input.first else { return }
                    processing = true
                    Task {
                        defer { processing = false }
                        do {
                            let bytes = try await first.load()
                            draft.photoData = try await Task.detached(priority: .userInitiated) {
                                try PhotoCodec.compress(bytes, mode: .quality(80), maxEdge: 1280).data
                            }.value
                            draft.item.photo = UUID()
                        } catch { self.error = error.localizedDescription }
                    }
                }
                .buttonStyle(.borderless)
                if let id = draft.item.photo {
                    if let bytes = draft.photoData, let image = UIImage(data: bytes) {
                        Image(uiImage: image).resizable().scaledToFit().frame(height: 120)
                    } else {
                        InventoryImage(url: book.photoURL(id)).frame(height: 120)
                    }
                    Button("移除照片", role: .destructive) {
                        draft.item.photo = nil
                        draft.photoData = nil
                    }
                }
            }
        }
    }

    private func fill() {
        do {
            let result = try InventorySentence.parse(draft.item.name)
            draft.item.name = result.name
            if !result.room.isEmpty { draft.item.room = result.room }
            draft.item.spot = result.spot
        } catch { self.error = error.localizedDescription }
    }

    private func commit(_ delete: Bool) {
        do {
            try save(draft, delete)
            dismiss()
        } catch { self.error = error.localizedDescription }
    }
}
