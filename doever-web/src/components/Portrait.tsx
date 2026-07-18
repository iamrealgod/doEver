import { useEffect, useRef } from "react";
// Horizontal cross sections: vertical position, profile, back of skull, half-width.
const sections = [
  [24, 254, 254, 0],
  [30, 204, 304, 45],
  [51, 157, 354, 95],
  [82, 125, 391, 121],
  [127, 104, 412, 142],
  [161, 99, 419, 147],
  [180, 94, 420, 145],
  [197, 103, 417, 142],
  [242, 65, 404, 133],
  [250, 69, 400, 131],
  [256, 92, 398, 128],
  [273, 92, 387, 119],
  [282, 82, 380, 115],
  [288, 93, 375, 114],
  [295, 87, 368, 111],
  [303, 100, 361, 108],
  [315, 103, 351, 104],
  [337, 97, 341, 99],
  [353, 109, 334, 94],
  [358, 131, 331, 91],
  [355, 170, 328, 89],
  [374, 198, 325, 83],
  [413, 198, 330, 80],
  [457, 180, 358, 91],
  [486, 148, 411, 120],
];
export default function Portrait() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const mobile = matchMedia("(max-width: 700px)").matches,
      reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const ratio = Math.min(devicePixelRatio, mobile ? 1.25 : 2);
    canvas.width = canvas.height = 500 * ratio;
    ctx.scale(ratio, ratio);
    const rows = mobile ? 64 : 108,
      cols = mobile ? 34 : 60;
    const pts = Array.from({ length: rows * cols }, (_, i) => {
      const r = Math.floor(i / cols),
        a = ((i % cols) * 2 * Math.PI) / cols,
        t = (r / (rows - 1)) * (sections.length - 1),
        k = Math.min(Math.floor(t), sections.length - 2);
      const [y, l, h, w] = sections[k].map(
        (v, j) => v + (sections[k + 1][j] - v) * (t - k),
      );
      const x = (l + h) / 2 - ((h - l) / 2) * Math.cos(a);
      return {
        x: x - 245,
        y,
        z: w * Math.sin(a),
        dx: Math.sin(i * 75) * 210,
        dy: Math.cos(i * 37) * 190,
      };
    });
    let frame = 0,
      start = 0,
      px = 0,
      py = 0,
      visible = false;
    function draw(now: number) {
      if (!start) start = now;
      const t = reduced.matches ? 0 : (now - start) / 1000,
        scatter = reduced.matches ? 0 : Math.max(0, 1 - t / 1.35) ** 3;
      const a = 0.27 + 0.12 * Math.sin(t * 0.49) + px * 0.16,
        c = Math.cos(a),
        s = Math.sin(a);
      ctx.clearRect(0, 0, 500, 500);
      ctx.save();
      ctx.translate(250, 250 + 3 * Math.sin(t));
      ctx.rotate(0.025 * Math.sin(t * 0.7) + py * 0.04);
      ctx.translate(-250, -250);
      ctx.fillStyle = "#101010";
      ctx.strokeStyle = "rgba(16,16,16,.34)";
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i],
          x = 245 + p.x * c + p.z * s + p.dx * scatter,
          y = p.y + (p.z * c - p.x * s) * 0.1 + p.dy * scatter;
        if (scatter < 0.04 && i % cols !== 0) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        const size = p.z > 0 ? 1.65 : 1;
        ctx.fillRect(x, y, size, size);
      }
      ctx.stroke();
      ctx.fillStyle = "#ff5c00";
      for (let i = 0; i < 15; i++) {
        const p =
          pts[
            Math.floor(rows * (0.12 + i * 0.045)) * cols +
              Math.floor(((t * 0.08 + i * 0.382) % 1) * cols)
          ];
        ctx.beginPath();
        ctx.arc(
          245 + p.x * c + p.z * s + p.dx * scatter,
          p.y + (p.z * c - p.x * s) * 0.1 + p.dy * scatter,
          2 + (i % 4),
          0,
          7,
        );
        ctx.fill();
      }
      ctx.restore();
      if (!reduced.matches && visible) frame = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(frame);
      if (visible) frame = requestAnimationFrame(draw);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      restart();
    });
    observer.observe(canvas);
    reduced.addEventListener("change", restart);
    canvas.onpointermove = (e) => {
      px = e.offsetX / canvas.clientWidth - 0.5;
      py = e.offsetY / canvas.clientHeight - 0.5;
    };
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", restart);
      canvas.onpointermove = null;
    };
  }, []);
  return <canvas aria-hidden ref={ref} />;
}
