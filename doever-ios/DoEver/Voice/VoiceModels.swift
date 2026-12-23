import Foundation

struct VoiceError: LocalizedError {
    let errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

struct VoiceRole: Decodable, Identifiable {
    let id, name, description, previewUrl: String
}

struct VoiceJob: Decodable, Identifiable {
    struct Chapter: Decodable {
        let title: String
        let start: Double
    }

    let id, status, title, text, voiceId: String
    let progress: Int
    let audioUrl, error, sourceUrl: String?
    let duration, position: Double
    let bookmarked: Bool
    let chapters: [Chapter]
    let waveform: [Int]

    var pending: Bool { status != "COMPLETED" && status != "FAILED" }

    var statusText: String {
        switch status {
        case "PENDING": "排队中"
        case "FETCHING": "正在读取网页"
        case "READING": "正在分析文章"
        case "WRITING": "正在整理讲稿"
        case "ANALYZING": "正在分析"
        case "SYNTHESIZING": "正在合成 \(progress)%"
        case "COMPLETED": position > 0 && position < duration ? "已听 \(Self.clock(position))" : "已完成"
        case "FAILED": error ?? "生成失败"
        default: "正在处理"
        }
    }

    static func clock(_ seconds: Double) -> String {
        let total = Int(max(0, seconds))
        return String(format: "%02d:%02d", total / 60, total % 60)
    }
}

struct VoiceRequest: Encodable {
    let text: String?
    let url: String?
    let voiceId: String
    let terms: [String: String]

    init(source: String, web: Bool, voiceID: String, terms: [String: String]) throws {
        let clean = source.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, !voiceID.isEmpty else { throw VoiceError("请填写内容并选择声音") }
        if web {
            guard clean.utf16.count <= 2048, let parts = URLComponents(string: clean),
                  ["https", "http"].contains(parts.scheme?.lowercased()), parts.host?.isEmpty == false,
                  parts.user == nil, parts.password == nil else {
                throw VoiceError("请填写有效的公开文章链接")
            }
        } else if clean.utf16.count > 2000 {
            throw VoiceError("云端单次最多 2000 字，请分段提交")
        }
        self.text = web ? nil : clean
        self.url = web ? clean : nil
        self.voiceId = voiceID
        self.terms = terms
    }
}

struct VoiceTerm: Identifiable {
    static let key = "voice.terms"
    let id = UUID()
    var word = ""
    var reading = ""

    static func decode(_ data: Data) -> [String: String] {
        (try? JSONDecoder().decode([String: String].self, from: data)) ?? [:]
    }

    static func encode(_ items: [Self]) throws -> Data {
        var result: [String: String] = [:]
        for item in items {
            let word = item.word.trimmingCharacters(in: .whitespacesAndNewlines)
            let reading = item.reading.trimmingCharacters(in: .whitespacesAndNewlines)
            if word.isEmpty && reading.isEmpty { continue }
            guard !word.isEmpty, !reading.isEmpty else { throw VoiceError("请补全原词和读音") }
            guard word.utf16.count <= 60, reading.utf16.count <= 80 else {
                throw VoiceError("原词最多 60 字，读音最多 80 字")
            }
            guard result[word] == nil else { throw VoiceError("原词「\(word)」重复了") }
            result[word] = reading
        }
        guard result.count <= 40 else { throw VoiceError("最多保存 40 个词") }
        return try JSONEncoder().encode(result)
    }

    // Match once, longest first, so a new reading never triggers another replacement.
    static func pronounce(_ text: String, with terms: [String: String]) -> String {
        let keys = terms.keys.filter { !$0.isEmpty }.sorted { $0.utf16.count > $1.utf16.count }
        guard !keys.isEmpty else { return text }
        var output = ""
        var rest = text[...]
        while !rest.isEmpty {
            if let word = keys.first(where: { rest.hasPrefix($0) }) {
                output += terms[word] ?? word
                rest = rest.dropFirst(word.count)
            } else {
                output.append(rest.removeFirst())
            }
        }
        return output
    }
}

enum VoiceScript {
    static func sentences(_ text: String) -> [String] {
        var result: [String] = []
        var chunk = ""
        for c in text {
            chunk.append(c)
            if c.isNewline || "。！？!?；".contains(c) {
                let sentence = chunk.trimmingCharacters(in: .whitespacesAndNewlines)
                if !sentence.isEmpty { result.append(sentence) }
                chunk = ""
            }
        }
        let tail = chunk.trimmingCharacters(in: .whitespacesAndNewlines)
        if !tail.isEmpty { result.append(tail) }
        return result
    }

    static func read(_ url: URL) throws -> String {
        let scope = url.startAccessingSecurityScopedResource()
        defer { if scope { url.stopAccessingSecurityScopedResource() } }
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        guard let data = try handle.read(upToCount: 16_001), !data.isEmpty else {
            throw VoiceError("文件为空")
        }
        guard data.count <= 16_000 else { throw VoiceError("文件超过 16 KB，请分段导入") }
        guard let text = String(data: data, encoding: .utf8) else {
            throw VoiceError("请使用 UTF-8 编码的 TXT 或 Markdown 文件")
        }
        return text.trimmingCharacters(in: CharacterSet(charactersIn: "\u{feff}"))
    }
}
