"""Offline speech recognition worker. Input and output are private temporary files."""
from pathlib import Path
import subprocess
import sys

import numpy as np
import sherpa_onnx

RATE = 16000
HOME = Path(__file__).resolve().parent


def decode(path):
    # Force the demuxer, excluding playlists and external inputs.
    with open(path, "rb") as source:
        header = source.read(12)
    if header.startswith(b"RIFF") and header[8:] == b"WAVE":
        fmt = "wav"
    elif header[4:8] == b"ftyp":
        fmt = "mov"
    elif header.startswith(b"ID3") or (len(header) >= 2 and header[0] == 255 and header[1] >= 224):
        fmt = "mp3"
    else:
        sys.exit(2)
    result = subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist", "file",
        "-threads", "1", "-f", fmt, "-i", path, "-map", "0:a:0", "-t", "301",
        "-ac", "1", "-ar", str(RATE), "-f", "s16le", "pipe:1"
    ], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=20)
    if result.returncode or not result.stdout:
        sys.exit(2)
    samples = np.frombuffer(result.stdout, dtype="<i2").astype(np.float32) / 32768
    if len(samples) > 300 * RATE:
        sys.exit(3)
    return samples


def segments(samples):
    # Cut near quiet pauses between 18 and 25 seconds.
    while len(samples) > 26 * RATE:
        start = 18 * RATE
        windows = samples[start:25 * RATE].reshape(-1, RATE // 10)
        cut = start + int(np.argmin(np.mean(windows ** 2, axis=1))) * (RATE // 10) + RATE // 20
        yield samples[:cut]
        samples = samples[cut:]
    yield samples


def main(path, output):
    samples = decode(path)
    recognizer = sherpa_onnx.OfflineRecognizer.from_sense_voice(
        model=str(HOME / "model.int8.onnx"), tokens=str(HOME / "tokens.txt"),
        num_threads=4, use_itn=True,
    )
    lines = []
    for chunk in segments(samples):
        if np.max(np.abs(chunk)) < 0.003:
            continue
        stream = recognizer.create_stream()
        stream.accept_waveform(RATE, chunk)
        recognizer.decode_stream(stream)
        text = stream.result.text.strip()
        if any(c.isalnum() for c in text):
            lines.append(text)
    if not lines:
        sys.exit(4)
    Path(output).write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main(*sys.argv[1:])
