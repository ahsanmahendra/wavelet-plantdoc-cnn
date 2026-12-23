# Uji Tambahan PlantVillage

Uji ini melihat perilaku model terhadap foto dari dataset lain. Sembilan citra daun tomat dari PlantVillage
(https://github.com/spMohanty/PlantVillage-Dataset, folder `raw/color`), tiga per kelas, diunggah ke website demo
(https://huggingface.co/spaces/sansan007/wavelet-plantdoc). Citra ini **tidak dipakai** untuk melatih, memvalidasi,
maupun mengevaluasi model; seluruh metrik di laporan tetap berasal dari data uji PlantDoc.

Foto PlantVillage diambil di laboratorium (satu daun, latar polos, 256 × 256 piksel), berbeda dari foto PlantDoc
yang dikumpulkan dari web dengan latar kompleks.

## Rincian per kelas

- [Late blight](late_blight/README.md)
- [Septoria leaf spot](septoria_leaf_spot/README.md)
- [Bacterial spot](bacterial_spot/README.md)

## Jumlah prediksi benar (9 citra)

| Kelas | Seed 0: E1 | Seed 0: E2 | Seed 0: E3 | Rerata: E1 | Rerata: E2 | Rerata: E3 |
|---|---|---|---|---|---|---|
| Late blight | 0/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| Septoria leaf spot | 3/3 | 1/3 | 0/3 | 3/3 | 3/3 | 0/3 |
| Bacterial spot | 2/3 | 2/3 | 0/3 | 0/3 | 0/3 | 0/3 |
| **Total** | **5/9** | **6/9** | **3/9** | **6/9** | **6/9** | **3/9** |

## Temuan

1. **E3 memprediksi Late blight pada 9 dari 9 citra**, apa pun labelnya, pada kedua mode. E3 yang "benar" 3/9
   hanya karena tiga citra memang Late blight.
2. **E1 (seed 0) memprediksi Septoria pada 7 dari 9 citra**, sejalan dengan kecenderungannya ke kelas mayoritas
   pada data PlantDoc.
3. **Ketiga model sepakat tidak berarti benar.** Pada Bacterial spot citra 2 (rerata 3 seed), ketiga model sepakat
   Late blight, padahal salah.
4. **Peringatan karakter foto muncul pada 8 dari 9 citra** (porsi HH di atas persentil 99 dataset atau energi detail
   di bawah persentil 5), menandakan foto PlantVillage berada di luar rentang data latih. Satu-satunya pengecualian
   adalah Late blight citra 1, yang hanya memunculkan peringatan keyakinan rendah.

**Kesimpulan:** pada foto dari sumber berbeda, model cenderung memberi prediksi yang sama apa pun penyakitnya.
Model mempelajari karakteristik foto PlantDoc, bukan gejala penyakit secara umum (*domain shift*). Karena hanya
sembilan citra, hasil ini adalah pengamatan, bukan evaluasi statistik.

## Sumber

Hughes, D. P., & Salathé, M. (2015). An open access repository of images on plant health to enable the development
of mobile disease diagnostics. *arXiv:1511.08060*.
