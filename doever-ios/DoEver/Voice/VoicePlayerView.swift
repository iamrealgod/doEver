import SwiftUI

private struct PlaybackUpdate: Encodable, Equatable {
    let position: Double
    let bookmarked: Bool
}

struct VoicePlayerView: View {
    let id: String
    var autoplay = false

    @EnvironmentObject private var access: AccessStore
    @Environment(\.scenePhase) private var phase
    @Environment(\.dismiss) private var dismiss
    @StateObject private var audio = VoiceAudio()
    @State private var job: VoiceJob?
    @State private var bookmarked = false
    @State private var original = false
    @State private var failure: String?
    @State private var retry = 0
    @State private var lastUpdate: PlaybackUpdate?
    @State private var pendingSync: Task<Void, Never>?
    @State private var syncFailure = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                if let job {
                    Text(job.title).font(.title2.bold())
                    if job.pending {
                        ProgressView(value: Double(job.progress), total: 100)
                        Text(job.statusText)
                        Text("离开此页后可在历史任务中继续查看。")
                            .font(.footnote).foregroundStyle(.secondary)
                    } else if job.status == "FAILED" {
                        Text(job.statusText)
                    } else if let file = audio.file {
                        controls(job, file: file)
                        transcript(job)
                    } else if failure == nil {
                        ProgressView("正在准备音频…")
                    }
                    if !job.pending {
                        NavigationLink {
                            VoiceView(draft: job)
                        } label: {
                            Label("编辑并重新生成", systemImage: "pencil.line")
                        }
                    }
                } else if failure == nil {
                    ProgressView("正在获取朗读任务…")
                }
                if let message = failure ?? audio.failure {
                    Text(message)
                    Button("重新加载", systemImage: "arrow.clockwise") {
                        sync()
                        audio.close()
                        audio.failure = nil
                        retry += 1
                    }
                }
            }
            .padding()
            .frame(maxWidth: 680)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .navigationTitle("朗读播放器")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: retry) { await load() }
        .onChange(of: access.code) { audio.close(); job = nil; dismiss() }
        .onChange(of: phase) { if phase == .background { sync() } }
        .onChange(of: audio.playing) { if !audio.playing { sync() } }
        .onChange(of: Int(audio.position) / 15) { if audio.playing { sync() } }
        .onDisappear { sync(); audio.close() }
    }

    private func controls(_ job: VoiceJob, file: URL) -> some View {
        VStack(spacing: 16) {
            Canvas { context, size in
                let stride = size.width / CGFloat(max(1, job.waveform.count))
                for (i, peak) in job.waveform.enumerated() {
                    let height = max(4, size.height * CGFloat(peak) / 100)
                    let rect = CGRect(x: CGFloat(i) * stride, y: (size.height - height) / 2,
                                      width: max(1, stride * 0.64), height: height)
                    let played = rect.minX < size.width * audio.position / max(0.01, audio.duration)
                    context.fill(Path(roundedRect: rect, cornerRadius: 2), with: .color(played ? .brand : .secondary.opacity(0.4)))
                }
            }.frame(height: 88)
            VStack {
                Slider(value: Binding(get: { audio.position }, set: audio.seek), in: 0...max(0.01, audio.duration)) {
                    Text("播放进度")
                } onEditingChanged: { if !$0 { sync() } }
                HStack {
                    Text(VoiceJob.clock(audio.position))
                    Spacer()
                    Text(VoiceJob.clock(audio.duration))
                }.font(.caption.monospacedDigit())
            }
            HStack {
                Button("收藏", systemImage: bookmarked ? "bookmark.fill" : "bookmark") {
                    bookmarked.toggle()
                    sync()
                }
                Spacer()
                Button("后退 15 秒", systemImage: "gobackward.15") { audio.seek(audio.position - 15) }
                Spacer()
                Button(audio.playing ? "暂停" : "播放", systemImage: audio.playing ? "pause.circle.fill" : "play.circle.fill") {
                    audio.toggle()
                }.font(.system(size: 56))
                Spacer()
                Button("前进 15 秒", systemImage: "goforward.15") { audio.seek(audio.position + 15) }
                Spacer()
                ShareLink(item: file) { Label("导出 MP3", systemImage: "square.and.arrow.up") }
            }
            .labelStyle(.iconOnly)
            .font(.title2)
            .buttonStyle(.borderless)
            HStack {
                ToolSelect("倍速", selection: $audio.rate, options: [Float(0.75), 1, 1.25, 1.5, 2].map { ($0, "\($0)×") })
                ToolSelect("定时关闭", selection: $audio.sleepMinutes, options: [0, 15, 30, 60].map {
                    ($0, $0 == 0 ? "定时关闭" : "\($0) 分钟")
                })
            }
            if let deadline = audio.deadline {
                Text("\(deadline.formatted(date: .omitted, time: .shortened)) 停止播放").font(.footnote)
            }
            if syncFailure {
                Button("进度或收藏同步失败，点此重试") { sync() }.font(.footnote)
            }
        }
    }

    private func transcript(_ job: VoiceJob) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            if !job.chapters.isEmpty {
                Picker("朗读内容", selection: $original) {
                    Text("章节").tag(false)
                    Text(job.sourceUrl == nil ? "原文" : "讲稿").tag(true)
                }.pickerStyle(.segmented)
            }
            if original || job.chapters.isEmpty {
                Text(job.text).lineSpacing(6).textSelection(.enabled)
            } else {
                let current = job.chapters.lastIndex { $0.start <= audio.position }
                ForEach(Array(job.chapters.enumerated()), id: \.offset) { index, chapter in
                    Button {
                        audio.seek(chapter.start)
                        if !audio.playing { audio.toggle() }
                    } label: {
                        HStack {
                            Image(systemName: current == index ? "waveform" : "play.circle")
                            Text(chapter.title).multilineTextAlignment(.leading)
                            Spacer()
                            Text(VoiceJob.clock(chapter.start)).font(.caption.monospacedDigit())
                        }
                        .frame(minHeight: 44)
                        .foregroundStyle(index == current ? Color.emphasis : .primary)
                    }
                }
            }
        }
    }

    private func load() async {
        let code = access.code
        failure = nil
        do {
            await pendingSync?.value
            while !Task.isCancelled && access.code == code {
                let value: VoiceJob = try await API.get("tts/tasks/\(id)", code: code)
                try Task.checkCancellation()
                guard access.code == code else { return }
                job = value
                if !value.pending {
                    if value.status == "FAILED" { return }
                    guard let path = value.audioUrl else { throw VoiceError("没有可用音频") }
                    bookmarked = value.bookmarked
                    lastUpdate = PlaybackUpdate(position: value.position, bookmarked: bookmarked)
                    try await audio.load(path, position: value.position, autoplay: autoplay)
                    return
                }
                try await Task.sleep(for: .seconds(2))
            }
        } catch {
            if !Task.isCancelled { failure = error.localizedDescription }
        }
    }

    // Serialize updates so a slower progress write cannot undo a newer bookmark.
    private func sync() {
        guard audio.file != nil, let job else { return }
        let update = PlaybackUpdate(position: min(audio.position, job.duration), bookmarked: bookmarked)
        guard update != lastUpdate || syncFailure else { return }
        let previous = pendingSync
        let code = access.code
        lastUpdate = update
        pendingSync = Task {
            await previous?.value
            guard code == access.code else { return }
            do {
                let _: EmptyResponse = try await API.post("tts/tasks/\(id)/playback", body: update, code: code)
                syncFailure = false
            } catch { syncFailure = true }
        }
    }
}
