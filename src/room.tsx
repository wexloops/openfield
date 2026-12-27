/**
 * The room: one small canvas behind the whole app, lit by whatever media the
 * page is about. Panels are glass, so the work tints the chrome around it.
 *
 * The clip is sampled at 48x27 about ten times a second and blended into the
 * last frame, which gives the soft light and the crossfade between clips for
 * almost nothing. (A full-size video under a 64px blur did it before, and was
 * filtered again on every frame.) A still, or no media, settles and stops.
 */
import { useEffect, useRef } from 'react';

interface Light { src: string; video: boolean }

let stack: Light[] = [];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Lights the room with a clip or a still for as long as it is mounted. The newest one wins. */
export function RoomLight({ src, video }: { src: string; video?: boolean }) {
  useEffect(() => {
    const light: Light = { src, video: !!video };
    stack = [...stack, light];
    changed();
    return () => { stack = stack.filter((l) => l !== light); changed(); };
  }, [src, video]);
  return null;
}

const W = 48;
const H = 27;
const TICK_MS = 100;
const BLEND = 0.16;
/** Ticks until a blend is within one level of its target, so a still can stop. */
const SETTLE = 36;

export function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d', { alpha: false });
    if (!ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer: number | undefined;
    let media: HTMLVideoElement | HTMLImageElement | null = null;
    let current: Light | undefined;
    let left = SETTLE;

    // tungsten from the left, a cooler fill from the right
    const lamp = ctx.createLinearGradient(0, 0, W, H);
    lamp.addColorStop(0, '#6b4119');
    lamp.addColorStop(0.45, '#1d1610');
    lamp.addColorStop(1, '#23303f');

    const ready = () => media instanceof HTMLVideoElement ? media.readyState >= 2 : !!media && media.complete && media.naturalWidth > 0;
    const paint = (alpha: number) => {
      ctx.globalAlpha = alpha;
      if (media && ready()) {
        // cover, like the picture itself
        const w = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
        const h = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
        const k = Math.max(W / w, H / h);
        ctx.drawImage(media, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
      } else {
        ctx.fillStyle = lamp;
        ctx.fillRect(0, 0, W, H);
      }
    };
    const stop = () => { clearInterval(timer); timer = undefined; };
    const tick = () => {
      if (document.hidden) return;
      if (current && !ready()) return; // hold the last light until the new one has loaded
      paint(still ? 1 : BLEND);
      const moving = media instanceof HTMLVideoElement && !still;
      if (!moving && (still || --left <= 0)) stop();
    };
    const drop = () => {
      if (media instanceof HTMLVideoElement) { media.pause(); media.removeAttribute('src'); media.load(); }
      media = null;
    };
    const update = () => {
      const next = stack[stack.length - 1];
      if (next?.src === current?.src && timer !== undefined) return;
      drop();
      current = next;
      left = SETTLE;
      if (next?.video) {
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = next.src;
        if (!still) void v.play().catch(() => {});
        media = v;
      } else if (next) {
        const i = new Image();
        i.src = next.src;
        media = i;
      }
      if (media) media.onerror = () => { drop(); current = undefined; };
      if (timer === undefined) timer = window.setInterval(tick, TICK_MS);
    };
    const visibility = () => {
      if (!(media instanceof HTMLVideoElement) || still) return;
      if (document.hidden) media.pause(); else void media.play().catch(() => {});
    };

    paint(1);
    update();
    listeners.add(update);
    document.addEventListener('visibilitychange', visibility);
    return () => { listeners.delete(update); document.removeEventListener('visibilitychange', visibility); stop(); drop(); };
  }, []);
  return <div className="room" aria-hidden><canvas ref={canvas} width={W} height={H} /></div>;
}
