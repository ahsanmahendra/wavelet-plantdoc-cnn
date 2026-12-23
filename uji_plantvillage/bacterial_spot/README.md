# Uji Tambahan PlantVillage: Bacterial spot

Tiga citra kelas **Bacterial spot** dari PlantVillage (`raw/color/Tomato___Bacterial_spot`) diuji melalui website demo
(https://huggingface.co/spaces/sansan007/wavelet-plantdoc). Citra ini **tidak dipakai** untuk melatih,
memvalidasi, maupun mengevaluasi model; uji ini hanya melihat perilaku model terhadap foto dari sumber lain.

Label sebenarnya seluruh citra: **Bacterial spot**. Tanda ✓ = prediksi benar, ✗ = prediksi salah.

## Citra 1: daun hijau tua

- File PlantVillage: `00416648-be6e-4bd4-bc8d-82f43f8a7240___GCREC_Bact.Sp 3110.jpeg`
- Peringatan website: keyakinan rendah (E2), ketiga model tidak sepakat, energi detail 0,35% (di bawah persentil 5 dataset, 0,39%)

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 55,4% ✗ | Septoria leaf spot 37,0% ✗ | Late blight 77,2% ✗ |
| Rerata 3 seed | Septoria leaf spot 59,7% ✗ | Septoria leaf spot 43,6% ✗ | Late blight 67,9% ✗ |

**Model utama (seed 0)**

![Citra 1 seed 0](gambar/citra1_seed0.png)

**Rerata 3 seed**

![Citra 1 rerata 3 seed](gambar/citra1_rerata3seed.png)

## Citra 2: daun dengan tepi kecokelatan

- File PlantVillage: `0045ba29-ed1b-43b4-afde-719cc7adefdb___GCREC_Bact.Sp 6254.jpeg`
- Peringatan website: keyakinan rendah (E1, E2), ketiga model tidak sepakat (seed 0), energi detail 0,38%, porsi HH 18,2%; pada rerata 3 seed ketiga model sepakat Late blight, padahal salah

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Bacterial spot 35,8% ✓ | Bacterial spot 39,9% ✓ | Late blight 93,0% ✗ |
| Rerata 3 seed | Late blight 37,5% ✗ | Late blight 41,7% ✗ | Late blight 78,6% ✗ |

**Model utama (seed 0)**

![Citra 2 seed 0](gambar/citra2_seed0.png)

**Rerata 3 seed**

![Citra 2 rerata 3 seed](gambar/citra2_rerata3seed.png)

## Citra 3: daun dengan ujung menguning

- File PlantVillage: `02626a44-a613-4402-a6b0-243858736e32___GCREC_Bact.Sp_3191.JPG`
- Peringatan website: keyakinan rendah, ketiga model tidak sepakat, energi detail 0,21%

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Bacterial spot 43,3% ✓ | Bacterial spot 41,9% ✓ | Late blight 59,9% ✗ |
| Rerata 3 seed | Septoria leaf spot 45,1% ✗ | Late blight 39,8% ✗ | Late blight 49,5% ✗ |

**Model utama (seed 0)**

![Citra 3 seed 0](gambar/citra3_seed0.png)

**Rerata 3 seed**

![Citra 3 rerata 3 seed](gambar/citra3_rerata3seed.png)

## Ringkasan

| Mode | E1 benar | E2 benar | E3 benar |
|---|---|---|---|
| Model utama (seed 0) | 2/3 | 2/3 | 0/3 |
| Rerata 3 seed | 0/3 | 0/3 | 0/3 |
