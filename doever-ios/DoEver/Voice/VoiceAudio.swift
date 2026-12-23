import AVFoundation
import SwiftUI

private func prepareVoiceAudio() throws {
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playback, mode: .spokenAudio)
    try session.setActive(true)
}

private func releaseVoiceAudio() {
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
}

@MainActor
final class LocalNarrator: NSObject, ObservableObject, @preconcurrency AVSpeechSynthesizerDelegate {
    @Published private(set) var current: Int?
    @Published private(set) var paused = false
    @Published var failure: String?
    private let speaker = AVSpeechSynthesizer()
    private var lines = [String]()
    private var rate: Float = 1
    private var voice: AVSpeechSynthesisVoice?
    private var utterance: AVSpeechUtterance?

    override init() {
        super.init()
        speaker.delegate = self
    }

    func read(_ sentences: [String], from index: Int, terms: [String: String], rate: Float, voiceID: String) {
        stop()
        guard sentences.indices.contains(index) else { return }
        voice = AVSpeechSynthesisVoice(identifier: voiceID) ?? AVSpeechSynthesisVoice(language: "zh-CN")
        guard voice != nil else {
            failure = "未找到中文声音，请在系统设置的辅助功能中下载中文声音"
            return
        }
        do {
            try prepareVoiceAudio()
            self.rate = rate
            lines = sentences.map { VoiceTerm.pronounce($0, with: terms) }
            speak(index)
        } catch {
            failure = "无法启用音频，请稍后再试"
        }
    }

    private func speak(_ index: Int) {
        let passage = AVSpeechUtterance(string: lines[index])
        passage.voice = voice
        passage.rate = min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * rate)
        current = index
        utterance = passage
        speaker.speak(passage)
    }

    func togglePause() {
        if paused {
            if speaker.continueSpeaking() { paused = false }
        } else if speaker.pauseSpeaking(at: .immediate) {
            paused = true
        }
    }

    func stop() {
        guard current != nil else { return }
        utterance = nil
        current = nil
        paused = false
        lines = []
        speaker.stopSpeaking(at: .immediate)
        releaseVoiceAudio()
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        guard utterance === self.utterance, let current else { return }
        if lines.indices.contains(current + 1) { speak(current + 1) }
        else { stop() }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        if utterance === self.utterance { stop() }
    }
}

@MainActor
final class VoiceAudio: NSObject, ObservableObject, @preconcurrency AVAudioPlayerDelegate {
    @Published private(set) var file: URL?
    @Published private(set) var playing = false
    @Published private(set) var position: Double = 0
    @Published private(set) var duration: Double = 0
    @Published private(set) var deadline: Date?
    @Published var failure: String?
    @Published var rate: Float = 1 {
        didSet { player?.rate = rate }
    }
    @Published var sleepMinutes = 0 {
        didSet { deadline = sleepMinutes == 0 ? nil : Date().addingTimeInterval(Double(sleepMinutes * 60)) }
    }

    private var player: AVAudioPlayer?
    private var timer: Timer?

    func load(_ path: String, preview: Bool = false, position: Double = 0, autoplay: Bool = true) async throws {
        let temporary = try await API.downloadAudio(path)
        defer { try? FileManager.default.removeItem(at: temporary) }
        try Task.checkCancellation()
        let localURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("DoEver-\(UUID().uuidString)")
            .appendingPathExtension(preview ? "wav" : "mp3")
        try FileManager.default.moveItem(at: temporary, to: localURL)
        do {
            let audio = try AVAudioPlayer(contentsOf: localURL)
            audio.enableRate = true
            audio.rate = rate
            audio.delegate = self
            guard audio.prepareToPlay() else { throw VoiceError("无法解码音频，请重试") }
            file = localURL
            player = audio
            duration = audio.duration
            seek(position < duration - 0.5 ? position : 0)
            if autoplay { toggle() }
        } catch {
            try? FileManager.default.removeItem(at: localURL)
            throw error
        }
    }

    func seek(_ value: Double) {
        position = min(max(value, 0), duration)
        player?.currentTime = position
    }

    func toggle() {
        guard let player else { return }
        if playing {
            player.pause()
            position = player.currentTime
            endPlayback()
        } else {
            do {
                try prepareVoiceAudio()
                if position >= duration { seek(0) }
                guard player.play() else { throw VoiceError("播放失败") }
                playing = true
                timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
                    Task { @MainActor in self?.tick() }
                }
            } catch {
                failure = "音频暂时无法播放，请稍后再试"
                releaseVoiceAudio()
            }
        }
    }

    private func tick() {
        guard let player, playing else { return }
        position = player.currentTime
        if let deadline, Date() >= deadline {
            sleepMinutes = 0
            toggle()
        } else if !player.isPlaying {
            endPlayback()
        }
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        guard player === self.player else { return }
        if flag { position = duration }
        else { failure = "播放中断，请重新加载" }
        endPlayback()
    }

    private func endPlayback() {
        timer?.invalidate()
        timer = nil
        if playing { releaseVoiceAudio() }
        playing = false
    }

    func close() {
        player?.stop()
        player = nil
        endPlayback()
        if let file { try? FileManager.default.removeItem(at: file) }
        file = nil
        sleepMinutes = 0
    }
}
