"""Local Apple Silicon development bridge for the installed Breeze MLX project."""
import os
import sys
from email.parser import BytesParser
from email.policy import default
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from mlx_audio.tts.utils import load_model

sys.path.insert(0, str(Path(os.environ.get("BREEZE_MLX_HOME", "../../breezeTTS2")).resolve()))
from breezetts2_mac_fast import FastDepth

os.environ["HF_HUB_OFFLINE"] = "1"
model = load_model(os.getenv("BREEZE_MLX_MODEL", "mlx-community/Breeze-TTS-2-mlx-4bit"))
engine = FastDepth(model, "cached")
engine.install()


class SpeechHandler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != "/health":
            return self.send_error(404)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"status":"ok","sample_rate":24000}')

    def do_POST(self):
        if self.path != "/v1/audio/speech":
            return self.send_error(404)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8_000_000:
                return self.send_error(413)
            header = "Content-Type: " + self.headers["Content-Type"] + "\r\n\r\n"
            msg = BytesParser(policy=default).parsebytes(header.encode() + self.rfile.read(size))
            fields = {p.get_param("name", header="content-disposition"): p.get_payload(decode=True)
                      for p in msg.iter_parts()}
            with TemporaryDirectory() as temp:
                options = {}
                if "ref_audio" in fields:
                    path = Path(temp) / "voice.wav"
                    path.write_bytes(fields["ref_audio"])
                    options.update(ref_audio=path, ref_text=fields["ref_text"].decode())
                chunks = model.generate(fields["text"].decode(), instruct=fields["instruction"].decode(),
                                        cfg_scale=float(fields.get("cfg_scale", 1)),
                                        seed=int(fields.get("seed", 17)), max_tokens=900, **options)
                audio = np.concatenate([np.array(chunk.audio).reshape(-1) for chunk in chunks])
                pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
        except Exception:
            return self.send_error(500)
        self.send_response(200)
        self.send_header("X-Sample-Rate", str(model.sample_rate))
        self.send_header("X-Sample-Format", "s16le")
        self.send_header("Content-Length", str(len(pcm)))
        self.end_headers()
        self.wfile.write(pcm)


HTTPServer(("127.0.0.1", 8137), SpeechHandler).serve_forever()
