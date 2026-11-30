"""独立本机审核界面。无公开发布操作。"""

import json
import os
import secrets

for name in list(os.environ):
    if name.lower().endswith("_proxy"):
        del os.environ[name]
os.environ.update(GRADIO_ANALYTICS_ENABLED="False", HF_HUB_OFFLINE="1")
import gradio as gr

from compose import compose
from evaluate import evaluate
from judge import judge
from knowledge import HOME, KB, digest, ingest, save, unsafe
from natural_eval import checked_samples
from natural_eval import optimize as optimize_natural
from retrieval import Index
from simulation import load_settings, simulate


def status():
    idx = Index()
    return dict(
        文档=len(idx.docs),
        候选块=len(idx.chunks),
        向量=len(idx.v),
        异常=idx.data["errors"],
        未索引=idx.data["excluded"],
        更新记录=(HOME / "updates.jsonl").read_text().splitlines()[-5:],
    )


def update(full):
    return {"更新": ingest(full), "回归": evaluate(False)}


def report():
    history = []
    for p in sorted(HOME.glob("run-*.json"))[-10:]:
        data = json.loads(p.read_text())
        history.append([p.stem, data["best"], data["holdout"]["metrics"]])
    return {"历史": history, "最近实验": data if history else {}}


def inspect(key):
    idx = Index()
    return dict(
        metadata=idx.docs[key],
        chunks=[c for c in idx.chunks if c["document_id"] == key],
    )


def options(key):
    entries = [c["chunk_id"] for c in Index().chunks if c["document_id"] == key]
    return gr.Dropdown(choices=entries, value=None, label="选择待审块")


def record(chunk_id, wording, decision):
    idx = Index()
    chunk = next((c for c in idx.chunks if c["chunk_id"] == chunk_id), None)
    if not chunk:
        raise gr.Error("请重新选择当前版本的知识块")
    if decision == "已确认措辞" and (not wording.strip() or unsafe.search(wording)):
        raise gr.Error("请填写脱敏后的公开措辞")
    file = HOME / "review-decisions.json"
    records = json.loads(file.read_text()) if file.exists() else {}
    records[chunk_id] = dict(
        hash=chunk["content_hash"],
        version=idx.docs[chunk["document_id"]]["hash"],
        decision=decision,
        wording=wording if decision == "已确认措辞" else "",
    )
    save(file, records)
    return "已保存在本机。公开接口不会自动读取审核记录。"


def defaults():
    idx = Index()
    if (HOME / "natural.json").exists():
        try:
            return load_settings(idx, checked_samples(idx))
        except ValueError:
            return {}
    return {}


def debug(q, context, w, b, depth, rrf, mode):
    idx = Index()
    if mode == "生成待审草稿":
        return compose(idx, q, context, w, b, graph_depth=depth, rrf_k=rrf)
    return idx.debug(q, context, w, b, mode == "选择原句", graph_depth=depth, rrf_k=rrf)


def run_natural():
    result = optimize_natural()
    return dict(
        参数=result["selected"],
        调优=[dict(params=t["params"], metrics=t["metrics"]) for t in result["tuning"]],
        验证=[t["metrics"] for t in result["validation"]],
        保留=result["holdout"]["metrics"],
    )


def review_candidates(chunk_id):
    if not chunk_id:
        return None, "", "保留私有"
    idx = Index()
    chunk = next((x for x in idx.chunks if x["chunk_id"] == chunk_id), None)
    if not chunk:
        raise gr.Error("候选已变更，请重新选择")
    doc = idx.docs[chunk["document_id"]]
    path = HOME / "review-decisions.json"
    prior = json.loads(path.read_text()).get(chunk_id, {}) if path.exists() else {}
    valid = (
        prior.get("version") == doc["hash"]
        and prior.get("hash") == chunk["content_hash"]
    )
    return (
        dict(
            章节=chunk["section_path"],
            候选原文=chunk["content"],
            来源=doc["source_file"],
            行号=chunk["source_location"],
            核实状态=doc["verification_status"],
            证据级别=doc["evidence_level"],
            已过期=bool(prior) and not valid,
        ),
        prior.get("wording", "") if valid else "",
        prior.get("decision", "保留私有") if valid else "保留私有",
    )


def failures():
    if not (HOME / "simulation.json").exists():
        raise gr.Error("请先运行口语问答")
    samples = {s["id"]: s for s in checked_samples(Index())}
    latest = json.loads((HOME / "simulation.json").read_text())
    report = []
    for row in latest["rows"]:
        if row["reason"] and row["id"] in samples:
            sample = samples[row["id"]]
            report.append(
                dict(
                    问题=sample["question"],
                    预期事实=sample["required_facts"],
                    实际回答=row["answer"],
                    原因=row["reason"],
                    来源=sample["source_evidence"],
                )
            )
    return dict(统计=latest["summary"], 按分类=latest["categories"], 待复核=report)


def samples_for_review():
    path = HOME / "dialogues.json"
    if not path.exists():
        return {}
    items = {}
    context = []
    group = None
    for i, x in enumerate(json.loads(path.read_text())):
        if group != x["group"]:
            group = x["group"]
            context = []
        row = dict(
            场景=x["group"], 问题=x["request"]["question"], 回答=x["response"]["answer"]
        )
        key = digest(json.dumps([i, row], ensure_ascii=False))
        items[key] = dict(**row, 前文=context.copy())
        context.append(dict(问题=row["问题"], 回答=row["回答"]))
    return items


def review_choices():
    return [
        (f"{i}. {row['问题']}", key)
        for i, (key, row) in enumerate(samples_for_review().items(), 1)
    ]


def review_report():
    items = samples_for_review()
    path = HOME / "owner-assessment.json"
    records = json.loads(path.read_text()) if path.exists() else {}
    values = [v for k, v in records.items() if k in items]
    return dict(
        当前样本数=len(items),
        已评=len(values),
        满意率=sum(v["满意"] for v in values) / len(values) if values else None,
        平均风格分=sum(v["风格"] for v in values) / len(values) if values else None,
    )


def review_item(key):
    row = samples_for_review().get(key)
    if row is None:
        raise gr.Error("样本已刷新，请重载页面")
    path = HOME / "owner-assessment.json"
    prior = json.loads(path.read_text()).get(key) if path.exists() else None
    if prior:
        return (
            row,
            "满意" if prior["满意"] else "不满意",
            str(prior["风格"]),
            prior["意见"],
        )
    return row, None, None, ""


def grade(key, satisfaction, style, note):
    if (
        key not in samples_for_review()
        or satisfaction not in ("满意", "不满意")
        or style not in ("1", "2", "3", "4", "5")
    ):
        raise gr.Error("请选择当前样本、满意度和风格分数")
    path = HOME / "owner-assessment.json"
    records = json.loads(path.read_text()) if path.exists() else {}
    records[key] = dict(满意=satisfaction == "满意", 风格=int(style), 意见=note)
    save(path, records)
    return review_report()


best = HOME / "best.json"
w, b = json.loads(best.read_text()) if best.exists() else [0.65, 0.08]
preset = defaults()
w, b = preset.get("weight", w), preset.get("boost", b)
with gr.Blocks(title="刘飞 · 分身审核") as app:
    gr.Markdown("# 分身审核台　/　仅限本机\n本地索引含非公开资料，审核不触发发布。")
    with gr.Tab("知识库"):
        view = gr.JSON(value=status())
        gr.Button("刷新状态").click(status, outputs=view)
        full = gr.Checkbox(label="强制重算全部向量")
        gr.Button("更新索引并回归").click(update, full, view)
        key = gr.Dropdown(sorted(Index().docs), label="检查文档和来源")
        key.change(inspect, key, gr.JSON())
        chunk = gr.Dropdown(label="选择待审块")
        key.change(options, key, chunk)
        wording = gr.Textbox(label="本人核定的脱敏措辞")
        decision = gr.Radio(
            ["保留私有", "已确认措辞", "撤回"], value="保留私有", label="审核决定"
        )
        chunk.change(
            review_candidates, chunk, [gr.JSON(label="审核依据"), wording, decision]
        )
        gr.Button("保存本地决定").click(
            record, [chunk, wording, decision], gr.Textbox(label="状态")
        )
    with gr.Tab("检索调试"):
        q = gr.Textbox(label="问题")
        context = gr.Textbox(label="上轮主题")
        weight = gr.Slider(0, 1, w, label="向量权重")
        boost = gr.Slider(0, 0.5, b, label="标题和关系加权")
        depth = gr.Slider(
            0,
            2,
            preset.get("graph_depth", 1),
            step=1,
            precision=0,
            label="关系扩展深度",
        )
        rrf = gr.Slider(
            0,
            100,
            preset.get("rrf_k", 0),
            step=1,
            precision=0,
            label="RRF 常数，0 使用线性加权",
        )
        mode = gr.Radio(
            ["仅检索", "选择原句", "生成待审草稿"], value="选择原句", label="回答方式"
        )
        gr.Button("检索").click(
            debug, [q, context, weight, boost, depth, rrf, mode], gr.JSON()
        )
    with gr.Tab("离线评测"):
        optimize = gr.Checkbox(label="比较五组参数并保留最佳配置")
        output = gr.JSON()
        gr.Button("执行标题题评测").click(evaluate, optimize, output)
        gr.Button("查看历史和失败样本").click(report, outputs=output)
        gr.Button("口语题参数对比").click(run_natural, outputs=output)
        gr.Button("执行口语问答").click(simulate, outputs=output)
        gr.Button("查看口语问答和问题分类").click(failures, outputs=output)
        group = gr.Radio(
            [
                ("校准正反例", "calibration"),
                ("本人确认问答", "answers"),
                ("生成草稿", "composed"),
                ("公开多轮问答", "dialogues"),
                ("来源差异", "exceptions"),
            ],
            value="calibration",
            label="裁判数据集",
        )
        gr.Button("使用独立本机模型复核").click(judge, group, output)
    with gr.Tab("人工抽样"):
        gr.Markdown("本人对公开连续对话的评价独立保存。修改后的回答需要重新评分。")
        choice = gr.Dropdown(choices=review_choices(), label="对话轮次")
        sample = gr.JSON(label="公开问答")
        sat = gr.Radio(["满意", "不满意"], label="满意度")
        style = gr.Radio(["1", "2", "3", "4", "5"], label="表达风格，5 分最接近本人")
        note = gr.Textbox(label="复核意见")
        choice.change(review_item, choice, [sample, sat, style, note])
        summary = gr.JSON(value=review_report(), label="本人评价汇总")
        gr.Button("保存本人评分").click(grade, [choice, sat, style, note], summary)
if __name__ == "__main__":
    token = secrets.token_urlsafe(24)
    (HOME / "admin-password").write_text(token)
    app.launch(
        server_name="127.0.0.1",
        server_port=7864,
        share=False,
        auth=("owner", token),
        blocked_paths=[str(KB), str(HOME)],
        show_api=False,
    )
