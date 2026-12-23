import Foundation

private extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
    var folded: String { lowercased().split(whereSeparator: \.isWhitespace).joined(separator: " ") }
    func replacing(_ pattern: String, by value: String = "") -> String {
        replacingOccurrences(of: pattern, with: value, options: .regularExpression)
    }
    func has(_ pattern: String) -> Bool { range(of: pattern, options: .regularExpression) != nil }
}

struct StoredItem: PersonalRecord {
    static let filename = "inventory.json"
    static let separators = CharacterSet(charactersIn: "、,，;；\n\r")
    var id = UUID()
    var name = ""
    var room = ""
    var spot = ""
    var quantity = 1
    var note = ""
    var photo: UUID?

    var place: [String] { [room.folded, spot.folded] }
    var address: String { room + " → " + spot }
    var label: String { "\(name) × \(quantity)　\(address)" }

    static func validate(_ rows: [Self]) throws {
        guard rows.count <= 1_000 else { throw RecordError("最多 1000 条，请先整理清单") }
        var seen = Set<[String]>()
        for row in rows {
            guard (1...40).contains(row.name.utf16.count), row.name.rangeOfCharacter(from: separators) == nil else {
                throw RecordError("每个物品名须为 1 至 40 字")
            }
            guard (1...20).contains(row.room.utf16.count), (1...60).contains(row.spot.utf16.count) else {
                throw RecordError("请填写具体位置，房间名最多 20 字，位置最多 60 字")
            }
            guard (1...9999).contains(row.quantity) else { throw RecordError("数量应为 1 至 9999 的整数") }
            guard row.note.utf16.count <= 80 else { throw RecordError("别名或备注最多 80 字") }
            guard [row.name, row.room, row.spot, row.note].allSatisfy({
                $0 == $0.trimmed && !$0.contains(where: \.isNewline)
            }) else { throw RecordError("请检查物品名、位置和备注是否多行") }
            guard seen.insert(row.place + [row.name.folded]).inserted else {
                throw RecordError("同一位置已有「\(row.name)」，请修改数量或位置")
            }
        }
    }

    static func search(_ rows: [Self], query: String, room: String) -> [Self] {
        let terms = query.folded.split(separator: " ")
        return rows.filter { row in
            guard room.isEmpty || row.room.folded == room.folded else { return false }
            let words = [row.name, row.room, row.spot, row.note].joined(separator: " ").folded
            return terms.allSatisfy { words.contains($0) }
        }
    }

    static func spokenQuery(_ text: String) -> String {
        let query = text.replacing("^(?:请|帮我|帮忙|找一下|查一下|找找|查查|我的|找|查)+")
            .replacing("(?:放|收|摆|藏)?在?哪(?:里|儿)?(?:了|啊|呢|呀)?[。，？?！!]*$|[。，？?！!]+$").trimmed
        return query.isEmpty ? text : query
    }
}

struct InventoryDraft: Identifiable {
    var id = UUID()
    var item = StoredItem()
    var editing = false
    var moving: [StoredItem] = []
    var quantity = "1"
    var photoData: Data?

    var title: String { moving.isEmpty ? (editing ? "编辑物品" : "收纳物品") : "整处搬动" }

    func applying(to items: [StoredItem]) throws -> [StoredItem] {
        var base = item
        base.room = item.room.trimmed.isEmpty ? "未分房间" : item.room.trimmed
        base.spot = item.spot.trimmed
        guard !base.spot.isEmpty else { throw RecordError("请填写具体位置") }
        if let original = moving.first {
            guard base.place != original.place else { throw RecordError("请换一个房间或位置") }
            let next = items.map { source in
                var result = source
                if source.place == original.place {
                    result.room = base.room
                    result.spot = base.spot
                }
                return result
            }
            try StoredItem.validate(next)
            return next
        }

        guard item.name.utf16.count <= 800 else { throw RecordError("每次最多输入 800 字") }
        let names = item.name.components(separatedBy: StoredItem.separators).map(\.trimmed).filter { !$0.isEmpty }
        guard !names.isEmpty else { throw RecordError("请填写物品名称") }
        guard !editing || names.count == 1 else { throw RecordError("编辑时请只保留一个物品名") }
        guard quantity.has("^[0-9]{1,4}$"), let count = Int(quantity) else {
            throw RecordError("数量应为 1 至 9999 的整数")
        }
        base.quantity = count
        base.note = item.note.trimmed
        let next = names.map { name in
            var row = base
            row.name = name
            if !editing { row.id = UUID() }
            return row
        } + items.filter { $0.id != item.id }
        try StoredItem.validate(next)
        return next
    }
}

enum InventorySentence {
    private static let room = #"^(?:[一二三四五六七八九十\d]+楼)?(?:主卧室|次卧室|主卧|次卧|卧室|客卧|客房|儿童房|婴儿房|老人房|衣帽间|书房|餐厅|厨房|客厅|玄关|门厅|储物间|储藏室|杂物间|卫生间|洗手间|浴室|阳台|露台|洗衣房|车库|地下室|阁楼|办公室|宿舍|走廊|过道|院子)"#
    private static let furniture = "柜|橱|架|盒|箱|抽屉|桌|台|床|沙发|篮|筐|包|袋|格|层|墙|门口|冰箱|角落|后备厢|后备箱"
    private static let toPlace = "(?:存放|收纳|放置|保管|放|存|藏|塞|搁|装|摆|收|移)(?:好)?了?(?:在|到|进|入|于)了?|在"
    private static let toItems = "(?:存放|收纳|放置|保管|储存|放|存|藏|塞|搁|装|摆|收)(?:着|了(?!在|进|到)|有|的是)|有(?!线|机|的)"
    private static let multiple = RecordError("一次只能记录一个位置，请把不同位置拆开说")
    private static let example = RecordError("请说清物品和位置，例如“护照放在主卧床头柜”")

    // “在抽屉放了钥匙” and “钥匙放在抽屉” use opposite word orders.
    private static func split(_ text: String) throws -> (String, String) {
        let reverse = text.range(of: toPlace, options: .regularExpression)
        let forward = text.range(of: toItems, options: .regularExpression)
        if let marker = reverse ?? forward {
            let left = String(text[..<marker.lowerBound])
            let right = String(text[marker.upperBound...])
            if (reverse != nil && forward != nil) || right.has(toPlace) || right.has(toItems) || right.has("、[^、]*放") {
                throw multiple
            }
            return reverse == nil ? (right, left) : (left, right)
        }
        let parts = text.replacing("存放|放|：", by: ":").components(separatedBy: ":")
        if parts.count > 2 { throw multiple }
        guard parts.count == 2 else { throw example }
        if parts[0].has(furniture) || parts[0].has(room) { return (parts[1], parts[0]) }
        if parts[1].has(furniture) || parts[1].has(room) { return (parts[0], parts[1]) }
        throw example
    }

    static func parse(_ text: String) throws -> (name: String, room: String, spot: String) {
        guard text.utf16.count <= 800 else { throw RecordError("请分几次记录，每次不超过 800 字") }
        let line = text.trimmed.replacing(#"[，,、；;。！!\n]+|还有"#, by: "、")
            .replacing(#"(?<=[\u3400-\u9fff])\s+|\s+(?=[\u3400-\u9fff])"#)
            .replacing("^(?:嗯|啊|呃|请|帮我|麻烦|记一下|记住|记录一下|记下|刚才|现在|刚刚|、)+")
            .replacing("(?:了|哦|啊|啦|呢|吧|、)+$").replacing("^我?(?:刚才|刚刚?|已经)?在、?")
        if line.has("分别|各自|或者|还是|另外|不对|改成") { throw multiple }
        if line.has("哪里|哪儿|哪个|什么|没有|没放|不在|是不是|[?？]|吗$") { throw example }
        let (items, place) = try split(line)
        let names = items.replacing("^、+|、+$").replacing("^(?:我刚刚?|我已经|我)?(?:把|将)")
            .replacing("(?:被我|我|已经|一起|都|就|全都|也)+$")
            .replacing("(?<!颐)和(?!田玉|田枣|其正|面机|纸胶带|平精英)|以及|跟|与", by: "、")
            .components(separatedBy: "、")
            .map { $0.trimmed.replacing("^(?:一个|一张|一本|一把|一份|一套|一只)") }
            .filter { !$0.isEmpty }
        guard !names.isEmpty, names.allSatisfy({ $0.utf16.count <= 40 }) else {
            throw RecordError("请说清物品名，每件最多 40 个字")
        }
        let address = place.replacing("^、+|、+$").replacing("、?我$", by: "")
            .replacing("^(?:家里|我家)的?").replacing("(?:里面|里头|里边|里|内)$")
        let prefix = address.range(of: room, options: .regularExpression).map { String(address[$0]) } ?? ""
        let spot = String(address.dropFirst(prefix.count)).replacing("^、+|、+$")
            .replacing("^的?一个(?=抽屉|柜子|盒子|箱子)").replacing("^的")
        if spot.has("和|跟|与|及|或") || spot.has(room) { throw multiple }
        for part in spot.components(separatedBy: "、").dropFirst() {
            if part.has(room) || (part.has(furniture) && !part.has("^[第左右上下前后中里外最0-9一二三四五六七八九十]")) {
                throw multiple
            }
        }
        guard !spot.isEmpty, !spot.has("^(?:这里|那里|这边|那边|家里|一个)$"),
              prefix.utf16.count <= 20, spot.utf16.count <= 60 else {
            throw RecordError("请简短描述具体位置，例如床头柜左边的抽屉")
        }
        return (names.joined(separator: "、"), prefix, spot.replacingOccurrences(of: "、", with: ""))
    }
}
