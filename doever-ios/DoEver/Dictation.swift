import AVFoundation
import SwiftUI

struct DictationButton: View {
    @EnvironmentObject private var access: AccessStore
    @State private var open = false
    let onText: (String) -> Void

    var body: some View {
        Button("语音", systemImage: "mic.fill") { open = true }
            .sheet(isPresented: $open) {
                NavigationStack {
                    Group {
                        if access.code.isEmpty {
                            AccessView()
                        } else {
                            RecorderPanel(code: access.code) { text in
                                open = false
                                onText(text)
                            }
                        }
                    }
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("取消") { open = false } }
                    }
                }
                .presentationDetents([.medium, .large])
            }
    }
}

private struct RecorderPanel: View {
    let code: String
    let complete: (String) -> Void
    @Environment(\.scenePhase) private var scene
    @State private var url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".m4a")
    @State private var recorder: AVAudioRecorder?
    @State private var recording = false
    @State private var sending = false
    @State private var error = ""

    var body: some View {
        VStack(spacing: 20) {
            if recording {
                TimelineView(.periodic(from: .now, by: 1)) { _ in
                    Text("\(Int(recorder?.currentTime ?? 0)) / 60 秒").font(.title.monospacedDigit())
                }
                Button("结束录音", systemImage: "stop.circle.fill") { stop() }
            } else if sending {
                ProgressView("正在转写…")
            } else if recorder != nil {
                CloudButton(purpose: .transcription) {
                    sending = true
                } label: {
                    Label("发送录音并转写", systemImage: "waveform")
                }.buttonStyle(.borderedProminent)
                Button("重新录制") { clear() }
            } else {
                Button("开始录音", systemImage: "mic.circle.fill") { recording = true }
                    .buttonStyle(.borderedProminent)
            }
            Text("确认发送后，本段录音将交给云端转写。请避免口述敏感信息。")
                .font(.footnote).foregroundStyle(.secondary)
            if !error.isEmpty { Text(error).foregroundStyle(.red) }
        }
        .padding()
        .navigationTitle("语音输入").navigationBarTitleDisplayMode(.inline)
        .task(id: recording) {
            guard recording else { return }
            error = ""
            guard await AVAudioApplication.requestRecordPermission() else {
                recording = false
                error = "请在系统设置中允许 DoEver 使用麦克风。"
                return
            }
            guard !Task.isCancelled else { return }
            do {
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.record)
                try session.setActive(true)
                let mic = try AVAudioRecorder(url: url, settings: [
                    AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 16000,
                    AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 48000
                ])
                guard mic.record(forDuration: 60) else { throw ServiceError("录音失败") }
                recorder = mic
                while mic.isRecording { try await Task.sleep(for: .milliseconds(300)) }
                stop()
            } catch is CancellationError {
            } catch {
                clear()
                self.error = "无法录音，请检查麦克风后重试。"
            }
        }
        .task(id: sending) {
            guard sending else { return }
            error = ""
            defer { sending = false }
            do {
                let data = try Data(contentsOf: url)
                let text: String = try await API.post("tts/transcribe", body: ["audio": data.base64EncodedString()], code: code)
                guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                    throw ServiceError("没听清，请重新录制。")
                }
                if !Task.isCancelled { complete(text) }
            } catch {
                self.error = error.localizedDescription
            }
        }
        .onChange(of: scene) { _, phase in if phase == .background { stop() } }
        .onDisappear { clear() }
    }

    private func stop() {
        recorder?.stop()
        if recording { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        recording = false
    }

    private func clear() {
        stop()
        recorder = nil
        try? FileManager.default.removeItem(at: url)
    }
}
