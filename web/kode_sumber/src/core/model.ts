/**
 * Inti inferensi Proyek 7 (Wavelet PlantDoc), padanan pipeline.py / notebook:
 *   praproses -> E1/E2/E3 (DWT Haar ortonormal 1 level per kanal) -> normalisasi data latih -> CNN NumPy (eval).
 * Semua tensor berformat CHW Float32Array, sama dengan (3, H, W) di NumPy.
 */
import { unzipSync } from 'fflate';
import { resizeAreaRGB } from './resize';

export const EXPS = ['E1', 'E2', 'E3'] as const;
export type Exp = (typeof EXPS)[number];

export interface Meta {
  kelas: string[];
  ukuran_citra: number;
  normalisasi: Record<Exp, { mean: number[]; std: number[] }>;
  seeds: number[];
  seed_utama: number;
  lebar_kanal: number[];
  energi_relatif_dataset: Record<string, number[]>;
  energi_detail_persen_persentil: { p5: number; p50: number; p95: number };
  fraksi_hijau_persentil?: { ambang_exg: number; p1: number; p50: number };
  porsi_hh_detail_persentil?: { p50: number; p99: number };
  performa_uji: Record<Exp, { acc_seed0: number; f1_seed0: number; acc_mean: number; acc_sd: number; f1_mean: number; f1_sd: number }>;
  baseline_mayoritas: number;
  n_uji: number;
  n_latih: number;
  contoh: { file: string; kelas: string; sumber: string }[];
  sumber_data?: { sumber?: string; commit?: string; lisensi?: string };
}

// ------------------------------------------------------------------------------------------------
// Praproses dan DWT
// ------------------------------------------------------------------------------------------------
/** RGBA/RGB interleaved uint8 (w x h) -> (3, size, size) float32 di [0,1]; alfa diabaikan seperti PIL convert('RGB'). */
export function preprocess(pix: Uint8ClampedArray | Uint8Array, w: number, h: number, channels: 3 | 4, size: number): Float32Array {
  let rgb: Uint8Array | Uint8ClampedArray = pix;
  if (channels === 4) {
    rgb = new Uint8Array(w * h * 3);
    for (let i = 0, j = 0; i < w * h * 4; i += 4, j += 3) { rgb[j] = pix[i]; rgb[j + 1] = pix[i + 1]; rgb[j + 2] = pix[i + 2]; }
  }
  const r = resizeAreaRGB(rgb, w, h, size, size, 3);
  const x = new Float32Array(3 * size * size);
  const hw = size * size;
  for (let p = 0; p < hw; p++) for (let c = 0; c < 3; c++) x[c * hw + p] = Math.fround(r[p * 3 + c] / 255);
  return x;
}

export interface Subbands { LL: Float32Array; LH: Float32Array; HL: Float32Array; HH: Float32Array; h: number; w: number }

/** DWT Haar 2D ortonormal 1 level per kanal: (C,H,W) -> 4 x (C,H/2,W/2). */
export function haarDwt2(x: Float32Array, C: number, H: number, W: number): Subbands {
  const h = H / 2, w = W / 2, n = C * h * w;
  const LL = new Float32Array(n), LH = new Float32Array(n), HL = new Float32Array(n), HH = new Float32Array(n);
  for (let c = 0; c < C; c++) for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    const base = c * H * W, a = x[base + 2 * i * W + 2 * j], b = x[base + 2 * i * W + 2 * j + 1];
    const cc = x[base + (2 * i + 1) * W + 2 * j], d = x[base + (2 * i + 1) * W + 2 * j + 1];
    const o = c * h * w + i * w + j;
    LL[o] = Math.fround(Math.fround(Math.fround(Math.fround(a + b) + cc) + d) / 2);
    LH[o] = Math.fround(Math.fround(Math.fround(Math.fround(a + b) - cc) - d) / 2);
    HL[o] = Math.fround(Math.fround(Math.fround(Math.fround(a - b) + cc) - d) / 2);
    HH[o] = Math.fround(Math.fround(Math.fround(Math.fround(a - b) - cc) + d) / 2);
  }
  return { LL, LH, HL, HH, h, w };
}

export function haarIdwt2(s: Subbands, C: number): Float32Array {
  const { h, w } = s, H = h * 2, W = w * 2, out = new Float32Array(C * H * W);
  for (let c = 0; c < C; c++) for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    const o = c * h * w + i * w + j, LL = s.LL[o], LH = s.LH[o], HL = s.HL[o], HH = s.HH[o], base = c * H * W;
    out[base + 2 * i * W + 2 * j] = Math.fround(Math.fround(Math.fround(Math.fround(LL + LH) + HL) + HH) / 2);
    out[base + 2 * i * W + 2 * j + 1] = Math.fround(Math.fround(Math.fround(Math.fround(LL + LH) - HL) - HH) / 2);
    out[base + (2 * i + 1) * W + 2 * j] = Math.fround(Math.fround(Math.fround(Math.fround(LL - LH) + HL) - HH) / 2);
    out[base + (2 * i + 1) * W + 2 * j + 1] = Math.fround(Math.fround(Math.fround(Math.fround(LL - LH) - HL) + HH) / 2);
  }
  return out;
}

export function reconstruct(x: Float32Array, exp: Exp, S: number, sb?: Subbands): Float32Array {
  if (exp === 'E1') return x;
  const s = sb ?? haarDwt2(x, 3, S, S);
  const z = new Float32Array(s.LL.length);
  return exp === 'E2' ? haarIdwt2({ ...s, LH: z, HL: z, HH: z }, 3) : haarIdwt2({ ...s, LL: z }, 3);
}

export function subbandEnergy(sb: Subbands): number[] {
  const E = [sb.LL, sb.LH, sb.HL, sb.HH].map((a) => { let s = 0; for (const v of a) s += v * v; return s; });
  const t = E.reduce((p, q) => p + q, 0);
  return t > 0 ? E.map((e) => (e / t) * 100) : [100, 0, 0, 0];
}

export function greenFraction(x: Float32Array, S: number, thr = 0.05): number {
  const hw = S * S; let n = 0;
  for (let p = 0; p < hw; p++) {
    const r = x[p], g = x[hw + p], b = x[2 * hw + p];
    if ((2 * g - r - b) / (r + g + b + 1e-6) > thr) n++;
  }
  return n / hw;
}

// ------------------------------------------------------------------------------------------------
// Pembaca .npz (zip berisi .npy float32 little-endian)
// ------------------------------------------------------------------------------------------------
function parseNpy(buf: Uint8Array): { data: Float32Array; shape: number[] } {
  if (buf[0] !== 0x93 || String.fromCharCode(...buf.subarray(1, 6)) !== 'NUMPY') throw new Error('bukan file .npy');
  const major = buf[6];
  const hlen = major === 1 ? buf[8] | (buf[9] << 8) : buf[8] | (buf[9] << 8) | (buf[10] << 16) | (buf[11] << 24);
  const hstart = major === 1 ? 10 : 12;
  const header = new TextDecoder().decode(buf.subarray(hstart, hstart + hlen));
  if (!/'descr':\s*'<f4'/.test(header)) throw new Error('npy harus float32 little-endian: ' + header);
  if (/'fortran_order':\s*True/.test(header)) throw new Error('npy fortran_order tidak didukung');
  const shape = (header.match(/'shape':\s*\(([^)]*)\)/)?.[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  const off = hstart + hlen, n = shape.reduce((a, b) => a * b, 1);
  const data = new Float32Array(n);
  new Uint8Array(data.buffer).set(buf.subarray(off, off + n * 4));
  return { data, shape };
}

export function parseNpz(bytes: Uint8Array): Record<string, { data: Float32Array; shape: number[] }> {
  const files = unzipSync(bytes), out: Record<string, { data: Float32Array; shape: number[] }> = {};
  for (const [name, b] of Object.entries(files)) out[name.replace(/\.npy$/, '')] = parseNpy(b);
  return out;
}

// ------------------------------------------------------------------------------------------------
// CNN forward-only (mode evaluasi), urutan state sesuai CNN.state() di notebook
// ------------------------------------------------------------------------------------------------
interface Block { W: Float32Array; b: Float32Array; g: Float32Array; beta: Float32Array; rm: Float32Array; rv: Float32Array; cin: number; cout: number }

export class NumpyCNN {
  blocks: Block[]; Wd: Float32Array; bd: Float32Array; nClass: number; nPool: number; eps: number;
  constructor(npz: Record<string, { data: Float32Array; shape: number[] }>, nBlocks = 4, nPool = 3, eps = 1e-5) {
    this.nPool = nPool; this.eps = eps;
    const g = (i: number, j: number) => {
      const a = npz[`${i}_${j}`]; if (!a) throw new Error(`state ${i}_${j} tidak ada`); return a;
    };
    this.blocks = [];
    for (let k = 0; k < nBlocks; k++) {
      const W = g(3 * k, 0);
      this.blocks.push({ W: W.data, b: g(3 * k, 1).data, g: g(3 * k + 1, 0).data, beta: g(3 * k + 1, 1).data,
                         rm: g(3 * k + 2, 0).data, rv: g(3 * k + 2, 1).data, cin: W.shape[0] / 9, cout: W.shape[1] });
    }
    const Wd = g(3 * nBlocks, 0);
    this.Wd = Wd.data; this.bd = g(3 * nBlocks, 1).data; this.nClass = Wd.shape[1];
  }

  /** x: (3,S,S) sudah dinormalisasi -> probabilitas softmax. */
  predict(x: Float32Array, S: number): Float64Array {
    let cur = x, H = S, W = S;
    this.blocks.forEach((bl, k) => {
      const { cin, cout } = bl, hw = H * W, out = new Float32Array(cout * hw);
      // konvolusi 3x3 padding 1: out[f,y,x] = b[f] + sum_c,i,j in[c,y+i-1,x+j-1] * W[(c*9+i*3+j), f]
      for (let f = 0; f < cout; f++) out.fill(bl.b[f], f * hw, (f + 1) * hw);
      for (let c = 0; c < cin; c++) {
        const ic = c * hw;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
          const wrow = (c * 9 + i * 3 + j) * cout, dy = i - 1, dx = j - 1;
          const y0 = Math.max(0, -dy), y1 = Math.min(H, H - dy), x0 = Math.max(0, -dx), x1 = Math.min(W, W - dx);
          for (let f = 0; f < cout; f++) {
            const w = bl.W[wrow + f]; if (w === 0) continue;
            const of = f * hw;
            for (let y = y0; y < y1; y++) {
              const orow = of + y * W, irow = ic + (y + dy) * W + dx;
              for (let xx = x0; xx < x1; xx++) out[orow + xx] += w * cur[irow + xx];
            }
          }
        }
      }
      // BatchNorm (running stats) + ReLU
      for (let f = 0; f < cout; f++) {
        const inv = 1 / Math.sqrt(bl.rv[f] + this.eps), gam = bl.g[f], m = bl.rm[f], be = bl.beta[f], of = f * hw;
        for (let p = 0; p < hw; p++) { const v = gam * (out[of + p] - m) * inv + be; out[of + p] = v > 0 ? v : 0; }
      }
      cur = out;
      if (k < this.nPool) {
        const h2 = H / 2, w2 = W / 2, pooled = new Float32Array(cout * h2 * w2);
        for (let f = 0; f < cout; f++) for (let y = 0; y < h2; y++) for (let xx = 0; xx < w2; xx++) {
          const b = f * hw + 2 * y * W + 2 * xx;
          pooled[f * h2 * w2 + y * w2 + xx] = Math.max(cur[b], cur[b + 1], cur[b + W], cur[b + W + 1]);
        }
        cur = pooled; H = h2; W = w2;
      }
    });
    const C = this.blocks[this.blocks.length - 1].cout, hw = H * W, gap = new Float64Array(C);
    for (let c = 0; c < C; c++) { let s = 0; for (let p = 0; p < hw; p++) s += cur[c * hw + p]; gap[c] = s / hw; }
    const z = new Float64Array(this.nClass);
    for (let k = 0; k < this.nClass; k++) { let s = this.bd[k]; for (let c = 0; c < C; c++) s += gap[c] * this.Wd[c * this.nClass + k]; z[k] = s; }
    const mx = Math.max(...z); let t = 0;
    for (let k = 0; k < z.length; k++) { z[k] = Math.exp(z[k] - mx); t += z[k]; }
    for (let k = 0; k < z.length; k++) z[k] /= t;
    return z;
  }
}

// ------------------------------------------------------------------------------------------------
export interface Analysis {
  size: number;
  x: Float32Array;
  inputs: Record<Exp, Float32Array>;
  probs: Record<Exp, number[]>;
  subbands: Subbands;
  energy: number[];
  green: number;
  hh: number;
}

export class Classifier {
  models = new Map<string, NumpyCNN>();
  meta: Meta;
  constructor(meta: Meta) { this.meta = meta; }

  static async load(readBytes: (path: string) => Promise<Uint8Array>, readText: (path: string) => Promise<string>,
                    onProgress?: (done: number, total: number) => void): Promise<Classifier> {
    const meta = JSON.parse(await readText('meta.json')) as Meta;
    const clf = new Classifier(meta);
    const keys = EXPS.flatMap((e) => meta.seeds.map((s) => `${e}_seed${s}`));
    let done = 0;
    await Promise.all(keys.map(async (k) => {
      clf.models.set(k, new NumpyCNN(parseNpz(await readBytes(`bobot_${k}.npz`))));
      onProgress?.(++done, keys.length);
    }));
    return clf;
  }

  analyze(pix: Uint8ClampedArray | Uint8Array, w: number, h: number, channels: 3 | 4, ensemble: boolean): Analysis {
    const S = this.meta.ukuran_citra;
    const x = preprocess(pix, w, h, channels, S);
    const sb = haarDwt2(x, 3, S, S);
    const inputs = { E1: x, E2: reconstruct(x, 'E2', S, sb), E3: reconstruct(x, 'E3', S, sb) } as Record<Exp, Float32Array>;
    const seeds = ensemble ? this.meta.seeds : [this.meta.seed_utama];
    const probs = {} as Record<Exp, number[]>;
    const hw = S * S;
    for (const e of EXPS) {
      const { mean, std } = this.meta.normalisasi[e];
      const z = new Float32Array(3 * hw);
      for (let c = 0; c < 3; c++) {
        const mu = Math.fround(mean[c]), sd = Math.fround(std[c]);
        for (let p = 0; p < hw; p++) z[c * hw + p] = (inputs[e][c * hw + p] - mu) / sd;
      }
      const acc = new Array(this.meta.kelas.length).fill(0);
      for (const s of seeds) this.models.get(`${e}_seed${s}`)!.predict(z, S).forEach((v, k) => (acc[k] += v / seeds.length));
      probs[e] = acc;
    }
    const energy = subbandEnergy(sb);
    const det = energy[1] + energy[2] + energy[3];
    return { size: S, x, inputs, probs, subbands: sb, energy, green: greenFraction(x, S, this.meta.fraksi_hijau_persentil?.ambang_exg ?? 0.05),
             hh: det > 0 ? energy[3] / det : NaN };
  }
}
