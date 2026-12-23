import SwiftUI

private struct BatchItem: Identifiable {
    let id = UUID()
    let source: LocalImage
    var originalBytes = 0
    var photo: JPEGPhoto?
    var thumbnail: UIImage?
    var failure: String?
    var saved = false

    func processed(mode: PhotoCodec.Mode, edge: Int) async throws -> Self {
        let data = try await source.load()
        return try autoreleasepool {
            let result = try PhotoCodec.compress(data, mode: mode, maxEdge: edge)
            let thumbnail = try PhotoCodec.decode(result.data, edge: 128)
            return BatchItem(source: source, originalBytes: data.count, photo: result, thumbnail: thumbnail)
        }
    }
}

struct CompressionView: View {
    @State private var fixed = false
    @State private var quality = 82.0
    @State private var limit = "200"
    @State private var edge = 4096
    @State private var applied: PhotoCodec.Mode?
    @State private var appliedEdge = 0
    @State private var batch: [BatchItem] = []
    @State private var active = 0
    @State private var operation: Task<Void, Never>?
    @State private var progress = ""
    @State private var failure = ""
    @FocusState private var editing: Bool

    private let pine = Color(red: 0.06, green: 0.14, blue: 0.11)
    private let lime = Color(red: 0.79, green: 1, blue: 0.33)

    private var mode: PhotoCodec.Mode? {
        if fixed { return .quality(Int(quality)) }
        guard let kb = Int(limit), limit.allSatisfy(\.isNumber), (1...20480).contains(kb) else { return nil }
        return .limitKB(kb)
    }

    private var changed: Bool { mode != applied || edge != appliedEdge }
    private var pending: [Int] { batch.indices.filter { batch[$0].photo != nil && !batch[$0].saved } }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                if batch.indices.contains(active) { results }
                controls
                VStack(alignment: .leading, spacing: 12) {
                    Text("长边上限 · px").font(.headline)
                    HStack(spacing: 8) {
                        ForEach([1080, 1600, 2048, 4096], id: \.self) { px in
                            Button {
                                edge = px
                            } label: {
                                Text(String(px)).font(.subheadline.bold()).minimumScaleFactor(0.7)
                                    .frame(maxWidth: .infinity, minHeight: 44)
                                    .foregroundStyle(edge == px ? lime : Color.primary)
                                    .background(edge == px ? pine : Color.paper, in: .rect(cornerRadius: 10))
                            }
                            .buttonStyle(.plain)
                            .accessibilityAddTraits(edge == px ? .isSelected : [])
                        }
                    }
                }
                Text("本机处理，最多 9 张，每张 ≤ 20 MiB、5000 万像素。导出 JPG，透明区域填白。")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .frame(maxWidth: 640).padding(16).frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .scrollDismissesKeyboard(.interactively)
        .navigationTitle("图片压缩").navigationBarTitleDisplayMode(.inline)
        .safeAreaInset(edge: .bottom) { actions }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("完成") { editing = false }
            }
        }
        .onDisappear { operation?.cancel() }
    }

    private var controls: some View {
        VStack(spacing: 14) {
            HStack(spacing: 4) {
                ForEach([false, true], id: \.self) { isFixed in
                    Button {
                        editing = false
                        fixed = isFixed
                    } label: {
                        Text(isFixed ? "固定画质" : "体积上限")
                            .font(.subheadline.bold()).frame(maxWidth: .infinity, minHeight: 44)
                            .foregroundStyle(fixed == isFixed ? pine : .white)
                            .background(fixed == isFixed ? lime : Color.clear, in: .rect(cornerRadius: 10))
                    }
                    .accessibilityAddTraits(fixed == isFixed ? .isSelected : [])
                }
            }
            .background(.white.opacity(0.08), in: .rect(cornerRadius: 10))
            HStack(alignment: .firstTextBaseline) {
                Group {
                    if fixed {
                        Text("\(Int(quality))")
                    } else {
                        TextField("KB", text: $limit)
                            .keyboardType(.numberPad).focused($editing).multilineTextAlignment(.trailing)
                            .accessibilityLabel("体积上限 KB")
                            .onChange(of: limit) { _, next in limit = String(next.prefix(5)) }
                    }
                }
                .font(.system(size: 56, weight: .semibold, design: .rounded))
                .monospacedDigit().minimumScaleFactor(0.6).frame(maxWidth: 176, alignment: .trailing)
                Text(fixed ? "%" : "KB").font(.title2.bold()).frame(width: 84, alignment: .leading)
            }
            if fixed {
                Slider(value: $quality, in: 1...100, step: 1)
                    .accessibilityLabel("画质")
            } else {
                HStack(alignment: .top, spacing: 0) {
                    ForEach(0...32, id: \.self) { tick in
                        Rectangle().fill(.white.opacity(0.5)).frame(width: 1, height: tick % 4 == 0 ? 16 : 6)
                        if tick < 32 { Spacer(minLength: 0) }
                    }
                }
                .accessibilityHidden(true)
                HStack {
                    ForEach([50, 100, 200, 500], id: \.self) { kb in
                        Button {
                            limit = String(kb)
                            editing = false
                        } label: {
                            Text(String(kb)).font(.headline)
                                .frame(maxWidth: .infinity, minHeight: 44)
                                .foregroundStyle(Int(limit) == kb ? pine : lime)
                                .background(Int(limit) == kb ? lime : Color.clear, in: .capsule)
                        }
                        .accessibilityLabel("\(kb) KB")
                    }
                }
            }
            Text(fixed ? "按长边等比缩小，体积可能增加" : mode == nil ? "请输入 1–20480 之间的整数 KB" : "每张独立试压，必要时等比缩小 · 1 KB = 1024 B")
                .foregroundStyle(mode == nil ? Color.orange : .white.opacity(0.8))
                .font(.footnote)
        }
        .buttonStyle(.plain).foregroundStyle(lime).tint(lime)
        .padding(16).background(pine, in: .rect(cornerRadius: 16))
        .disabled(operation != nil)
    }

    @ViewBuilder private var results: some View {
        let item = batch[active]
        HStack {
            Text("已完成 \(batch.filter { $0.photo != nil }.count) / \(batch.count)").font(.headline)
            Spacer()
            PhotoInput(title: "重新选图", count: 9) { run($0) }
                .disabled(operation != nil || mode == nil)
        }
        if batch.count > 1 {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(batch.indices, id: \.self) { i in
                        Button {
                            active = i
                        } label: {
                            Group {
                                if let image = batch[i].thumbnail {
                                    Image(uiImage: image).resizable().scaledToFill()
                                } else {
                                    Text(batch[i].failure == nil ? "\(i + 1)" : "!")
                                }
                            }
                            .frame(width: 50, height: 50).clipShape(.rect(cornerRadius: 8))
                            .overlay(alignment: .bottomTrailing) {
                                if batch[i].saved {
                                    Image(systemName: "checkmark.circle.fill").foregroundStyle(lime, pine)
                                }
                            }
                            .padding(2)
                            .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(i == active ? Color.brand : .clear, lineWidth: 2) }
                        }
                        .accessibilityLabel("第 \(i + 1) 张\(batch[i].failure == nil ? batch[i].saved ? "已保存" : "" : "处理失败")")
                    }
                }
            }
        }
        if let photo = item.photo {
            CompressionPreview(item: item, photo: photo).id(item.id)
        } else {
            Text(item.failure ?? "待处理").foregroundStyle(.secondary)
        }
    }

    private var actions: some View {
        VStack(spacing: 8) {
            if !failure.isEmpty { Text(failure).font(.footnote).foregroundStyle(.red) }
            if operation != nil {
                HStack {
                    ProgressView()
                    Text(progress)
                }
                .frame(minHeight: 44)
            } else if batch.isEmpty {
                PhotoInput(title: "选图压缩", count: 9) { run($0) }
                    .disabled(mode == nil)
            } else if changed || batch.allSatisfy({ $0.photo == nil }) {
                Button("重新压缩 \(batch.count) 张") { run() }.disabled(mode == nil)
            } else {
                HStack {
                    if batch.contains(where: { $0.photo == nil }) {
                        Button("重试失败项") { run() }.buttonStyle(.bordered)
                    } else if pending.count > 1 && pending.contains(active) {
                        Button("保存本张") { save([active]) }.buttonStyle(.bordered)
                    }
                    Button(pending.isEmpty ? "已保存" : "保存到相册 · \(pending.count) 张") { save(pending) }
                        .disabled(pending.isEmpty)
                }
            }
        }
        .controlSize(.large).buttonStyle(.borderedProminent)
        .tint(Color.themed(0x10241d, 0x28725a)).frame(maxWidth: .infinity)
        .padding(.vertical, 10).background(.bar)
    }

    private func run(_ sources: [LocalImage]? = nil) {
        guard let mode, operation == nil else { return }
        editing = false
        if let sources {
            batch = sources.map { BatchItem(source: $0) }
            active = 0
        } else if changed {
            batch = batch.map { BatchItem(source: $0.source) }
        }
        applied = mode
        appliedEdge = edge
        failure = ""
        operation = Task {
            defer { operation = nil }
            for i in batch.indices where batch[i].photo == nil {
                if Task.isCancelled { return }
                progress = "压缩中 · \(i + 1) / \(batch.count)"
                do {
                    let item = try await batch[i].processed(mode: mode, edge: appliedEdge)
                    batch[i] = item
                } catch {
                    batch[i].failure = error.localizedDescription
                }
            }
            active = batch.firstIndex { $0.photo != nil } ?? 0
        }
    }

    private func save(_ indices: [Int]) {
        failure = ""
        progress = "保存中"
        operation = Task {
            defer { operation = nil }
            do {
                try await LocalImage.save(indices.compactMap { batch[$0].photo?.data })
                for i in indices { batch[i].saved = true }
            } catch { failure = error.localizedDescription }
        }
    }
}

private struct CompressionPreview: View {
    let item: BatchItem
    let photo: JPEGPhoto
    @GestureState private var pressed = false
    @State private var original: UIImage?
    @State private var zoom = false

    var body: some View {
        let delta = 100 * Double(item.originalBytes - photo.data.count) / Double(item.originalBytes)
        VStack(spacing: 10) {
            image.frame(maxWidth: .infinity).frame(height: 220)
                .background(Color.paper, in: .rect(cornerRadius: 12))
                .onTapGesture { zoom = true }
            HStack {
                compare
                Spacer()
                Button("放大对比", systemImage: "arrow.up.left.and.arrow.down.right") { zoom = true }
            }
            HStack {
                Text("\(PhotoCodec.bytes(item.originalBytes)) → \(PhotoCodec.bytes(photo.data.count))")
                Spacer()
                Text((delta >= 0 ? "省 " : "增 ") + String(format: "%.1f%%", abs(delta)))
                    .padding(.horizontal, 8).padding(.vertical, 4)
                    .background((delta >= 0 ? Color.green : .orange).opacity(0.18), in: .capsule)
            }
            .font(.subheadline.bold())
            Text("\(Int(photo.size.width)) × \(Int(photo.size.height)) px · 画质 \(photo.quality) · \(photo.data.count) 字节")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .task { original = try? await preview(item.source) }
        .fullScreenCover(isPresented: $zoom) {
            VStack {
                HStack {
                    compare
                    Spacer()
                    Button("完成") { zoom = false }
                }
                .padding()
                ScrollView([.vertical, .horizontal]) {
                    image.frame(width: photo.size.width, height: photo.size.height)
                }
                .defaultScrollAnchor(.center)
            }
        }
    }

    nonisolated private func preview(_ source: LocalImage) async throws -> UIImage {
        try PhotoCodec.decode(await source.load())
    }

    private var compare: some View {
        Label(pressed ? "原图" : "按住看原图", systemImage: "hand.tap")
            .frame(minHeight: 44)
            .gesture(DragGesture(minimumDistance: 0).updating($pressed) { _, state, _ in state = true })
            .opacity(original == nil ? 0.4 : 1)
            .allowsHitTesting(original != nil)
    }

    @ViewBuilder private var image: some View {
        if let image = pressed ? original : UIImage(data: photo.data) {
            Image(uiImage: image).resizable().scaledToFit()
        }
    }
}
