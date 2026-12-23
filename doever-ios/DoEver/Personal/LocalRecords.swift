import Foundation

struct RecordError: LocalizedError {
    var errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

protocol PersonalRecord: Codable, Identifiable where ID == UUID {
    static var filename: String { get }
    static func validate(_ rows: [Self]) throws
}

struct LocalRecords<Row: PersonalRecord> {
    let directory: URL
    private var file: URL { directory.appending(path: Row.filename) }
    private var snapshot: Data?
    private(set) var rows: [Row] = []
    private(set) var previous: [Row]?
    private(set) var message: String?
    private(set) var blocked = true

    init(directory: URL = URL.applicationSupportDirectory.appending(path: "Personal")) {
        self.directory = directory
    }

    private func read() throws -> Data? {
        do { return try Data(contentsOf: file) }
        catch CocoaError.fileReadNoSuchFile { return nil }
    }

    mutating func load() {
        do {
            let data = try read()
            let next = try data.map { try JSONDecoder().decode([Row].self, from: $0) } ?? []
            guard Set(next.map(\.id)).count == next.count else { throw RecordError("编号重复") }
            try Row.validate(next)
            rows = next
            snapshot = data
            previous = nil
            message = nil
            blocked = false
        } catch {
            // A failed read must never be interpreted as a blank book.
            blocked = true
        }
    }

    func write(_ data: Data, to url: URL) throws {
        var folder = directory
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var attributes = URLResourceValues()
        attributes.isExcludedFromBackup = true
        try folder.setResourceValues(attributes)
        try data.write(to: url, options: [.atomic, .completeFileProtection])
    }

    mutating func save(_ next: [Row], message: String) throws {
        try Row.validate(next)
        do {
            guard !blocked, try read() == snapshot else {
                blocked = true
                throw RecordError("本机数据已改变，请取消编辑并重新载入")
            }
            let data = try JSONEncoder().encode(next)
            try write(data, to: file)
            previous = rows
            rows = next
            snapshot = data
            self.message = message
        } catch let error as RecordError {
            throw error
        } catch {
            throw RecordError("未能保存，请检查本机存储空间后重试")
        }
    }

    mutating func undo() throws {
        guard let previous else { return }
        try save(previous, message: "已撤销")
        self.previous = nil
    }

    mutating func releaseUndo() throws {
        guard !blocked, try read() == snapshot else { throw RecordError("本机数据已改变") }
        previous = nil
        message = nil
    }
}
