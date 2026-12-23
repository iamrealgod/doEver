import Security
import SwiftUI

enum SupportSite {
    static func page(_ name: String, api: String = API.address) -> URL? {
        let path = "/ios/\(name)/"
        guard let site = URL(string: api), site.scheme == "https", site.host != nil,
              site.user == nil, site.password == nil, let link = URL(string: path, relativeTo: site)
        else { return nil }
        return link.absoluteURL
    }

    static var email: URL? {
        guard let address = Bundle.main.object(forInfoDictionaryKey: "DoEverSupportEmail") as? String,
              !address.isEmpty else { return nil }
        return URL(string: "mailto:" + address)
    }
}

enum CloudPurpose: String, CaseIterable {
    case reading, transcription, ledger

    var key: String { "consent.v1." + rawValue }
    var name: String {
        switch self {
        case .reading: "云端朗读（含网页）"
        case .transcription: "语音转写"
        case .ledger: "智能记账"
        }
    }

    var disclosure: String {
        switch self {
        case .reading:
            "DoEver 接收稿件或公开链接、声音选择和术语词典。网页正文由 DeepSeek 整理成讲稿。DoEver 按词典替换读音后，将文本交给阿里云百炼合成。稿件、链接、音频和进度保存在云端，可在历史任务中删除。"
        case .transcription:
            "DoEver 将你确认发送的本段录音交给阿里云百炼转写为文字。请避免口述敏感信息。"
        case .ledger:
            "DoEver 将你本次输入或转写的收支文字及日期交给 DeepSeek 识别金额和分类。账本历史留在本机。"
        }
    }

    static func required(for path: String) -> Self? {
        switch path {
        case "tts/tasks", "tts/web-tasks": .reading
        case "tts/transcribe": .transcription
        case "ledger/parse": .ledger
        default: nil
        }
    }
}

struct CloudButton<Label: View>: View {
    let purpose: CloudPurpose
    let action: () -> Void
    @ViewBuilder let label: () -> Label
    @State private var confirming = false

    var body: some View {
        Button {
            if UserDefaults.standard.bool(forKey: purpose.key) {
                action()
            } else {
                confirming = true
            }
        } label: { label() }
        .alert("允许\(purpose.name)使用以下数据？", isPresented: $confirming) {
            Button("暂不允许", role: .cancel) {}
            Button("允许并发送") {
                UserDefaults.standard.set(true, forKey: purpose.key)
                action()
            }
        } message: {
            Text(purpose.disclosure + "\n\n可随时在「我的」的「云端数据授权」中撤回。")
        }
    }
}

private struct ConsentSection: View {
    let purpose: CloudPurpose
    @AppStorage private var allowed: Bool

    init(_ purpose: CloudPurpose) {
        self.purpose = purpose
        _allowed = AppStorage(wrappedValue: false, purpose.key)
    }

    var body: some View {
        Section {
            Toggle(purpose.name, isOn: $allowed)
                .accessibilityIdentifier("consent." + purpose.rawValue)
        } footer: { Text(purpose.disclosure) }
    }
}

struct CloudConsentView: View {
    var body: some View {
        Form {
            ForEach(CloudPurpose.allCases, id: \.self) { ConsentSection($0) }
            Section {
                if let policy = SupportSite.page("privacy") { Link("隐私政策", destination: policy) }
            } footer: {
                Text("关闭后，再次发送前会重新征求同意。已提交的任务及历史记录不受影响。本机工具无需云端授权。")
            }
        }
        .navigationTitle("云端数据授权")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct Usage: Decodable {
    let maxUses, usedUses, maxMinutes, maxMinutesPerTask: Int
    let usedSeconds: Double
}

@MainActor
final class AccessStore: ObservableObject {
    static let shared = AccessStore()
    @Published private(set) var code = ""
    @Published private(set) var usage: Usage?
    @Published private(set) var checking = false
    @Published var message = ""
    private let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Bundle.main.bundleIdentifier ?? "DoEver",
        kSecAttrAccount as String: API.address
    ]

    private init() {
        var data: CFTypeRef?
        var lookup = query
        lookup[kSecReturnData as String] = true
        if SecItemCopyMatching(lookup as CFDictionary, &data) == errSecSuccess, let data = data as? Data {
            code = String(decoding: data, as: UTF8.self)
        }
    }

    func invalidate(_ previous: String) {
        guard !previous.isEmpty, code == previous else { return }
        disconnect()
        message = "个人访问码已失效，请重新连接。"
    }

    func disconnect() {
        let result = SecItemDelete(query as CFDictionary)
        message = result == errSecSuccess || result == errSecItemNotFound ? "" : "未能清除钥匙串中的访问码。"
        code = ""
        usage = nil
        for purpose in CloudPurpose.allCases { UserDefaults.standard.removeObject(forKey: purpose.key) }
    }

    func connect(_ value: String) async {
        var token = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !checking, !token.isEmpty else { return }
        guard token.count <= 512, token.unicodeScalars.allSatisfy({ (33...126).contains($0.value) }) else {
            message = "请检查访问码，不能包含空格或换行。"
            return
        }
        let previous = code
        checking = true
        message = ""
        defer { checking = false }
        do {
            if token.range(of: "^G-[A-Z0-9]{6}$", options: [.regularExpression, .caseInsensitive]) != nil {
                token = try await API.post("agent/guest/session", body: ["code": token.uppercased()], code: "")
            }
            let status: Usage = try await API.get("tts/quota", code: token)
            guard previous == code else { return }
            if token != code {
                let fields = [kSecValueData as String: Data(token.utf8),
                              kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly] as [String: Any]
                var result = SecItemUpdate(query as CFDictionary, fields as CFDictionary)
                if result == errSecItemNotFound {
                    result = SecItemAdd(query.merging(fields) { _, new in new } as CFDictionary, nil)
                }
                guard result == errSecSuccess else { throw ServiceError("无法存入钥匙串，请解锁设备后重试。") }
                code = token
            }
            usage = status
        } catch is CancellationError {
        } catch {
            message = error.localizedDescription
        }
    }
}

struct AccessView: View {
    @EnvironmentObject private var access: AccessStore
    @State private var input = ""

    var body: some View {
        Form {
            if access.code.isEmpty {
                Section {
                    SecureField("个人访问码或游客码", text: $input)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                    Button("验证并连接") {
                        Task {
                            await access.connect(input)
                            if !access.code.isEmpty { input = "" }
                        }
                    }.disabled(access.checking || input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                } footer: {
                    Text("访问码免费发放，验证后存入本机钥匙串。云端功能在首次发送内容前会单独征求同意。")
                }
            } else {
                Section("朗读额度") {
                    if let usage = access.usage {
                        LabeledContent("次数", value: "\(usage.usedUses) / \(usage.maxUses)")
                        LabeledContent("分钟", value: "\(Int(usage.usedSeconds / 60)) / \(usage.maxMinutes)")
                        LabeledContent("单次上限", value: "\(usage.maxMinutesPerTask) 分钟")
                    }
                    Button("刷新用量") { Task { await access.connect(access.code) } }.disabled(access.checking)
                }
                Button("退出访问码", role: .destructive) { access.disconnect() }
            }
            if access.checking { ProgressView("正在验证") }
            if !access.message.isEmpty { Text(access.message).foregroundStyle(.red) }
            Section {
                if let policy = SupportSite.page("privacy") { Link("隐私政策", destination: policy) }
                if let support = SupportSite.page("support") { Link("技术支持", destination: support) }
            }
        }
        .navigationTitle("个人访问码")
        .task { if !access.code.isEmpty { await access.connect(access.code) } }
    }
}
