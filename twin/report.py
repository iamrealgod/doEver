"""导出不含私有问题、答案、文件名及知识标识的统计摘要。"""

import json

import numpy as np

from knowledge import HOME, ROOT, digest, save
from natural_eval import sample_version
from retrieval import Index


def load(name):
    return json.loads((HOME / (name + ".json")).read_text())


def http_summary(samples):
    return dict(
        n=len(samples),
        passed=sum(x["passed"] for x in samples),
        latency_ms=np.percentile([x["ms"] for x in samples], [50, 95]).tolist(),
    )


def fresh(name):
    path = HOME / (name + ".json")
    return (
        path.exists()
        and path.stat().st_mtime_ns >= (HOME / "latest.json").stat().st_mtime_ns
    )


def expanded(version):
    results = {}
    natural = (
        load("natural-results") if (HOME / "natural-results.json").exists() else {}
    )
    if version and natural.get("version") == version:
        results["natural_retrieval"] = dict(
            id=natural["run_id"],
            trials=[
                dict(
                    params=t["params"],
                    mrr=t["metrics"]["mrr"],
                    chunk=t["metrics"]["chunk"],
                )
                for t in natural["tuning"]
            ],
            best=natural["selected"],
            validation=[x["metrics"]["mrr"] for x in natural["validation"]],
            holdout=natural["holdout"]["metrics"],
        )
    sim = load("simulation") if (HOME / "simulation.json").exists() else {}
    if version and sim.get("version") == version:
        results["natural_answers"] = {
            k: sim[k] for k in ("when", "params", "summary", "splits", "categories")
        }
    results["answer_history"] = []
    for path in sorted(HOME.glob("simulation-[0-9]*.json"))[-10:]:
        old = json.loads(path.read_text())
        if version and old.get("version") == version:
            results["answer_history"].append(
                dict(when=old["when"], summary=old["summary"])
            )
    for name in ("public", "dialogues", "interview"):
        if fresh(name):
            results[name] = http_summary(load(name))
    if fresh("dialogues") and fresh("judge-dialogues"):
        scores = load("judge-dialogues")
        rows = load("dialogues")
        if [(x["question"], x["answer"]) for x in scores["results"]] == [
            (r["request"]["question"], r["response"]["answer"]) for r in rows
        ]:
            results["dialogue_judge"] = dict(model=scores["model"], **scores["summary"])
    if fresh("answers"):
        private = load("answers")
        results["private_source"] = dict(
            n=len(private), matched=sum(x["source_match"] for x in private)
        )
    if fresh("sizes"):
        results["chunking"] = {k: v["metrics"]["mrr"] for k, v in load("sizes").items()}
    return results


def report():
    latest = load("latest")
    index = Index()
    review = index.data
    if latest.get("index_hash") != digest(
        json.dumps(review, sort_keys=True, ensure_ascii=False)
    ):
        raise ValueError("索引已更新，请重新运行 evaluate.py")
    version = (
        sample_version(index, load("natural"))
        if (HOME / "natural.json").exists()
        else None
    )
    save(
        ROOT.parent / "docs" / "twin-results.json",
        dict(
            **expanded(version),
            experiment=latest["when"],
            dataset_hash=latest["dataset"],
            documents=len(review["documents"]),
            excluded=len(review["excluded"]),
            duplicates=len(review["duplicates"]),
            errors=len(review["errors"]),
            chunks=len(review["chunks"]),
            model=latest["model"],
            size=latest["size"],
            tuning=[
                {k: v for k, v in t.items() if k != "results"} for t in latest["tuning"]
            ],
            best=latest["best"],
            validation=latest["validation"][-1]["metrics"],
            holdout=latest["holdout"]["metrics"],
        ),
    )


if __name__ == "__main__":
    report()
