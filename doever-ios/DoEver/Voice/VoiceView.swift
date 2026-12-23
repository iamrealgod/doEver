import AVFoundation
import PhotosUI
import SwiftUI
import Vision

struct VoiceView: View {
    @EnvironmentObject private var access: AccessStore
    @AppStorage(VoiceTerm.key) private var termData = Data()
    @AppStorage("voice.cloudRole") private var roleID = ""
    @AppStorage("voice.systemRole") private var systemID = ""
    @StateObject private var narrator = LocalNarrator()
    @StateObject private var preview = VoiceAudio()
    @State private var cloud = false
    @State private var web = false
    @State private var text = ""
    @State private var link = ""
    @State private var rate: Float = 1
    @State private var systemVoices: [(String, String)] = []
    @State private var roles = [VoiceRole]()
    @State private var draftVoiceID: String?
    @State private var loadingRoles = false
    @State private var importing = false
    @State private var photo: PhotosPickerItem?
    @State private var recognizing = false
    @State private var retry = 0
    @State private var sample: VoiceRole?
    @State private var sending = false
    @State private var jobID: String?
    @State private var failure: String?
    @FocusState private var editing: Bool

    init(draft: VoiceJob? = nil) {
        _cloud = State(initialValue: draft != nil)
        _draftVoiceID = State(initialValue: draft?.voiceId)
        _text = State(initialValue: draft?.text ?? "")
        _link = State(initialValue: draft?.sourceUrl ?? "")
        _web = State(initialValue: draft?.text.isEmpty == true && draft?.sourceUrl != nil)
    }

    private var terms: [String: String] { VoiceTerm.decode(termData) }
    private var isLink: Bool { cloud && web }
    private var blank: Bool { text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    private var reader: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Picker("朗读方式", selection: $cloud) {
                    Text("本机朗读").tag(false)
                    Text("千问云端").tag(true)
                }
                .pickerStyle(.segmented)
                editor
                if cloud { cloudControls } else { localControls }
                NavigationLink {
                    TermsView()
                } label: {
                    HStack {
                        Label("术语读音", systemImage: "character.book.closed")
                        Spacer()
                        Text("\(terms.count) 个词").foregroundStyle(.secondary)
                        Image(systemName: "chevron.right").font(.caption)
                    }
                    .frame(minHeight: 44)
                }
                .buttonStyle(.plain)
                if !cloud && !blank && text.utf16.count <= 2000 { sentences }
            }
            .disabled(sending || recognizing)
            .padding()
            .frame(maxWidth: 680)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas)
        .navigationTitle("文字转语音")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink { VoiceHistoryView() } label: {
                    Label("历史任务", systemImage: "clock.arrow.circlepath")
                }
            }
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("完成") { editing = false }
            }
        }
        .navigationDestination(item: $jobID) { id in
            VoicePlayerView(id: id, autoplay: true)
        }
    }

    var body: some View {
        reader
        .fileImporter(isPresented: $importing, allowedContentTypes: [.plainText, UTType(filenameExtension: "md") ?? .text]) { result in
            do { append(try VoiceScript.read(result.get())) }
            catch { failure = error.localizedDescription }
        }
        .task(id: photo) { await scan() }
        .task(id: sample?.id) { await playSample() }
        .task(id: cloud ? retry : nil) {
            if cloud && !access.code.isEmpty { await fetchRoles() }
        }
        .onAppear {
            if systemVoices.isEmpty {
                systemVoices = [("", "系统普通话")] + AVSpeechSynthesisVoice.speechVoices()
                    .filter { $0.language.hasPrefix("zh") || $0.language.hasPrefix("yue") }
                    .map { ($0.identifier, "\($0.name) · \($0.language)") }
                if !systemVoices.contains(where: { $0.0 == systemID }) { systemID = "" }
            }
        }
        .onDisappear { stop() }
        .onChange(of: access.code) { stop(); roles.removeAll(); retry += 1 }
        .onChange(of: cloud) { stop() }
        .onChange(of: roleID) { sample = nil }
        .onChange(of: systemID) { narrator.stop() }
        .onChange(of: text) { narrator.stop() }
        .onChange(of: narrator.failure) { failure = narrator.failure; narrator.failure = nil }
        .onChange(of: preview.failure) { failure = preview.failure; preview.failure = nil }
        .alert("朗读提示", isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } })) {
            Button("知道了", role: .cancel) {}
        } message: { Text(failure ?? "") }
    }

    private var editor: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Label(isLink ? "文章链接" : "朗读稿", systemImage: isLink ? "link" : "text.alignleft")
                    .font(.headline)
                Spacer()
                if cloud {
                    Button(web ? "输入文字" : "网页转语音") { web.toggle() }
                } else if text.isEmpty {
                    Button("填入示例") { text = "风吹过山谷，带来松针的清香。沿着小路再走一会儿，就能看到海。" }
                }
            }
            .font(.subheadline)
            if isLink {
                TextField("https://…", text: $link, axis: .vertical)
                    .lineLimit(3...6)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .keyboardType(.URL)
                    .focused($editing)
            } else {
                TextEditor(text: $text)
                    .focused($editing)
                    .lineSpacing(6)
                    .scrollContentBackground(.hidden)
                    .frame(height: 174)
                    .overlay(alignment: .topLeading) {
                        if text.isEmpty {
                            Text("输入或粘贴想听的文字…")
                                .foregroundStyle(.secondary)
                                .padding(.top, 8).padding(.leading, 5)
                                .allowsHitTesting(false)
                        }
                    }
                Divider()
                HStack(spacing: 0) {
                    PasteButton(payloadType: String.self) { values in
                        append(values.joined(separator: "\n"))
                    }
                    .labelStyle(.iconOnly)
                    Button { importing = true } label: {
                        Image(systemName: "doc.badge.plus").frame(width: 44, height: 44)
                    }.accessibilityLabel("导入 TXT 或 Markdown")
                    PhotosPicker(selection: $photo, matching: .images) {
                        Image(systemName: "text.viewfinder").frame(width: 44, height: 44)
                    }.accessibilityLabel("从相册本机识字")
                    Spacer()
                    if recognizing {
                        ProgressView()
                    } else {
                        Text("\(text.utf16.count) / 2000")
                            .monospacedDigit().font(.footnote)
                            .foregroundStyle(text.utf16.count > 2000 ? Color.red : .secondary)
                    }
                }
            }
        }
        .padding()
        .background(Color.paper, in: RoundedRectangle(cornerRadius: 16))
    }

    private var localControls: some View {
        VStack(spacing: 16) {
            ToolSelect("中文声音", selection: $systemID, options: systemVoices)
            HStack(spacing: 12) {
                Image(systemName: "tortoise")
                Slider(value: $rate, in: 0.5...1.75, step: 0.05)
                    .disabled(narrator.current != nil)
                    .accessibilityLabel("朗读速度")
                Image(systemName: "hare")
                Text(String(format: "%.2f×", rate)).font(.callout.monospacedDigit())
            }
            HStack {
                Button {
                    if narrator.current == nil { read(from: 0) } else { narrator.togglePause() }
                } label: {
                    Label(narrator.current == nil ? "开始朗读" : narrator.paused ? "继续" : "暂停",
                          systemImage: narrator.current == nil ? "waveform" : narrator.paused ? "play.fill" : "pause.fill")
                        .frame(maxWidth: .infinity, minHeight: 32)
                }
                .buttonStyle(.borderedProminent)
                .accessibilityLabel(narrator.current == nil ? "开始朗读" : narrator.paused ? "继续" : "暂停")
                .accessibilityIdentifier("voice.play")
                .disabled(blank || text.utf16.count > 2000)
                if narrator.current != nil {
                    Button("停止", systemImage: "stop.fill") { narrator.stop() }.buttonStyle(.bordered)
                }
            }
        }
    }

    private var sentences: some View {
        LazyVStack(alignment: .leading, spacing: 0) {
            Text("逐句听").font(.headline).padding(.bottom, 8)
            ForEach(Array(VoiceScript.sentences(text).enumerated()), id: \.offset) { index, sentence in
                Button {
                    read(from: index)
                } label: {
                    HStack(alignment: .firstTextBaseline) {
                        Image(systemName: narrator.current == index ? "waveform" : "play.circle")
                            .foregroundStyle(Color.brand)
                        Text(sentence).multilineTextAlignment(.leading)
                            .fontWeight(narrator.current == index ? .semibold : .regular)
                    }
                    .padding(.vertical, 12).frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("voice.sentence.\(index)")
                Divider()
            }
        }
    }

    @ViewBuilder private var cloudControls: some View {
        if access.code.isEmpty {
            NavigationLink {
                AccessView()
            } label: {
                Label("连接个人访问码", systemImage: "key").frame(maxWidth: .infinity, minHeight: 32)
            }.buttonStyle(.borderedProminent)
        } else if roles.isEmpty && loadingRoles {
            ProgressView("加载云端声音…")
        } else if roles.isEmpty {
            Button("加载云端声音", systemImage: "arrow.clockwise") { retry += 1 }
        } else {
            HStack {
                ToolSelect("声音角色", selection: $roleID, options: roles.map { ($0.id, $0.name) })
                Button(sample == nil ? "试听" : "停止") {
                    sample = sample == nil ? roles.first(where: { $0.id == roleID }) : nil
                }.buttonStyle(.bordered)
            }
            if let role = roles.first(where: { $0.id == roleID }) {
                Text(role.description).foregroundStyle(.secondary)
            }
            Text(isLink
                 ? "公开文章链接将发送到云端整理为中文讲稿，链接、讲稿和音频保存在历史中。"
                 : "原文和读音词典将发送到云端合成，原文和音频保存在历史中。")
                .font(.footnote).foregroundStyle(.secondary)
            CloudButton(purpose: .reading) {
                Task { await submit() }
            } label: {
                Group {
                    if sending { ProgressView() }
                    else { Label("生成或复用 MP3", systemImage: "waveform") }
                }
                .frame(maxWidth: .infinity, minHeight: 32)
            }
            .buttonStyle(.borderedProminent)
            .disabled(isLink ? link.isEmpty : blank || text.utf16.count > 2000)
        }
    }

    private func stop() {
        narrator.stop()
        sample = nil
        preview.close()
    }

    private func append(_ value: String) {
        let updated = blank ? value : text + "\n" + value
        guard updated.utf16.count <= 2000 else {
            failure = "合并后超过 2000 字，请分段导入"
            return
        }
        text = updated
    }

    private func read(from index: Int) {
        editing = false
        narrator.read(VoiceScript.sentences(text), from: index, terms: terms, rate: rate, voiceID: systemID)
    }

    private func scan() async {
        guard let photo else { return }
        recognizing = true
        defer { recognizing = false; self.photo = nil }
        do {
            guard let data = try await photo.loadTransferable(type: Data.self),
                  data.count <= 20 * 1024 * 1024 else { throw VoiceError("请选择 20 MB 以内的照片") }
            let content = try await Self.recognize(data)
            try Task.checkCancellation()
            append(content)
        } catch {
            if !Task.isCancelled { failure = error.localizedDescription }
        }
    }

    private nonisolated static func recognize(_ data: Data) async throws -> String {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: 2500
              ] as CFDictionary) else { throw VoiceError("无法读取照片") }
        let request = VNRecognizeTextRequest()
        request.recognitionLanguages = ["zh-Hans", "en-US", "zh-Hant"]
        try VNImageRequestHandler(cgImage: image).perform([request])
        let text = request.results?.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
        guard let text, !text.isEmpty else { throw VoiceError("未识别出文字，请选择更清晰的图片") }
        return text
    }

    private func fetchRoles() async {
        loadingRoles = true
        defer { loadingRoles = false }
        do {
            let result: [VoiceRole] = try await API.get("tts/voices", code: access.code)
            try Task.checkCancellation()
            guard let first = result.first else { throw VoiceError("暂无可用的云端声音") }
            roles = result
            if let draftVoiceID { roleID = draftVoiceID; self.draftVoiceID = nil }
            if !result.contains(where: { $0.id == roleID }) { roleID = first.id }
        } catch {
            if !Task.isCancelled { failure = error.localizedDescription }
        }
    }

    private func playSample() async {
        preview.close()
        guard let sample else { return }
        do {
            try await preview.load(sample.previewUrl, preview: true)
            while preview.playing { try await Task.sleep(for: .milliseconds(300)) }
            try Task.checkCancellation()
            self.sample = nil
        } catch {
            if !Task.isCancelled { failure = "试听失败，请检查网络后重试"; self.sample = nil }
        }
    }

    private func submit() async {
        guard !sending else { return }
        sending = true
        defer { sending = false }
        stop()
        editing = false
        let code = access.code
        do {
            let request = try VoiceRequest(source: web ? link : text, web: web, voiceID: roleID, terms: terms)
            let job: VoiceJob = try await API.post(web ? "tts/web-tasks" : "tts/tasks", body: request, code: code)
            if code == access.code { jobID = job.id }
        } catch {
            if code == access.code { failure = error.localizedDescription }
        }
    }
}
