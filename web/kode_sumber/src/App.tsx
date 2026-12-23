import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EXPS, type Analysis, type Exp, type Meta } from './core/model';
import type { FromWorker, ToWorker } from './worker';
import { channelMean, divergingImage, magmaImage, percentile, rgbImage } from './viz';

// ------------------------------------------------------------------------------------------------
// Format angka Indonesia
// ------------------------------------------------------------------------------------------------
const nf = (d: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number, d = 1) => `${nf(d).format(v * 100)}%`;
const num = (v: number, d = 2) => nf(d).format(v);

const NAMA: Record<Exp, { judul: string; sub: string }> = {
  E1: { judul: 'E1 · Citra asli', sub: 'warna, bentuk, dan detail lengkap' },
  E2: { judul: 'E2 · Aproksimasi (LL)', sub: 'struktur kasar, detail dibuang' },
  E3: { judul: 'E3 · Detail (LH+HL+HH)', sub: 'tepi dan tekstur, tanpa warna' },
};
const AMBANG_YAKIN = 0.5;
const BASE = new URL('model_web/', document.baseURI).href;

// ------------------------------------------------------------------------------------------------
// Worker
// ------------------------------------------------------------------------------------------------
type Status = { state: 'loading'; done: number; total: number } | { state: 'ready'; meta: Meta } | { state: 'error'; message: string };

function useClassifier() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, { resolve: (r: { result: Analysis; ms: number }) => void; reject: (e: Error) => void }>());
  const [status, setStatus] = useState<Status>({ state: 'loading', done: 0, total: 9 });
  useEffect(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (ev: MessageEvent<FromWorker>) => {
      const m = ev.data;
      if (m.type === 'progress') setStatus({ state: 'loading', done: m.done, total: m.total });
      else if (m.type === 'ready') setStatus({ state: 'ready', meta: m.meta });
      else if (m.type === 'result') { pending.current.get(m.id)?.resolve({ result: m.result, ms: m.ms }); pending.current.delete(m.id); }
      else if (m.type === 'error') {
        if (m.id !== undefined) { pending.current.get(m.id)?.reject(new Error(m.message)); pending.current.delete(m.id); }
        else setStatus({ state: 'error', message: m.message });
      }
    };
    w.postMessage({ type: 'load', base: BASE } satisfies ToWorker);
    return () => w.terminate();
  }, []);
  const seq = useRef(0);
  const analyze = useCallback((img: Decoded, ensemble: boolean) => new Promise<{ result: Analysis; ms: number }>((resolve, reject) => {
    const id = ++seq.current;
    pending.current.set(id, { resolve, reject });
    const pix = img.pix.slice();
    worker.current!.postMessage({ type: 'analyze', id, pix, w: img.w, h: img.h, ensemble } satisfies ToWorker, [pix.buffer]);
  }), []);
  return { status, analyze };
}

// ------------------------------------------------------------------------------------------------
// Dekode gambar
// ------------------------------------------------------------------------------------------------
interface Decoded { pix: Uint8ClampedArray; w: number; h: number; url: string; name: string }

async function decode(blob: Blob, name: string, orientation: ImageOrientation = 'from-image'): Promise<Decoded> {
  let bmp: ImageBitmap;
  // colorSpaceConversion 'none': profil warna ICC diabaikan, sama dengan PIL saat pelatihan (piksel mentah hasil dekode)
  try { bmp = await createImageBitmap(blob, { imageOrientation: orientation, colorSpaceConversion: 'none' }); }
  catch { throw new Error('Berkas ini tidak dapat dibaca sebagai gambar. Gunakan JPG, PNG, atau WEBP.'); }
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  const pix = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
  const out = { pix, w: bmp.width, h: bmp.height, url: URL.createObjectURL(blob), name };
  bmp.close();
  return out;
}

// ------------------------------------------------------------------------------------------------
// Komponen kecil
// ------------------------------------------------------------------------------------------------
function Canvas({ img, label }: { img: ImageData; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current!; c.width = img.width; c.height = img.height; c.getContext('2d')!.putImageData(img, 0, 0); }, [img]);
  return (
    <figure className="pane">
      <canvas ref={ref} aria-label={label} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function ModelCard({ exp, probs, classes }: { exp: Exp; probs: number[]; classes: string[] }) {
  const top = probs.indexOf(Math.max(...probs));
  const rendah = probs[top] < AMBANG_YAKIN;
  return (
    <article className="card model">
      <header>
        <h3>{NAMA[exp].judul}</h3>
        <p className="muted">{NAMA[exp].sub}</p>
      </header>
      <p className="verdict">{classes[top]}</p>
      <p className={rendah ? 'conf low' : 'conf'}>
        keyakinan {pct(probs[top])}{rendah && <span className="tag warn">rendah</span>}
      </p>
      <ul className="bars">
        {classes.map((c, k) => (
          <li key={c} className={k === top ? 'top' : ''}>
            <span className="name">{c}</span>
            <span className="track"><span className="fill" style={{ width: `${probs[k] * 100}%` }} /></span>
            <span className="val">{pct(probs[k])}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function warnings(r: Analysis, meta: Meta): string[] {
  const out: string[] = [];
  const top = Object.fromEntries(EXPS.map((e) => [e, r.probs[e].indexOf(Math.max(...r.probs[e]))])) as Record<Exp, number>;
  const rendah = EXPS.filter((e) => Math.max(...r.probs[e]) < AMBANG_YAKIN);
  if (rendah.length) out.push(`Keyakinan rendah (< 50%) pada ${rendah.join(', ')}: gambar ini sulit dibedakan oleh model.`);
  if (new Set(Object.values(top)).size > 1)
    out.push('Prediksi berbeda antar representasi: informasi warna dan bentuk kasar (E1, E2) serta informasi tepi dan tekstur (E3) mengarah ke kelas yang berbeda.');
  const h = meta.fraksi_hijau_persentil;
  if (h && r.green < h.p1)
    out.push(`Piksel kehijauan hanya ${pct(r.green)}, lebih rendah dari 99% citra dataset (persentil 1: ${pct(h.p1)}). Gambar mungkin bukan foto daun atau latar mendominasi; model tetap akan memaksa salah satu dari tiga kelas.`);
  const p = meta.energi_detail_persen_persentil, det = 100 - r.energy[0];
  if (det < p.p5 || det > p.p95)
    out.push(`Energi detail ${num(det)}%, ${det > p.p95 ? 'lebih tinggi' : 'lebih rendah'} dari rentang 90% citra dataset (persentil 5–95: ${num(p.p5)}–${num(p.p95)}%). Ketajaman, resolusi, atau latar gambar ini berbeda dari data latih, sehingga prediksi kurang dapat diandalkan.`);
  const hh = meta.porsi_hh_detail_persentil;
  if (hh && Number.isFinite(r.hh) && r.hh > hh.p99)
    out.push(`Porsi HH dalam energi detail ${pct(r.hh)} (dataset: median ${pct(hh.p50)}, persentil 99 ${pct(hh.p99)}). Variasi diagonal setinggi ini biasanya berasal dari derau atau artefak kompresi, bukan dari gejala penyakit.`);
  if (!Number.isFinite(r.hh)) out.push('Gambar hampir tidak memiliki tepi atau tekstur, sehingga masukan E3 praktis kosong.');
  return out;
}

// ------------------------------------------------------------------------------------------------
// Tab: tahap pengolahan
// ------------------------------------------------------------------------------------------------
function Pipeline({ r }: { r: Analysis }) {
  const S = r.size, { h, w } = r.subbands;
  const panes = useMemo(() => {
    const LH = channelMean(r.subbands.LH, h, w), HL = channelMean(r.subbands.HL, h, w), HH = channelMean(r.subbands.HH, h, w);
    const all = new Float32Array(LH.length * 3); all.set(LH.map(Math.abs)); all.set(HL.map(Math.abs), LH.length); all.set(HH.map(Math.abs), 2 * LH.length);
    const vmax = percentile(all, 99.5) + 1e-8;
    const diff = new Float32Array(r.x.length); for (let i = 0; i < diff.length; i++) diff[i] = r.x[i] - r.inputs.E2[i];
    return [
      { img: rgbImage(r.x, S, S), label: `1. Masukan (${S} × ${S})` },
      { img: rgbImage(r.subbands.LL, h, w, 0.5), label: `2. LL: aproksimasi (${h} × ${w})` },
      { img: divergingImage(LH, h, w, vmax), label: '3. LH: tepi horizontal' },
      { img: divergingImage(HL, h, w, vmax), label: '4. HL: tepi vertikal' },
      { img: divergingImage(HH, h, w, vmax), label: '5. HH: diagonal' },
      { img: rgbImage(r.inputs.E1, S, S), label: 'Masukan E1: citra asli' },
      { img: rgbImage(r.inputs.E2, S, S), label: 'Masukan E2: rekonstruksi LL' },
      { img: rgbImage(r.inputs.E3, S, S, 4, 0.5), label: 'Masukan E3: detail (×4 + 0,5)' },
      { img: magmaImage(channelMean(r.inputs.E3, S, S, true), S, S), label: 'Peta |detail|' },
      { img: magmaImage(channelMean(diff, S, S, true), S, S), label: '|asli − LL| (yang hilang di E2)' },
    ];
  }, [r, S, h, w]);
  return (
    <div>
      <p className="muted lead">
        Baris atas: penguraian DWT Haar satu level per kanal RGB. Baris bawah: masukan ketiga CNN. Subband detail ditampilkan
        sebagai rerata tiga kanal (biru = negatif, merah = positif, putih = 0) dengan skala simetris yang sama.
        Nilai E3 bertanda (±) dan tidak di-<i>clip</i>; tampilan ×4 + 0,5 hanya untuk visualisasi.
      </p>
      <div className="panes">{panes.map((p) => <Canvas key={p.label} {...p} />)}</div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------
// Tab: energi subband (grafik batang SVG dengan tooltip)
// ------------------------------------------------------------------------------------------------
function Energy({ r, meta }: { r: Analysis; meta: Meta }) {
  const ref = meta.energi_relatif_dataset['Semua kelas'];
  const groups = [['LH', 'tepi horizontal'], ['HL', 'tepi vertikal'], ['HH', 'diagonal']];
  const W = 560, H = 300, m = { l: 48, r: 12, t: 16, b: 44 };
  const ymax = Math.max(...r.energy.slice(1), ...ref.slice(1)) * 1.2 || 1;
  const step = ymax > 2 ? 0.5 : ymax > 0.8 ? 0.2 : 0.1;
  const ticks = Array.from({ length: Math.floor(ymax / step) + 1 }, (_, i) => i * step);
  const y = (v: number) => m.t + (H - m.t - m.b) * (1 - v / ymax);
  const gw = (W - m.l - m.r) / 3, bw = Math.min(56, gw * 0.32);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const det = 100 - r.energy[0], p = meta.energi_detail_persen_persentil;
  return (
    <div className="energy">
      <div className="chart-wrap">
        <div className="legend">
          <span><i style={{ background: 'var(--series-1)' }} />Gambar ini</span>
          <span><i style={{ background: 'var(--series-2)' }} />Rerata seluruh citra dataset</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Energi relatif subband detail: gambar ini dibandingkan rerata dataset" onMouseLeave={() => setTip(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className="grid" />
              <text x={m.l - 8} y={y(t) + 4} className="tick" textAnchor="end">{num(t, 1)}</text>
            </g>
          ))}
          <text transform={`translate(13 ${(H - m.b + m.t) / 2}) rotate(-90)`} className="axis" textAnchor="middle">% energi citra</text>
          {groups.map(([k, desc], i) => {
            const cx = m.l + gw * i + gw / 2, vals = [r.energy[i + 1], ref[i + 1]];
            return (
              <g key={k}>
                {vals.map((v, j) => {
                  const x = cx + (j === 0 ? -bw - 1 : 1), top = y(v), base = y(0), hgt = Math.max(0, base - top), rad = Math.min(4, hgt);
                  const d = `M${x},${base} V${top + rad} Q${x},${top} ${x + rad},${top} H${x + bw - rad} Q${x + bw},${top} ${x + bw},${top + rad} V${base} Z`;
                  const text = `${k} (${desc}) · ${j === 0 ? 'gambar ini' : 'rerata dataset'}: ${num(v)}%`;
                  return (
                    <g key={j}>
                      <path d={d} fill={j === 0 ? 'var(--series-1)' : 'var(--series-2)'} />
                      <rect x={x - 4} y={m.t} width={bw + 8} height={base - m.t} fill="transparent"
                            onMouseMove={(e) => { const b = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, text }); }} />
                      {j === 0 && <text x={x + bw / 2} y={top - 6} textAnchor="middle" className="val">{num(v)}%</text>}
                    </g>
                  );
                })}
                <text x={cx} y={H - m.b + 18} textAnchor="middle" className="cat">{k}</text>
                <text x={cx} y={H - m.b + 33} textAnchor="middle" className="tick">{desc}</text>
              </g>
            );
          })}
          <line x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} className="baseline" />
        </svg>
        {tip && <div className="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
        <table className="sr-table">
          <caption>Energi relatif subband (%)</caption>
          <thead><tr><th>Subband</th><th>Gambar ini</th><th>Rerata dataset</th></tr></thead>
          <tbody>{['LL', 'LH', 'HL', 'HH'].map((k, i) => <tr key={k}><td>{k}</td><td>{num(r.energy[i], 3)}</td><td>{num(ref[i], 3)}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="energy-text">
        <dl className="stats">
          <div><dt>LL (aproksimasi)</dt><dd>{num(r.energy[0])}%</dd><dd className="muted">dataset {num(ref[0])}%</dd></div>
          <div><dt>Total detail</dt><dd>{num(det)}%</dd><dd className="muted">rentang dataset {num(p.p5)}–{num(p.p95)}%</dd></div>
        </dl>
        <p>Energi subband dihitung sebagai <b>E<sub>s</sub> = Σ |c<sub>s</sub>(i, j)|²</b>, dijumlahkan atas tiga kanal RGB, lalu dinyatakan sebagai persentase energi citra.</p>
        <p>LL membawa hampir seluruh energi, sehingga grafik hanya menampilkan subband detail. Energi detail yang jauh lebih rendah dari dataset biasanya menandakan foto buram atau beresolusi rendah; porsi HH yang tinggi biasanya menandakan derau atau artefak kompresi.</p>
        <p>Besarnya energi <b>bukan</b> ukuran kegunaan: menurut hasil di laporan, detail (±1,4% energi) tidak kalah informatif dibanding citra asli.</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------
// Tab: tentang model
// ------------------------------------------------------------------------------------------------
function About({ meta }: { meta: Meta }) {
  const m = meta.performa_uji, src = meta.sumber_data ?? {};
  return (
    <div className="about">
      <h3>Performa pada data uji (n = {meta.n_uji} citra)</h3>
      <div className="table-scroll">
        <table className="data">
          <thead><tr><th>Eksperimen</th><th>Akurasi (seed 0)</th><th>Macro-F1 (seed 0)</th><th>Akurasi rerata ± SD (3 seed)</th><th>Macro-F1 rerata ± SD</th></tr></thead>
          <tbody>
            {EXPS.map((e) => (
              <tr key={e}><td>{NAMA[e].judul}</td><td>{num(m[e].acc_seed0, 3)}</td><td>{num(m[e].f1_seed0, 3)}</td>
                <td>{num(m[e].acc_mean, 3)} ± {num(m[e].acc_sd, 3)}</td><td>{num(m[e].f1_mean, 3)} ± {num(m[e].f1_sd, 3)}</td></tr>
            ))}
            <tr><td>Baseline kelas mayoritas</td><td>{num(meta.baseline_mayoritas, 3)}</td><td>–</td><td>–</td><td>–</td></tr>
          </tbody>
        </table>
      </div>
      <p className="muted">Selisih antar-eksperimen <b>tidak signifikan secara statistik</b> pada {meta.n_uji} citra uji; lihat laporan untuk interval kepercayaan.</p>

      <h3>Cara kerja</h3>
      <ol>
        <li>Foto diubah ke RGB, di-<i>resize</i> ke {meta.ukuran_citra} × {meta.ukuran_citra} piksel dengan metode <i>area</i> (identik bit demi bit dengan <code>cv2.INTER_AREA</code>, rasio aspek tidak dipertahankan), lalu diskalakan ke [0, 1].</li>
        <li><b>DWT 2D Haar satu level</b> diterapkan per kanal R, G, B, menghasilkan subband LL, LH, HL, HH.</li>
        <li>Tiga masukan dibentuk: <b>E1</b> citra asli, <b>E2</b> inverse DWT dengan LH = HL = HH = 0, <b>E3</b> inverse DWT dengan LL = 0 (nilai bertanda, tanpa <i>clipping</i>).</li>
        <li>Tiap masukan dinormalisasi dengan rata-rata dan simpangan baku <b>data latih</b> eksperimennya, lalu diklasifikasikan oleh CNN masing-masing (4 blok Conv 3×3 {meta.lebar_kanal.join('→')} + BatchNorm + ReLU, <i>global average pooling</i>, dense 3 kelas). Bobotnya sama persis dengan model di notebook.</li>
        <li>Mode <b>model utama</b> memakai seed {meta.seed_utama} (model yang dilaporkan); mode <b>rerata 3 seed</b> merata-ratakan probabilitas seed {meta.seeds.join(', ')} sehingga lebih stabil.</li>
        <li>Seluruh perhitungan berjalan di browser Anda; gambar <b>tidak diunggah</b> ke server mana pun.</li>
        <li>Peringatan otomatis muncul bila keyakinan &lt; 50%, ketiga model tidak sepakat, atau karakter gambar (piksel kehijauan, energi detail, porsi HH) berada di luar rentang citra dataset. Pemeriksaan ini hanya rambu kasar, bukan deteksi daun.</li>
      </ol>

      <h3>Keterbatasan</h3>
      <ul>
        <li>Model dilatih dari nol pada {meta.n_latih} citra dan berakurasi uji sekitar 50%: <b>sering salah</b> pada gambar baru.</li>
        <li>Model hanya mengenal tiga kelas ({meta.kelas.join(', ')}). Daun sehat, penyakit lain, atau objek bukan daun tetap dipaksa masuk ke salah satunya.</li>
        <li>Persentase adalah keluaran softmax, <b>bukan</b> peluang terkalibrasi; model bisa sangat yakin namun salah.</li>
        <li>PlantDoc dikumpulkan dari web, sehingga gambar dari internet mungkin sudah ada di dataset. Foto yang diambil sendiri adalah uji yang paling jujur.</li>
        <li>Contoh gambar di halaman ini diambil dari <b>data uji</b> (tidak dipakai saat pelatihan).</li>
      </ul>

      <h3>Sumber</h3>
      <p>Dataset PlantDoc (Singh dkk., 2020), lisensi {src.lisensi ?? 'CC BY 4.0'}: <a href={src.sumber ?? 'https://github.com/pratikkayal/PlantDoc-Dataset'} target="_blank" rel="noreferrer">{src.sumber ?? 'https://github.com/pratikkayal/PlantDoc-Dataset'}</a>{src.commit ? ` (commit ${src.commit.slice(0, 7)})` : ''}.</p>
      <p>Proyek Akhir KEB1412 Visi Komputer · Kelompok 2 · Program Studi Kecerdasan Buatan, IPB University.</p>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------
// Aplikasi
// ------------------------------------------------------------------------------------------------
type Tab = 'proses' | 'energi' | 'tentang';

export default function App() {
  const { status, analyze } = useClassifier();
  const meta = status.state === 'ready' ? status.meta : null;
  const [img, setImg] = useState<Decoded | null>(null);
  const [ensemble, setEnsemble] = useState(false);
  const [res, setRes] = useState<{ r: Analysis; ms: number; ensemble: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('proses');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null), camRef = useRef<HTMLInputElement>(null), resultsRef = useRef<HTMLElement>(null);

  const load = useCallback(async (blob: Blob, name: string) => {
    setErr(null);
    if (blob.type && !blob.type.startsWith('image/')) { setErr('Berkas yang dipilih bukan gambar.'); return; }
    try { const d = await decode(blob, name); setImg((old) => { if (old) URL.revokeObjectURL(old.url); return d; }); }
    catch (e) { setErr((e as Error).message); }
  }, []);

  useEffect(() => {
    if (!img || !meta) return;
    let alive = true;
    setBusy(true); setErr(null);
    analyze(img, ensemble).then((o) => {
      if (!alive) return;
      setRes({ r: o.result, ms: o.ms, ensemble });
      // di layar sempit hasil berada di bawah panel masukan: gulir ke hasil
      if (window.matchMedia('(max-width: 880px)').matches) requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    })
      .catch((e) => alive && setErr((e as Error).message)).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [img, ensemble, meta, analyze]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) { e.preventDefault(); load(f, 'gambar tempelan'); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [load]);

  // Kait verifikasi (hanya bila URL memuat ?verifikasi): dipakai untuk menguji kesamaan dengan Python.
  useEffect(() => {
    if (!meta || !new URLSearchParams(location.search).has('verifikasi')) return;
    (window as unknown as Record<string, unknown>).__verifikasi = async (url: string, ens: boolean) => {
      const d = await decode(await (await fetch(url)).blob(), url, 'none');
      const o = await analyze(d, ens);
      URL.revokeObjectURL(d.url);
      return { probs: o.result.probs, energy: o.result.energy, green: o.result.green, w: d.w, h: d.h, ms: o.ms };
    };
    (window as unknown as Record<string, unknown>).__siap = true;
  }, [meta, analyze]);

  const examples = meta?.contoh ?? [];
  const r = res?.r;
  const classes = meta?.kelas ?? [];
  const tops = r ? EXPS.map((e) => classes[r.probs[e].indexOf(Math.max(...r.probs[e]))]) : [];
  const sepakat = tops.length > 0 && new Set(tops).size === 1;
  const warn = r && meta ? warnings(r, meta) : [];

  return (
    <div className="app">
      <header className="hero">
        <p className="eyebrow">Proyek Akhir KEB1412 Visi Komputer · Kelompok 2 · IPB University</p>
        <h1>Wavelet × CNN: Klasifikasi Penyakit Daun Tomat</h1>
        <p className="intro">
          Unggah foto <b>daun tomat</b>. Citra diuraikan dengan <b>DWT Haar</b> menjadi informasi kasar (LL) dan detail (LH, HL, HH),
          lalu tiga CNN memprediksi penyakitnya dari <b>citra asli (E1)</b>, <b>aproksimasi saja (E2)</b>, dan <b>detail saja (E3)</b>.
          Kelas: Septoria leaf spot · Bacterial spot · Late blight.
        </p>
        <p className="notice" role="note">
          <span aria-hidden>⚠️</span>
          <span>Model eksperimen dengan akurasi uji sekitar 50%, hanya mengenal tiga kelas, dan <b>bukan alat diagnosis</b>.</span>
        </p>
      </header>

      {status.state === 'error' && (
        <div className="alert" role="alert">
          <b>Model gagal dimuat.</b> {status.message}. Pastikan folder <code>model_web/</code> (berisi <code>meta.json</code> dan sembilan berkas <code>bobot_*.npz</code>) berada di samping <code>index.html</code>.
        </div>
      )}

      <main className="grid">
        <section className="card input" aria-label="Masukan">
          <div
            className={`drop ${drag ? 'drag' : ''} ${img ? 'has' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) load(f, f.name); }}
            onClick={() => fileRef.current?.click()}
            role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
            aria-label="Pilih atau seret foto daun tomat"
          >
            {img ? <img src={img.url} alt={`Gambar masukan: ${img.name}`} /> : (
              <div className="drop-empty">
                <span className="big" aria-hidden>🍅</span>
                <b>Seret foto ke sini atau klik untuk memilih</b>
                <span className="muted">JPG, PNG, atau WEBP · bisa juga tempel (Ctrl+V)</span>
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f, f.name); e.target.value = ''; }} />
          <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f, f.name); e.target.value = ''; }} />
          <div className="row">
            <button className="btn primary" onClick={() => fileRef.current?.click()}>Pilih foto</button>
            <button className="btn" onClick={() => camRef.current?.click()}>Ambil foto</button>
            {img && <span className="muted small">{img.w} × {img.h} px</span>}
          </div>

          <fieldset className="seg">
            <legend>Model yang dipakai</legend>
            <label className={!ensemble ? 'on' : ''}><input type="radio" name="mode" checked={!ensemble} onChange={() => setEnsemble(false)} />Model utama (seed {meta?.seed_utama ?? 0})</label>
            <label className={ensemble ? 'on' : ''}><input type="radio" name="mode" checked={ensemble} onChange={() => setEnsemble(true)} />Rerata 3 seed</label>
          </fieldset>

          {examples.length > 0 && (
            <div className="examples">
              <h2>Contoh dari data uji <span className="muted">(tidak dipakai saat pelatihan)</span></h2>
              <div className="thumbs">
                {examples.map((c) => (
                  <button key={c.file} className="thumb" title={`Label sebenarnya: ${c.kelas}`}
                          onClick={async () => load(await (await fetch(BASE + 'contoh/' + c.file)).blob(), `contoh: ${c.kelas}`)}>
                    <img src={BASE + 'contoh/' + c.file} alt={`Contoh ${c.kelas}`} loading="lazy" />
                    <span>{c.kelas}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section ref={resultsRef} className="results" aria-live="polite" aria-label="Hasil">
          {status.state === 'loading' && (
            <div className="card placeholder">
              <b>Memuat model… {status.done}/{status.total}</b>
              <div className="progress"><span style={{ width: `${(status.done / status.total) * 100}%` }} /></div>
            </div>
          )}
          {err && <div className="alert" role="alert">{err}</div>}
          {meta && !r && !busy && (
            <div className="card placeholder">
              <b>Belum ada gambar.</b>
              <span className="muted">Pilih foto, ambil foto dengan kamera, atau klik salah satu contoh. Analisis berjalan otomatis.</span>
            </div>
          )}
          {r && meta && (
            <div className={busy ? 'stale' : ''}>
              <div className="card summary">
                <p className="muted small">Hasil {res!.ensemble ? 'rerata 3 seed' : `model utama (seed ${meta.seed_utama})`} · {num(res!.ms / 1000, 2)} detik di browser</p>
                {sepakat
                  ? <h2>Ketiga model sepakat: <span className="accent">{tops[0]}</span></h2>
                  : <h2>Ketiga model tidak sepakat</h2>}
                {!sepakat && <p className="disagree">{EXPS.map((e, i) => <span key={e}><b>{e}</b> → {tops[i]}</span>)}</p>}
                {warn.length > 0 && (
                  <div className="warnings">
                    <h3><span aria-hidden>⚠️</span> Perhatian</h3>
                    <ul>{warn.map((w) => <li key={w}>{w}</li>)}</ul>
                  </div>
                )}
                <p className="muted small">Persentase adalah keluaran softmax model, bukan peluang diagnosis yang terkalibrasi.</p>
              </div>
              <div className="models">{EXPS.map((e) => <ModelCard key={e} exp={e} probs={r.probs[e]} classes={classes} />)}</div>
            </div>
          )}
          {busy && <p className="muted small busy">Menganalisis…</p>}
        </section>
      </main>

      {meta && (
        <section className="card tabs-card">
          <div className="tabs" role="tablist">
            {([['proses', 'Tahap pengolahan'], ['energi', 'Energi subband'], ['tentang', 'Tentang model']] as [Tab, string][]).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          <div role="tabpanel">
            {tab === 'tentang' ? <About meta={meta} /> : !r ? <p className="muted">Pilih gambar terlebih dahulu untuk melihat {tab === 'proses' ? 'tahap pengolahan' : 'energi subband'}.</p>
              : tab === 'proses' ? <Pipeline r={r} /> : <Energy r={r} meta={meta} />}
          </div>
        </section>
      )}

      <footer>
        Dataset PlantDoc (CC BY 4.0) · Model CNN NumPy (E1–E3) berjalan di browser · Kelompok 2, Prodi Kecerdasan Buatan IPB University
      </footer>
    </div>
  );
}
