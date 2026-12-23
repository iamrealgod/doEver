import SwiftUI

struct IDPhotoView: View {
    @State private var source: UIImage?
    @State private var sample = true
    @State private var preset = 0
    @State private var customWidth = "295"
    @State private var customHeight = "413"
    @State private var pose = PortraitPose()
    @State private var showGuides = true
    @State private var backdrop = 0
    @State private var tolerance = 38.0
    @State private var sheet = false
    @State private var limit = ""
    @State private var result: (image: UIImage, ratio: Double?, options: Portrait)?
    @State private var busy = false
    @State private var failure = ""
    @State private var confirmation = ""
    @FocusState private var editing: Bool

    private let ink = Color.themed(0x214e73, 0xb5dbff)

    private var size: CGSize? {
        if preset < Portrait.presets.count { return Portrait.presets[preset].1 }
        return Portrait.customSize(customWidth, customHeight)
    }

    private var options: Portrait {
        Portrait(size: size ?? Portrait.presets[0].1, pose: pose, backdrop: Portrait.colors[backdrop].1,
                 tolerance: Int(tolerance), printSheet: sheet)
    }

    private var validLimit: Bool {
        sheet || limit.isEmpty || (limit.allSatisfy(\.isNumber) && (10...500).contains(Int(limit) ?? 0))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(sample ? "示例照片" : "我的照片").font(.headline)
                        Text("仅在本机处理").font(.footnote).foregroundStyle(.secondary)
                    }
                    Spacer()
                    PhotoInput(title: sample ? "选择照片" : "更换照片") { images in
                        if let image = images.first { Task { await load(image) } }
                    }
                    .font(.subheadline.bold()).buttonStyle(.bordered)
                }
                stage
                if sheet {
                    Text("按 6 × 4 英寸冲印，关闭自动裁边。")
                        .font(.footnote).foregroundStyle(.secondary)
                } else {
                    adjustments
                }
                Divider()
                specifications
                swatches
                if !sheet {
                    HStack {
                        Text("体积上限")
                        Spacer()
                        field("不限", text: $limit)
                        Text("KB")
                    }
                    if !validLimit { Text("请输入 10–500 之间的整数，留空不限").font(.footnote).foregroundStyle(.red) }
                }
            }
            .disabled(busy)
            .frame(maxWidth: 620).padding(16).frame(maxWidth: .infinity)
        }
        .tint(ink)
        .background(Color.canvas)
        .navigationTitle("证件照制作").navigationBarTitleDisplayMode(.inline)
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) { actions }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("完成") { editing = false }
            }
        }
        .task { if source == nil { await load(.example) } }
        .onChange(of: size) { _, _ in fitPose() }
        .task(id: RenderKey(source: source.map(ObjectIdentifier.init), options: options)) {
            guard let source else { return }
            let settings = options
            do {
                try await Task.sleep(for: .milliseconds(60))
                let (image, ratio) = try await createPreview(source, options: settings)
                try Task.checkCancellation()
                result = (image, ratio, settings)
            } catch {
                if !Task.isCancelled { failure = error.localizedDescription }
            }
        }
        .alert("已保存到相册", isPresented: .init(get: { !confirmation.isEmpty }, set: { _ in confirmation = "" })) {
            Button("完成", role: .cancel) {}
        } message: { Text(confirmation) }
    }

    private struct RenderKey: Equatable {
        var source: ObjectIdentifier?
        var options: Portrait
    }

    private var stage: some View {
        let target = sheet ? Portrait.sheet : options.size
        return VStack(spacing: 12) {
            Group {
                if size == nil {
                    Text("请填写有效宽高")
                } else if let source {
                    if sheet {
                        if let result, result.options == options {
                            Image(uiImage: result.image).resizable().scaledToFit()
                                .accessibilityLabel("六寸排版预览")
                        } else {
                            ProgressView()
                        }
                    } else {
                        PortraitCrop(source: source, target: target, pose: $pose,
                                     preview: result?.options == options ? result?.image : nil, guides: showGuides)
                    }
                } else {
                    ProgressView()
                }
            }
            .frame(maxWidth: .infinity).frame(height: 264)
            Text("\(Int(target.width)) × \(Int(target.height)) px")
                .font(.system(.footnote, design: .monospaced)).foregroundStyle(ink)
            Picker("排版", selection: $sheet) {
                Text("单张取景").tag(false)
                Text("6 寸排版 · \(options.layout.rects.count) 枚").tag(true)
            }
            .pickerStyle(.segmented)
        }
        .padding(14)
        .background {
            Canvas { ctx, area in
                var grid = Path()
                for x in stride(from: 0, through: area.width, by: 20) {
                    grid.move(to: CGPoint(x: x, y: 0))
                    grid.addLine(to: CGPoint(x: x, y: area.height))
                }
                for y in stride(from: 0, through: area.height, by: 20) {
                    grid.move(to: CGPoint(x: 0, y: y))
                    grid.addLine(to: CGPoint(x: area.width, y: y))
                }
                ctx.stroke(grid, with: .color(.white.opacity(0.3)), lineWidth: 0.5)
            }
            .background(Color.themed(0xdbeafa, 0x173148)).clipShape(.rect(cornerRadius: 16))
        }
    }

    private var adjustments: some View {
        VStack(spacing: 6) {
            HStack {
                Text("缩放 \(Int((pose.zoom * 100).rounded()))%").monospacedDigit()
                Slider(value: .init(get: { pose.zoom }, set: { pose.zoom = $0; fitPose() }), in: 1...4)
                    .accessibilityLabel("缩放")
            }
            HStack {
                Button(showGuides ? "隐藏辅助线" : "显示辅助线", systemImage: "viewfinder") { showGuides.toggle() }
                Spacer()
                Button("旋转", systemImage: "rotate.right") { pose = PortraitPose(turn: (pose.turn + 1) % 4) }
                Spacer()
                Button("重置", systemImage: "arrow.counterclockwise") { pose = PortraitPose() }
            }
            .font(.subheadline).frame(minHeight: 44)
        }
    }

    private var specifications: some View {
        let presets = Portrait.presets.enumerated().map { ($0.offset, $0.element.0) }
        return VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 16) {
                Text("规格")
                ToolSelect("证件照规格", selection: $preset, options: presets + [(presets.count, "自定义像素")])
            }
            if preset == presets.count {
                HStack {
                    Text("宽")
                    field("宽度", text: $customWidth)
                    Text("高")
                    field("高度", text: $customHeight)
                    Text("px")
                }
            }
            if size == nil {
                Text("宽高须为 100–1200 的整数，比例在 1:2 至 2:1 之间").font(.footnote).foregroundStyle(.red)
            }
        }
    }

    private func field(_ title: String, text: Binding<String>) -> some View {
        TextField(title, text: text)
            .keyboardType(.numberPad).multilineTextAlignment(.trailing)
            .padding(.horizontal, 10).frame(maxWidth: 110, minHeight: 44)
            .background(Color.paper, in: .rect(cornerRadius: 10))
            .focused($editing)
            .onChange(of: text.wrappedValue) { _, next in text.wrappedValue = String(next.prefix(4)) }
    }

    @ViewBuilder private var swatches: some View {
        HStack {
            ForEach(Portrait.colors.indices, id: \.self) { index in
                let swatch = Portrait.colors[index]
                Button {
                    backdrop = index
                } label: {
                    VStack(spacing: 8) {
                        Circle().fill(Color(rgb: swatch.1 ?? 0xe6e6e6))
                            .frame(width: 32, height: 32)
                            .overlay {
                                if index == 0 { Image(systemName: "nosign").foregroundStyle(.gray) }
                                if index == backdrop {
                                    Circle().inset(by: -4).stroke(ink, lineWidth: 2)
                                }
                            }
                        Text(swatch.0).font(.footnote)
                    }
                    .frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(backdrop == index ? .isSelected : [])
            }
        }
        .padding(.vertical, 8)
        if backdrop != 0 {
            HStack {
                Text("换底范围 \(Int(tolerance))").monospacedDigit()
                Slider(value: $tolerance, in: 5...100, step: 1).accessibilityLabel("换底范围")
            }
            if let ratio = result?.ratio, ratio < 0.03 || ratio > 0.85 {
                Text("换底范围异常，请调整或保留原底。").font(.footnote).foregroundStyle(.red)
            } else {
                Text("适合纯色背景，请检查发丝和衣领边缘。").font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private var actions: some View {
        VStack(spacing: 8) {
            if !failure.isEmpty { Text(failure).font(.footnote).foregroundStyle(.red) }
            Button {
                Task { await save() }
            } label: {
                Label("保存\(sample ? "示例" : "")\(sheet ? "整版" : "单张")到相册", systemImage: "square.and.arrow.down")
                    .frame(maxWidth: .infinity, minHeight: 30)
            }
            .buttonStyle(.borderedProminent).controlSize(.large).tint(Color(rgb: 0x214e73))
            .disabled(!validLimit || busy || size == nil || result?.options != options)
        }
        .frame(maxWidth: 620).padding(.horizontal, 16).padding(.vertical, 10)
        .frame(maxWidth: .infinity).background(.bar)
    }

    private func fitPose() {
        if let source, let size { pose = pose.fitted(source: source.size, target: size) }
    }

    nonisolated private func decode(_ input: LocalImage) async throws -> UIImage {
        try PhotoCodec.decode(await input.load())
    }

    nonisolated private func createPreview(_ image: UIImage, options: Portrait) async throws -> (UIImage, Double?) {
        try options.render(image)
    }

    nonisolated private func encode(_ image: UIImage, limit: Int?) async throws -> JPEGPhoto {
        try PhotoCodec.exactPixels(image, limitKB: limit)
    }

    private func load(_ input: LocalImage) async {
        busy = true
        failure = ""
        defer { busy = false }
        do {
            let image = try await decode(input)
            if case .example = input { sample = true } else { sample = false }
            result = nil
            sheet = false
            pose = PortraitPose(offset: CGSize(width: 0, height: sample ? 0.035 : 0))
            source = image
        } catch {
            if !Task.isCancelled { failure = error.localizedDescription }
        }
    }

    private func save() async {
        guard let result, result.options == options, validLimit, size != nil else { return }
        busy = true
        editing = false
        failure = ""
        defer { busy = false }
        do {
            let photo = try await encode(result.image, limit: sheet ? nil : Int(limit))
            try await LocalImage.save([photo.data])
            confirmation = "\(Int(photo.size.width)) × \(Int(photo.size.height)) px · \(PhotoCodec.bytes(photo.data.count))"
        } catch { failure = error.localizedDescription }
    }
}

private struct PortraitCrop: View {
    let source: UIImage
    let target: CGSize
    @Binding var pose: PortraitPose
    let preview: UIImage?
    let guides: Bool
    @State private var initial: PortraitPose?

    var body: some View {
        GeometryReader { area in
            let frame = area.size
            let factor = pose.scale(source: source.size, target: frame)
            ZStack {
                if let preview {
                    Image(uiImage: preview).resizable()
                } else {
                    Image(uiImage: source).resizable()
                        .frame(width: source.size.width * factor, height: source.size.height * factor)
                        .rotationEffect(.degrees(Double(pose.turn) * 90))
                        .offset(x: pose.offset.width * frame.width, y: pose.offset.height * frame.height)
                }
            }
            .frame(width: frame.width, height: frame.height)
            .clipped()
            .background(.white)
            .overlay {
                if guides {
                    Path { line in
                        for ratio in [0.06, 0.36] {
                            line.move(to: CGPoint(x: 0, y: frame.height * ratio))
                            line.addLine(to: CGPoint(x: frame.width, y: frame.height * ratio))
                        }
                        line.move(to: CGPoint(x: frame.width / 2, y: 0))
                        line.addLine(to: CGPoint(x: frame.width / 2, y: frame.height))
                    }
                    .stroke(Color(rgb: 0x214e73), style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
                    .shadow(color: .white, radius: 1)
                }
            }
            .overlay { Rectangle().inset(by: -2).stroke(.white, lineWidth: 4) }
            .contentShape(Rectangle())
            .gesture(DragGesture().simultaneously(with: MagnifyGesture())
                .onChanged { value in
                    if initial == nil { initial = pose }
                    guard var next = initial else { return }
                    next.zoom *= value.second?.magnification ?? 1
                    let delta = value.first?.translation ?? .zero
                    next.offset.width += delta.width / frame.width
                    next.offset.height += delta.height / frame.height
                    pose = next.fitted(source: source.size, target: target)
                }
                .onEnded { _ in initial = nil })
        }
        .aspectRatio(target.width / target.height, contentMode: .fit)
        .accessibilityLabel("证件照取景框")
    }
}
