import Foundation

struct EmptyResponse: Decodable {}
struct ServiceError: LocalizedError {
    let message: String
    let code: Int
    let traceId: String

    init(_ message: String, code: Int = -1, traceId: String = "") {
        self.message = message
        self.code = code
        self.traceId = traceId
    }

    var errorDescription: String? { message }
}

private struct Response<T: Decodable>: Decodable {
    let code: Int
    let message: String
    let traceId: String
    let data: T?
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

enum API {
    private static let session = URLSession(configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil)
    static let address = Bundle.main.object(forInfoDictionaryKey: "DoEverAPI") as? String ?? ""

    static func endpoint(_ path: String, base: String = address) throws -> URL {
        let root = base.hasSuffix("/") ? String(base.dropLast()) : base
        let route = path.hasPrefix("/") ? String(path.dropFirst()) : path
        guard let url = URL(string: root + "/" + route), url.host != nil, url.user == nil,
              url.password == nil, url.scheme == "https" || (url.scheme == "http" && url.host == "127.0.0.1")
        else { throw ServiceError("尚未配置服务地址，仍可使用本机工具。") }
        return url
    }

    static func audioURL(_ path: String) throws -> URL {
        guard path.hasPrefix("/tts/audio/") || path.hasPrefix("tts/audio/") else {
            throw ServiceError("音频地址无效，请刷新任务。")
        }
        return try endpoint(path)
    }

    static func downloadAudio(_ path: String) async throws -> URL {
        do {
            let (file, response) = try await session.download(from: audioURL(path))
            guard (response as? HTTPURLResponse)?.statusCode == 200 else {
                throw ServiceError("音频链接失效，请刷新后重试。")
            }
            return file
        } catch let error as URLError {
            if error.code == .cancelled { throw CancellationError() }
            throw ServiceError("音频下载失败，请检查网络。")
        }
    }

    static func get<T: Decodable>(_ path: String, code: String) async throws -> T {
        try await perform("GET", path, code: code)
    }

    static func post<T: Decodable>(_ path: String, body: some Encodable, code: String) async throws -> T {
        try await perform("POST", path, body: JSONEncoder().encode(body), code: code)
    }

    static func delete(_ path: String, code: String) async throws {
        let _: EmptyResponse = try await perform("DELETE", path, code: code)
    }

    static func decode<T: Decodable>(_ bytes: Data, status: Int) throws -> T {
        guard let response = try? JSONDecoder().decode(Response<T>.self, from: bytes) else {
            throw ServiceError("服务返回异常（HTTP \(status)），请稍后重试。")
        }
        guard (200..<300).contains(status), response.code == 0 else {
            throw ServiceError(response.message, code: response.code, traceId: response.traceId)
        }
        if let data = response.data { return data }
        if let empty = EmptyResponse() as? T { return empty }
        throw ServiceError("服务没有返回数据，请重试。", traceId: response.traceId)
    }

    private static func perform<T: Decodable>(_ method: String, _ path: String, body: Data? = nil,
                                               code: String) async throws -> T {
        guard !code.isEmpty || path == "agent/guest/session" else { throw ServiceError("请先连接个人访问码。") }
        if method == "POST", let purpose = CloudPurpose.required(for: path),
           !UserDefaults.standard.bool(forKey: purpose.key) {
            throw ServiceError("尚未授权\(purpose.name)，请重新确认后再发送。")
        }
        var request = URLRequest(url: try endpoint(path), timeoutInterval: 150)
        request.httpMethod = method
        request.httpBody = body
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if !code.isEmpty { request.setValue(code, forHTTPHeaderField: "X-TTS-Code") }
        let verify = path != "tts/quota" && !code.isEmpty
        do {
            let (data, response) = try await session.data(for: request)
            try Task.checkCancellation()
            if verify, await AccessStore.shared.code != code { throw ServiceError("访问码已变更，请重试。") }
            return try decode(data, status: (response as? HTTPURLResponse)?.statusCode ?? 0)
        } catch let error as ServiceError {
            if error.code == 12001 { await AccessStore.shared.invalidate(code) }
            throw error
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            throw ServiceError("无法连接到服务，请检查网络和服务地址后重试。")
        }
    }
}
