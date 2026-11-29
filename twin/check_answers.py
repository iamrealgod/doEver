"""只统计可机械验证的属性，语义准确性留给本人。"""

import json

from knowledge import HOME, rows, save
from retrieval import Index


def check():
    idx = Index()
    w, b = json.loads((HOME / "best.json").read_text())
    results = []
    by_id = {x["chunk_id"]: x for x in idx.chunks}
    for qa in rows("17-digital-twin/qa.jsonl"):
        if qa["status"] != "本人确认":
            continue
        run = idx.debug(qa["question"], weight=w, boost=b)
        text = run.get("待审草稿", "")
        key = qa["source_id"]
        ids = run.get("采用证据", run.get("证据", []))
        evidence = [by_id[c] for c in ids]
        grounded = (
            bool(evidence)
            and all(c["document_id"] == key for c in evidence)
            and "\n".join(c["content"] for c in evidence) == text
        )
        results.append(
            dict(
                reference=qa,
                actual=text,
                source_match=grounded,
                citations=ids,
                refusal=run.get("拒绝"),
                elapsed=run.get("总秒"),
            )
        )
    save(HOME / "answers.json", results)
    print(len(results), sum(r["source_match"] for r in results))


if __name__ == "__main__":
    check()
