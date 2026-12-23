// Utilitas visualisasi: mengubah tensor CHW menjadi ImageData untuk <canvas>, sama dengan gambar notebook.
import { MAGMA, RDBU_R } from './core/colormaps';

export function percentile(a: ArrayLike<number>, q: number): number {
  const s = Float64Array.from(a).sort();
  if (!s.length) return 0;
  const pos = (s.length - 1) * (q / 100), lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** (3,h,w) -> RGB, nilai = clip(scale * v + offset, 0, 1). */
export function rgbImage(x: Float32Array, h: number, w: number, scale = 1, offset = 0): ImageData {
  const img = new ImageData(w, h), hw = h * w;
  for (let p = 0; p < hw; p++) for (let c = 0; c < 3; c++) {
    const v = scale * x[c * hw + p] + offset;
    img.data[p * 4 + c] = Math.round(255 * (v < 0 ? 0 : v > 1 ? 1 : v));
  }
  for (let p = 0; p < hw; p++) img.data[p * 4 + 3] = 255;
  return img;
}

/** Rerata 3 kanal dari (3,h,w). */
export function channelMean(x: Float32Array, h: number, w: number, abs = false): Float32Array {
  const hw = h * w, out = new Float32Array(hw);
  for (let p = 0; p < hw; p++) {
    let s = 0;
    for (let c = 0; c < 3; c++) s += abs ? Math.abs(x[c * hw + p]) : x[c * hw + p];
    out[p] = s / 3;
  }
  return out;
}

function lutImage(m: Float32Array, h: number, w: number, lut: Uint8Array, lo: number, hi: number): ImageData {
  const img = new ImageData(w, h);
  for (let p = 0; p < h * w; p++) {
    const t = hi > lo ? (m[p] - lo) / (hi - lo) : 0;
    const k = Math.min(255, Math.max(0, Math.round(t * 255))) * 3;
    img.data[p * 4] = lut[k]; img.data[p * 4 + 1] = lut[k + 1]; img.data[p * 4 + 2] = lut[k + 2]; img.data[p * 4 + 3] = 255;
  }
  return img;
}

export const divergingImage = (m: Float32Array, h: number, w: number, vmax: number) => lutImage(m, h, w, RDBU_R, -vmax, vmax);
export const magmaImage = (m: Float32Array, h: number, w: number) => lutImage(m, h, w, MAGMA, 0, percentile(m, 99.5) + 1e-8);
