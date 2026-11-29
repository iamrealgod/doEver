"""离线文档定位基准。保留集仅在确定参数后运行。"""

import json
import random
import time

import numpy as np

from knowledge import HOME, digest, encode, rows, save
from retrieval import Index, rewrite

roles = [
    "HR",
    "技术面试官",
    "CTO",
    "创业者",
    "技术负责人",
    "开发者",
    "合作伙伴",
    "访客",
]


def samples(idx):
    rng = random.Random(41)
    bank = []
    for category, n in enumerate([24, 30, 90, 55, 32, 65, 30, 20], 1):
        pool = [
            c
            for c in idx.chunks
            if c["document_id"].startswith(f"0{category}") and len(c["content"]) >= 15
        ]
        rng.shuffle(pool)
        for i in range(n):
            c = pool[i % len(pool)]
            label = c["context_summary"].split(" · ")[0]
            section = c["section_path"][-1].strip(" ABC？")
            focus = section if section not in label else "具体经历"
            variants = [
                f"关于{label}，你能讲讲{focus}吗？",
                f"谈到{label}，我想多了解一下{focus}。",
                f"你会怎样向我介绍{label}里的{focus}？",
            ]
            bank.append(
                (
                    variants[i % 3],
                    c["document_id"],
                    c["chunk_id"],
                    c["content"],
                    str(category),
                )
            )
    for qa in rows("17-digital-twin/qa.jsonl"):
        if qa["status"] == "本人确认":
            bank.append((qa["question"], qa["source_id"], "", qa["answer"], "本人确认"))
    data = []
    seen = set()
    for i, (q, key, chunk, answer, cat) in enumerate(bank):
        if q in seen:
            continue
        seen.add(q)
        fold = int(digest(key), 16) % 5
        data.append(
            dict(
                id=digest(q)[:16],
                question=q,
                category=cat,
                user_role=roles[i % 8],
                expected_documents=[key],
                expected_chunks=[chunk] if chunk else [],
                source_evidence=[idx.docs[key]["source_file"]],
                reference_answer=answer,
                visibility="private",
                split="holdout" if fold == 0 else "validation" if fold == 1 else "tune",
            )
        )
    return data


def run(idx, samples, vectors, weight, boost):
    results = []
    for s, v in zip(samples, vectors):
        t = time.perf_counter()
        hits = idx.search(rewrite(s["question"]), v, weight, boost)
        keys = [h["document_id"] for h in hits]
        key = s["expected_documents"][0]
        rank = keys.index(key) + 1 if key in keys else 0
        results.append(
            dict(
                id=s["id"],
                rank=rank,
                top=keys,
                ms=1000 * (time.perf_counter() - t),
                category=s["category"],
                reason="未召回" if not rank else "排序靠后" if rank > 1 else "",
                chunk=hits[0]["chunk_id"] in s["expected_chunks"]
                if s["expected_chunks"]
                else None,
            )
        )
    ranks = np.array([x["rank"] for x in results])
    metrics = {
        f"hit{k}": float(np.mean((ranks > 0) & (ranks <= k))) for k in (1, 3, 5, 10)
    }
    metrics.update(
        mrr=float(np.mean([1 / r if r else 0 for r in ranks])),
        ndcg=float(np.mean([1 / np.log2(1 + r) if r else 0 for r in ranks])),
        p95=float(np.percentile([x["ms"] for x in results], 95)),
        n=len(results),
        chunk_hit1=float(
            np.mean([x["chunk"] for x in results if x["chunk"] is not None])
        ),
    )
    return dict(weight=weight, boost=boost, metrics=metrics, results=results)


def evaluate(optimize=True):
    idx = Index()
    data = samples(idx)
    save(HOME / "dataset.json", data)
    qs = [rewrite(s["question"]) for s in data]
    vec = np.concatenate(
        [encode(qs[i : i + 16], idx.data["model"]) for i in range(0, len(qs), 16)]
    )

    def trial(split, p):
        mask = np.array([s["split"] == split for s in data])
        return run(idx, [s for s, b in zip(data, mask) if b], vec[mask], *p)

    bestfile = HOME / "best.json"
    previous = json.loads(bestfile.read_text()) if bestfile.exists() else [0.65, 0.08]
    configs = [previous] + (
        [[0, 0], [1, 0], [0.45, 0.18], [0.75, 0.16]] if optimize else []
    )
    tests = [trial("tune", p) for p in configs]

    def score(r):
        return r["metrics"]["mrr"]

    choice = max(range(len(tests)), key=lambda i: score(tests[i]))
    validation = [trial("validation", p) for p in [previous, configs[choice]]]
    best = (
        configs[choice]
        if score(validation[1]) >= score(validation[0])
        and validation[1]["metrics"]["hit5"] >= validation[0]["metrics"]["hit5"]
        else previous
    )
    save(bestfile, best)
    holdout = trial("holdout", best)
    report = dict(
        when=time.time_ns(),
        model=idx.data["model"],
        size=idx.data["size"],
        index_hash=digest(json.dumps(idx.data, sort_keys=True, ensure_ascii=False)),
        dataset=digest(json.dumps(data)),
        tuning=tests,
        validation=validation,
        best=best,
        holdout=holdout,
    )
    save(HOME / "latest.json", report)
    save(HOME / f"run-{report['when']}.json", report)
    return dict(
        count=len(data),
        best=best,
        tune=[x["metrics"] for x in tests],
        validation=[x["metrics"] for x in validation],
        holdout=holdout["metrics"],
    )


if __name__ == "__main__":
    print(evaluate())
