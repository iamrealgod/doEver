"""固定原有问题和文档标签，仅比较调优及验证集，实验索引随运行结束清理。"""

import json
import tempfile
from pathlib import Path

import numpy as np

import knowledge
import retrieval
from evaluate import run
from knowledge import HOME, encode, save
from retrieval import Index, rewrite


def compare():
    dataset = json.loads((HOME / "dataset.json").read_text())
    best = json.loads((HOME / "best.json").read_text())
    result = {}
    for split in ["tune", "validation"]:
        sample = [s for s in dataset if s["split"] == split]
        queries = [rewrite(s["question"]) for s in sample]
        vectors = np.concatenate(
            [encode(queries[i : i + 16]) for i in range(0, len(queries), 16)]
        )
        for size in (250, 500, 800):
            with tempfile.TemporaryDirectory(dir=HOME) as folder:
                knowledge.HOME = retrieval.HOME = Path(folder)
                knowledge.SIZE = size
                cache = HOME / "index.npz"
                (Path(folder) / "index.npz").symlink_to(cache)
                stats = knowledge.ingest()
                index = Index()
                metrics = run(index, sample, vectors, *best)["metrics"]
                # 块 ID 随分块变化，不可用于跨配置比较
                metrics.pop("chunk_hit1")
                result[f"{split}-{size}"] = dict(stats=stats, metrics=metrics)
                save(HOME / "sizes.json", result)


if __name__ == "__main__":
    compare()
