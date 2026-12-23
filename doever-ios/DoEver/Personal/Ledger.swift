import Foundation

enum Money {
    static func cents(_ raw: String) throws -> Int64 {
        let value = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard value.range(of: #"^[0-9]{1,8}(\.[0-9]{1,2})?$"#, options: .regularExpression) != nil,
              let amount = Decimal(string: value, locale: Locale(identifier: "en_US_POSIX")), amount > 0 else {
            throw RecordError("请输入 0.01 到 99999999.99 元，最多两位小数")
        }
        return NSDecimalNumber(decimal: amount * 100).int64Value
    }

    static func format(_ cents: Int64) -> String {
        let value = cents.magnitude
        return (cents < 0 ? "-" : "") + "\(value / 100)." + String(format: "%02d", Int(value % 100))
    }

    struct Totals {
        var income: Int64 = 0
        var expense: Int64 = 0
        var balance: Int64 { income - expense }

        init(_ entries: [LedgerEntry]) {
            for row in entries {
                if row.kind == .expense { expense += row.cents } else { income += row.cents }
            }
        }
    }
}

struct LedgerEntry: PersonalRecord {
    enum Kind: String, Codable {
        case income, expense
        var title: String { self == .expense ? "支出" : "收入" }
    }

    static let filename = "ledger.json"
    static let categories = ["餐饮", "交通", "购物", "日用", "住房", "娱乐", "医疗", "学习", "工资", "其他"]
    static let calendar = Calendar(identifier: .gregorian)
    static let start = calendar.date(from: DateComponents(year: 1900, month: 1, day: 1))!
    private static let formatter: DateFormatter = {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.calendar = calendar
        format.dateFormat = "yyyy-MM-dd"
        return format
    }()

    var id = UUID()
    var title: String
    var kind: Kind
    var category: String
    var cents: Int64
    var date: String

    static func day(_ date: Date) -> String { formatter.string(from: date) }
    var dayValue: Date { Self.formatter.date(from: date) ?? .now }

    static func validate(_ rows: [Self]) throws {
        for row in rows {
            guard (1...16).contains(row.title.utf16.count), !row.title.contains(where: \.isNewline),
                  row.title == row.title.trimmingCharacters(in: .whitespaces) else {
                throw RecordError("请输入 1 至 16 个字的名称")
            }
            guard categories.contains(row.category), (1...9_999_999_999).contains(row.cents),
                  let parsed = formatter.date(from: row.date), day(parsed) == row.date,
                  parsed >= start else { throw RecordError("请检查收支分类、日期和金额") }
        }
    }

    func matches(_ query: String) -> Bool {
        let key = query.trimmingCharacters(in: .whitespacesAndNewlines)
        return key.isEmpty || [title, category, Money.format(cents), kind.title].contains {
            $0.localizedCaseInsensitiveContains(key)
        }
    }

    struct Request: Encodable {
        var text: String
        var today = LedgerEntry.day(.now)
    }

    struct Reply: Decodable {
        struct Action: Decodable {
            var op: String
            var amount: String
            var title: String?
            var kind: Kind?
            var category: String?
            var date: String?
        }
        var actions: [Action]

        // The first entry is always the most recently recorded, regardless of its date.
        func applying(to entries: [LedgerEntry]) throws -> [LedgerEntry] {
            guard (1...20).contains(actions.count) else { throw RecordError("一次请说清 1 至 20 笔收支") }
            var next = entries
            for action in actions {
                let cents = try Money.cents(action.amount)
                if action.op == "updateLast" {
                    guard !next.isEmpty else { throw RecordError("还没有可修改的上一笔") }
                    next[0].cents = cents
                } else if action.op == "add", let kind = action.kind, let category = action.category,
                          let title = action.title, let date = action.date, date <= day(.now) {
                    let row = LedgerEntry(title: title, kind: kind, category: category, cents: cents, date: date)
                    try validate([row])
                    next.insert(row, at: 0)
                } else {
                    throw RecordError("未能确认收支，请换个说法")
                }
            }
            return next
        }
    }
}
