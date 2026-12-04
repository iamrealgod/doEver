"""从已核验的公开导出建立独立索引。不得读取本机私有索引或关系图。"""

import base64
import fcntl
import json
import os
import re
import runpy
from hashlib import sha256

import numpy as np

from knowledge import HOME, KB, MODEL, encode


def verified_lines(root):
    # 库中的维护工具按文档和关联来源指纹复验权限，只读，不刷新原库。
    render = runpy.run_path(str(root / "tools/release.py"))["render"]
    expected, blocked = render(root)
    source = root / "99-maintenance/public.jsonl"
    if source.is_symlink() or not expected or expected.encode() != source.read_bytes():
        raise ValueError("公开清单为空、不可用或已过期。请先在知识库复核发布授权。")
    if blocked:
        print(f"公开授权校验已排除 {len(blocked)} 项")
    return expected.splitlines()


def export(root=KB, home=HOME, model=None):
    if model is None:
        model = os.getenv("TWIN_EMBEDDING", MODEL)
    home.mkdir(exist_ok=True, parents=True)
    with (home / "export-public.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        index = home / "public-index.json"
        checksum = home / "public-index.json.sha256"
        candidates = home / "public-candidates.tsv"
        try:
            lines = verified_lines(root)
            texts = []
            grants = {}
            for line in lines:
                item = json.loads(line)
                key = item["id"]
                if (
                    not re.fullmatch(r"lf-[0-9]{3,6}", key)
                    or key in grants
                    or item["visibility"] != "public"
                    or item.keys() - {"id", "title", "content", "visibility", "kind", "keywords"}
                    or not item["title"].strip()
                    or not item["content"].strip()
                ):
                    raise ValueError("公开条目格式或权限异常")
                grants[key] = sha256(line.encode()).hexdigest()
                texts.append(" ".join([item["title"], *item.get("keywords", []), item["content"]]))
            vectors = []
            if model:
                for i in range(0, len(texts), 16):
                    batch = texts[i : i + 16]
                    values = encode(batch, model)
                    if len(values) != len(batch) or not np.isfinite(values).all():
                        raise ValueError("公开向量无效")
                    vectors.extend(
                        base64.b64encode(row.astype("<f4").tobytes()).decode() for row in values
                    )
            data = json.dumps(
                dict(model=model, lines=lines, vectors=vectors), ensure_ascii=False
            ).encode()
            # 向量化期间也可能发生撤回。原子替换，校验文件最后生效。
            if verified_lines(root) != lines:
                raise ValueError("公开清单在导出中变更，请重新导出")
            for path, payload in (
                (index, data),
                (candidates, "".join(f"{k}\t{v}\n" for k, v in grants.items()).encode()),
                (checksum, sha256(data).hexdigest().encode()),
            ):
                tmp = path.with_name(path.name + ".tmp")
                tmp.write_bytes(payload)
                tmp.replace(path)
        except Exception:
            checksum.unlink(missing_ok=True)
            raise
    print(f"已导出 {len(lines)} 条公开资料，{len(vectors)} 个向量，模型 {model or '未启用'}")


if __name__ == "__main__":
    export()
