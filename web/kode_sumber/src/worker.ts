/// <reference lib="webworker" />
// Worker inferensi: memuat 9 model dari model_web/ lalu menganalisis citra tanpa membekukan tampilan.
import { Classifier, type Analysis } from './core/model';

let clf: Classifier | null = null;

export type ToWorker =
  | { type: 'load'; base: string }
  | { type: 'analyze'; id: number; pix: Uint8ClampedArray; w: number; h: number; ensemble: boolean };

export type FromWorker =
  | { type: 'progress'; done: number; total: number }
  | { type: 'ready'; meta: Classifier['meta'] }
  | { type: 'error'; message: string; id?: number }
  | { type: 'result'; id: number; result: Analysis; ms: number };

const post = (m: FromWorker, transfer: Transferable[] = []) => (self as DedicatedWorkerGlobalScope).postMessage(m, transfer);

async function get(url: string) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`Gagal memuat ${url.split('/').slice(-2).join('/')} (HTTP ${r.status})`);
  return r;
}

self.onmessage = async (ev: MessageEvent<ToWorker>) => {
  const m = ev.data;
  try {
    if (m.type === 'load') {
      clf = await Classifier.load(
        async (p) => new Uint8Array(await (await get(m.base + p)).arrayBuffer()),
        async (p) => (await get(m.base + p)).text(),
        (done, total) => post({ type: 'progress', done, total }),
      );
      post({ type: 'ready', meta: clf.meta });
    } else if (m.type === 'analyze') {
      if (!clf) throw new Error('Model belum dimuat');
      const t0 = performance.now();
      const result = clf.analyze(m.pix, m.w, m.h, 4, m.ensemble);
      post({ type: 'result', id: m.id, result, ms: performance.now() - t0 });
    }
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e), id: m.type === 'analyze' ? m.id : undefined });
  }
};
