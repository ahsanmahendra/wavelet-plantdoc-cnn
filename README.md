# Analisis Representasi Multiresolusi Wavelet untuk Klasifikasi Penyakit Daun Tomat (PlantDoc) dengan CNN

Proyek Akhir KEB1412 Visi Komputer · Proyek 7 · Kelompok 2
Program Studi Kecerdasan Buatan, IPB University · Semester Ganjil 2026/2027

🌐 **Website demo:** https://huggingface.co/spaces/sansan007/wavelet-plantdoc

## Ringkasan

Proyek ini menguji apakah informasi **aproksimasi** (struktur kasar) atau **detail** (tepi dan tekstur) dari
**Discrete Wavelet Transform (DWT) 2D Haar** yang lebih berguna bagi CNN untuk mengklasifikasikan penyakit daun tomat.
Tiga eksperimen memakai split, arsitektur, dan prosedur pelatihan yang sama; yang berbeda hanya representasi masukannya:

| Eksperimen | Masukan CNN |
|---|---|
| **E1** | Citra RGB asli |
| **E2** | Rekonstruksi inverse DWT dari LL saja (LH = HL = HH = 0) |
| **E3** | Rekonstruksi inverse DWT dari detail saja (LL = 0), nilai bertanda tanpa *clipping* |

## Dataset

### Data latih, validasi, dan uji: PlantDoc

- Sumber: https://github.com/pratikkayal/PlantDoc-Dataset (commit `5467f60`, 2 Mei 2021), lisensi CC BY 4.0
- Kelas: **Septoria leaf spot**, **Bacterial spot**, **Late blight** (tiga kelas tomat dengan citra terbanyak)
- 372 citra → 354 citra setelah pembersihan 15 kelompok duplikat (termasuk 4 yang bocor antara train dan test resmi serta 3 dengan label bertentangan)
- Split stratified 70/15/15 (seed 42): 247 latih, 53 validasi, 54 uji. Daftar lengkapnya ada di [`hasil/daftar_split.csv`](hasil/daftar_split.csv).
- Dataset tidak disertakan di repo ini karena ukurannya besar; notebook meng-*clone* repositori aslinya secara otomatis.

### Uji tambahan di luar dataset: PlantVillage

- Sumber: https://github.com/spMohanty/PlantVillage-Dataset (`raw/color`)
- 7 citra (3 Late blight, 2 Septoria leaf spot, 2 Bacterial spot), hanya dipakai sebagai masukan pada website demo untuk melihat perilaku model terhadap foto dari sumber berbeda. Tidak dipakai untuk melatih, memvalidasi, maupun mengevaluasi model.

## Uji Tambahan PlantVillage

Sebagai uji perilaku model terhadap foto dari sumber lain, sembilan citra daun tomat dari
[PlantVillage](https://github.com/spMohanty/PlantVillage-Dataset) (tiga per kelas) diunggah ke website demo.
Citra ini **tidak dipakai** untuk pelatihan, validasi, maupun evaluasi; seluruh metrik di atas tetap berasal
dari data uji PlantDoc.

| Mode | E1 benar | E2 benar | E3 benar |
|---|---|---|---|
| Model utama (seed 0) | 5/9 | 6/9 | 3/9 |
| Rerata 3 seed | 6/9 | 6/9 | 3/9 |

E3 memprediksi Late blight pada seluruh 9 citra, dan peringatan karakter foto muncul pada 8 dari 9 citra.
Hal ini menunjukkan *domain shift*: model mempelajari karakteristik foto PlantDoc, bukan gejala penyakit secara umum.

Rincian dan tangkapan layar: [uji_plantvillage/](uji_plantvillage/README.md)
([Late blight](uji_plantvillage/late_blight/README.md) ·
[Septoria leaf spot](uji_plantvillage/septoria_leaf_spot/README.md) ·
[Bacterial spot](uji_plantvillage/bacterial_spot/README.md))

## Metode

- **Praproses:** RGB, resize 128 × 128 (`cv2.INTER_AREA`), skala [0, 1]
- **DWT:** Haar ortonormal satu level per kanal R, G, B
- **Normalisasi:** rata-rata dan simpangan baku per kanal dari data latih masing-masing eksperimen
- **CNN** (diimplementasikan sendiri dengan NumPy, gradien diverifikasi dengan *gradient check*):
  4 blok Conv 3×3 (16 → 32 → 64 → 64) + BatchNorm + ReLU (+ MaxPool pada 3 blok pertama), *global average pooling*, dropout 0,3, dense 3 kelas
- **Pelatihan:** Adam (lr 2×10⁻³, *cosine decay*, *weight decay* 10⁻⁴), batch 32, maksimum 50 epoch, *early stopping* pada val loss (patience 15), augmentasi rotasi 90° dan *flip*
- **Seed:** model seed 0 (model utama) serta seed 1 dan 2 untuk menilai kestabilan

## Hasil (data uji, n = 54)

| Eksperimen | Akurasi (seed 0) | Macro-F1 (seed 0) | Akurasi rerata ± SD (3 seed) | Macro-F1 rerata ± SD |
|---|---|---|---|---|
| E1 · Citra asli | 0,463 | 0,373 | 0,506 ± 0,039 | 0,457 ± 0,073 |
| E2 · Aproksimasi (LL) | 0,463 | 0,356 | 0,475 ± 0,021 | 0,412 ± 0,052 |
| E3 · Detail (LH+HL+HH) | 0,574 | 0,572 | 0,549 ± 0,021 | 0,508 ± 0,071 |
| Baseline kelas mayoritas | 0,407 | – | – | – |

E3 sedikit lebih baik dan lebih seimbang antar kelas, tetapi selisih antar-eksperimen **belum signifikan secara statistik**
pada 54 citra uji. Analisis lengkap ada di laporan.

Uji tambahan PlantVillage (7 citra): pada foto dari sumber berbeda, model cenderung memberi prediksi yang sama
apa pun penyakitnya (E3 selalu Late blight, E1 seed 0 condong ke Septoria). Ini menunjukkan *domain shift*: model
mempelajari karakteristik foto PlantDoc, bukan gejala penyakit secara umum.

## Struktur Repositori

```
README.md
notebook/
  Kelompok2_P1_Wavelet_PlantDoc.ipynb   notebook utama (EDA, DWT, pelatihan, evaluasi, ekspor model)
hasil/
  daftar_split.csv                         daftar citra latih/validasi/uji
  hasil_eksperimen.json                    seluruh metrik hasil eksperimen
  gambar/                                  gambar yang dipakai di laporan
web/
  kode_sumber/                             kode website demo (React + TypeScript + Vite)
  siap_unggah/                             hasil build website + model_web (bobot 9 model, meta.json, contoh citra uji)
```

## Cara Menjalankan

### Notebook (Google Colab)

1. Buka `notebook/Kelompok2_P1_Wavelet_PlantDoc.ipynb` di Google Colab (runtime CPU sudah cukup).
2. Pilih Runtime → Run all dan izinkan akses Google Drive. Folder `hasil/` disimpan di `MyDrive/Proyek7/hasil`.
3. Pelatihan 9 model memakan waktu ±1,5 jam. Jika sesi terputus, jalankan Run all lagi; model yang sudah selesai dimuat dari cache.
4. Sel terakhir mengekspor model ke `hasil/model_web/` untuk website.

### Website demo

Versi online: https://huggingface.co/spaces/sansan007/wavelet-plantdoc

Menjalankan secara lokal (butuh Node.js):

```bash
cd web/kode_sumber
npm install
npm run dev
```

Model berjalan sepenuhnya di browser. Praproses di browser identik bit demi bit dengan `cv2.INTER_AREA`, dan prediksinya
telah diverifikasi sama dengan notebook pada seluruh 354 citra.

## Keterbatasan

- CNN dilatih dari nol pada 247 citra sehingga mengalami *overfitting*; akurasi uji sekitar 50%.
- Data uji hanya 54 citra, sehingga perbedaan antar-eksperimen sulit dipastikan signifikan.
- Model hanya mengenal tiga kelas; daun sehat atau penyakit lain tetap dipaksa masuk ke salah satunya.
- Model tidak dapat digeneralisasi ke foto dari sumber lain (lihat uji PlantVillage).
- CNN diimplementasikan dengan NumPy (bukan TensorFlow/Keras atau PyTorch), sehingga pelatihan hanya di CPU.

## Referensi

- Singh, D., Jain, N., Jain, P., Kayal, P., Kumawat, S., & Batra, N. (2020). PlantDoc: A Dataset for Visual Plant Disease Detection. *Proceedings of the 7th ACM IKDD CoDS and 25th COMAD*, 249–253. https://doi.org/10.1145/3371158.3371196
- Hughes, D. P., & Salathé, M. (2015). An open access repository of images on plant health to enable the development of mobile disease diagnostics. *arXiv:1511.08060*.
- Mallat, S. G. (1989). A theory for multiresolution signal decomposition: the wavelet representation. *IEEE Transactions on Pattern Analysis and Machine Intelligence*, 11(7), 674–693.
- Gonzalez, R. C., & Woods, R. E. (2018). *Digital Image Processing* (4th ed.). Pearson.

## Lisensi Data

Dataset PlantDoc dan PlantVillage berlisensi masing-masing dari penyusunnya (PlantDoc: CC BY 4.0). Repositori ini hanya
menyertakan daftar split dan 6 contoh citra uji PlantDoc untuk website demo.
