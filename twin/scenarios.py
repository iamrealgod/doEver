"""从本机需求文档提取典型问句。只生成待复核记录，不给没有标注的问题打分。"""

import json
import sys
from pathlib import Path

from knowledge import HOME, save
from retrieval import Index


def simulate(source):
    idx = Index()
    w, b = json.loads((HOME / "best.json").read_text())
    raw = Path(source).read_text()
    block = raw.split("# 十二、", 1)[1].split("# 十三、", 1)[0]
    turns = raw.split("# 十三、", 1)[1].split("系统需要", 1)[0]
    qs = [(s[2:], "single") for s in block.splitlines() if s.startswith("- ")]
    qs.extend((s[3:], "multi") for s in turns.splitlines() if s.startswith("用户："))
    results = []
    history = ""
    for question, kind in qs:
        result = idx.debug(question, history, w, b)
        if kind == "multi" and result.get("待审草稿"):
            history = result["候选"][0]["context_summary"]
        results.append(
            dict(
                question=question,
                kind=kind,
                topic=history,
                answer=result.get("待审草稿"),
                refusal=result.get("拒绝"),
                sources=result.get("证据", []),
            )
        )
        save(HOME / "scenarios.json", results)
    print(len(results), sum(bool(x["answer"]) for x in results))


if __name__ == "__main__":
    simulate(sys.argv[1])
