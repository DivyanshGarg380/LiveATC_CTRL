import { useEffect, useRef } from "react";
import type { Wx } from "../../data/weather";

/** Visual weather over the airfield / radar views: rain streaks (slanted by the wind) and a mist layer that thickens as visibility drops. */
export default function WeatherFx({ wx }: { wx: Wx }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mist = wx.vis >= 9999 ? 0 : Math.min(0.55, Math.max(0, 0.55 * (1 - wx.vis / 5000)));
  const tint = wx.wx === "HZ" ? "168,146,104" : "130,150,142";

  useEffect(() => {
    const cv = ref.current;
    if (!cv || wx.rain <= 0) return;
    const ctx = cv.getContext("2d")!;
    let w = 0, h = 0, id = 0, last = performance.now();
    const fit = () => {
      const d = window.devicePixelRatio || 1;
      w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    fit();
    window.addEventListener("resize", fit);
    const slant = Math.min(0.5, wx.spd * 0.014); // wind blows the drops toward the east
    const spawnX = () => Math.random() * w * 1.2 - w * 0.1;
    const drops = Array.from({ length: Math.round(90 + wx.rain * 11) }, () => ({
      x: spawnX(), y: Math.random() * h, l: 8 + Math.random() * 10 + wx.rain * 0.25, v: 700 + Math.random() * 500,
    }));
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = `rgba(175,205,195,${wx.rain > 15 ? 0.28 : 0.2})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of drops) {
        d.y += d.v * dt; d.x += d.v * dt * slant;
        if (d.y > h) { d.y = -d.l; d.x = spawnX(); }
        ctx.moveTo(d.x - d.l * slant, d.y - d.l); ctx.lineTo(d.x, d.y);
      }
      ctx.stroke();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); window.removeEventListener("resize", fit); };
  }, [wx.rain, wx.spd]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 top-8 z-[4]">
      {mist > 0 && (
        <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse at center, rgba(${tint},${mist * 0.6}) 0%, rgba(${tint},${mist}) 100%)` }} />
      )}
      {wx.rain > 0 && <canvas ref={ref} className="absolute inset-0 h-full w-full" />}
    </div>
  );
}