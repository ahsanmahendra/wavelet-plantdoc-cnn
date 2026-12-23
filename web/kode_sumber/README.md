# Kode sumber website (React + TypeScript + Vite)

- `src/core/resize.ts`  : cv2.resize INTER_AREA (identik bit demi bit dengan OpenCV)
- `src/core/model.ts`   : praproses, DWT Haar, rekonstruksi E1/E2/E3, pembaca .npz, CNN forward (padanan notebook)
- `src/worker.ts`       : Web Worker untuk memuat model dan inferensi
- `src/App.tsx`         : antarmuka
- `src/viz.ts`, `src/core/colormaps.ts` : visualisasi subband (colormap RdBu_r dan magma dari matplotlib)

Menjalankan: `npm install`, letakkan folder `model_web/` hasil Colab di `public/model_web/`, lalu `npm run dev`.
Build: `npm run build` -> folder `dist/` (salin `model_web/` ke dalamnya bila belum ada).
