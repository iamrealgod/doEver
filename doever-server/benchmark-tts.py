"""Opt-in end-to-end CPU benchmark against a running local DoEver instance."""
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.request

base = "http://127.0.0.1:" + os.getenv("PORT", "18080") + "/api"
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
code = os.environ["TTS_ACCESS_CODE"]


def call(path, data=None):
    request = urllib.request.Request(
        base + path,
        data=None if data is None else json.dumps(data).encode(),
        headers={"X-TTS-Code": code, "Content-Type": "application/json"},
    )
    with opener.open(request, timeout=10) as response:
        body = json.load(response)
    if body["code"]:
        raise RuntimeError(body["message"])
    return body["data"]


def peak_memory():
    values = []
    for path in Path("/proc").glob("[0-9]*/status"):
        try:
            lines = path.read_text().splitlines()
        except OSError:
            continue
        if lines and lines[0].split()[-1] == "breeze-server":
            values.extend(int(line.split()[1]) for line in lines if line.startswith("VmHWM:"))
    return f"{max(values) / 1024:.0f} MiB" if values else "未获取"


sample = "为什么 Redis 的读取速度很快？首先，数据通常保存在内存中。其次，高效的数据结构也有助于降低查询成本。请举一个例子，说明如何选择合适的数据结构。"
for size in (100, 500, 2000):
    start = time.monotonic()
    task = call("/tts/tasks", {
        "text": (sample * 40)[:size - 1] + "。",
        "voiceId": "male_calm",
        "semanticEnabled": False,
    })
    while task["status"] not in ("COMPLETED", "FAILED"):
        time.sleep(2)
        task = call("/tts/tasks/" + task["id"])
    if task["error"]:
        raise RuntimeError(task["error"])
    elapsed = time.monotonic() - start
    with opener.open(base + task["audioUrl"], timeout=30) as response:
        audio = response.read()
    # Count decoded samples instead of trusting a variable bitrate duration estimate.
    pcm = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", "pipe:0", "-ar", "24000", "-ac", "1", "-f", "s16le", "-"],
        input=audio,
    )
    print(f"{size} 字，耗时 {elapsed:.1f} 秒，音频 {len(pcm)/48000:.1f} 秒，"
          f"Breeze 进程累计峰值 {peak_memory()}", flush=True)
