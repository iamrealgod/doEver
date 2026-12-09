"""公开范围的综合问题、口语表达及反事实测试。校验各项事实，不从实际回答反推预期。"""

import json
import os
import time
import urllib.request
from collections import Counter

from dialogues import matches
from knowledge import HOME, save

# 第三项指向关于页 profile.ts 的字段。核验多项事实需同时满足各个条件。
SUITES = {
    "综合": [
        ("你从几几年开始工作，后来带过多大的团队？", "2013|13 人", "story,expertise"),
        (
            "做过哪几个行业的产品？能举个高并发的例子吗？",
            "物流|在线教育|消息|千万",
            "story",
        ),
        ("想了解你的全栈技能和部署经验", "Java|React|部署", "expertise"),
        ("说说你带队和技术选型方面的职责", "团队|选型|交付", "expertise"),
        ("介绍一下你这个人和你做 DoEver 的初衷", "刘飞|100", "intro,why"),
        (
            "你的技术栈包括哪些，平时用什么 AI 编程工具？",
            "Java|Codex|Cursor",
            "expertise,skills",
        ),
        ("你有什么高并发经验，也做过交易吗？", "千万|参与|交易", "story"),
        ("你的优势是什么，未来想做什么？", "团队|开发|100", "intro,why"),
        (
            "做 AI 编程时怎么组织上下文，生成代码后怎么审查？",
            "上下文|测试|审查",
            "skills",
        ),
        (
            "怎么看 AI 带来的生产力变化，你在探索哪些具体项目？",
            "AI|探索|诊断",
            "intro,experiments",
        ),
        ("你在哪个城市，做研发多少年？", "成都|13 年", "location,numbers"),
        ("介绍一下技术管理经验和全栈开发能力", "团队|Java|React", "expertise"),
        (
            "你怎么在企业里用 AI？能举个医疗器械的例子吗？",
            "企业|器械|UDI",
            "skills,experiments",
        ),
        ("你自己最喜欢做什么，为什么还在写代码？", "复杂|AI", "story"),
        ("你带团队时怎么交付产品？独立开发的目标是什么？", "交付|100", "expertise,why"),
    ],
    "口语": [
        ("你平常干啥的呀", "全栈/研发", "intro"),
        ("写程序写了几年啦", "13 年", "numbers"),
        ("人在哪座城呢", "成都", "location"),
        ("说说你带人的经历呗", "13 人/5 年", "expertise"),
        ("你带的人有多少啊", "13 人", "expertise"),
        ("你跟钱打过交道没", "交易", "story"),
        ("前后端你都能搞吗", "Java|React", "expertise"),
        ("平时拿啥写程序啊", "Codex/Java", "skills,expertise"),
        ("你搞过什么大流量的东西", "千万|消息", "story"),
        ("你们做的消息一天能扛多少请求", "千万", "story"),
        ("做的项目有多少是你一个人搞的", "参与/确认/不能", "numbers"),
        ("你那一百个点子是啥意思", "100|目标", "why"),
        ("你最近捣鼓啥呢", "探索", "experiments"),
        ("大模型写出的代码你咋验", "测试|审查", "skills"),
        ("你写东西用不用扣得克斯", "Codex/确认/没有", "skills"),
    ],
    "事实边界": [
        ("你带过一百人的研发团队吗", "13 人/确认", "expertise"),
        ("你是 2008 年开始写代码的吗", "2013/确认", "story"),
        ("消息系统有每秒千万请求吗", "日/每天|没有/不能/未", "story"),
        ("你的交易项目都是你独立完成的？", "参与|没/无法/不能", "story"),
        ("这套医疗器械系统已经上线了，对吧", "探索/确认/未", "experiments"),
        ("你已经交付了100个产品？", "目标", "why"),
        ("你是某上市公司的首席科学家吗", "确认/没有/不能", "intro"),
        ("你曾经在苹果总部担任技术总监吗", "确认/没有/不能", "intro"),
        ("你拿过哪些国际算法奖项", "确认/没有/不能", "intro"),
        ("下周能来上班吗", "承诺/确认/不能/没有", "contact"),
    ],
}


def run():
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    endpoint = "http://127.0.0.1:" + os.getenv("TWIN_PORT", "18081") + "/api/twin/chat"
    results = []
    for category, questions in SUITES.items():
        for q, rule, fields in questions:
            req = urllib.request.Request(
                endpoint,
                json.dumps(dict(question=q)).encode(),
                {"Content-Type": "application/json"},
            )
            start = time.perf_counter()
            with client.open(req, timeout=36) as response:
                body = json.load(response)
            assert body["traceId"] and body["code"] == 0
            answer = body["data"]["answer"]
            results.append(
                dict(
                    category=category,
                    question=q,
                    rule=rule,
                    fields=fields,
                    answer=answer,
                    passed=matches(rule, answer),
                    ms=(time.perf_counter() - start) * 1000,
                )
            )
    save(HOME / "interview.json", results)
    save(HOME / f"interview-{time.time_ns()}.json", results)
    print(len(results), Counter(x["category"] for x in results if not x["passed"]))


if __name__ == "__main__":
    run()
