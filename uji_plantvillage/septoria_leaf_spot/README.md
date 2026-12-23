# Uji Tambahan PlantVillage: Septoria leaf spot

Tiga citra kelas **Septoria leaf spot** dari PlantVillage (`raw/color/Tomato___Septoria_leaf_spot`) diuji melalui website demo
(https://huggingface.co/spaces/sansan007/wavelet-plantdoc). Citra ini **tidak dipakai** untuk melatih,
memvalidasi, maupun mengevaluasi model; uji ini hanya melihat perilaku model terhadap foto dari sumber lain.

Label sebenarnya seluruh citra: **Septoria leaf spot**. Tanda ✓ = prediksi benar, ✗ = prediksi salah.

## Citra 1: daun kecil dengan bercak

- File PlantVillage: `002533c1-722b-44e5-9d2e-91f7747b2543___Keller.St_CG_1831.JPG`
- Peringatan website: keyakinan rendah (seed 0: E2), ketiga model tidak sepakat, porsi HH 20,9%

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 66,3% ✓ | Late blight 43,9% ✗ | Late blight 86,0% ✗ |
| Rerata 3 seed | Septoria leaf spot 66,0% ✓ | Septoria leaf spot 51,6% ✓ | Late blight 68,4% ✗ |

**Model utama (seed 0)**

![Citra 1 seed 0](gambar/citra1_seed0.png)

**Rerata 3 seed**

![Citra 1 rerata 3 seed](gambar/citra1_rerata3seed.png)

## Citra 2: daun besar, ujung mengering

- File PlantVillage: `0025c401-7785-49c5-8bef-780a8a0d3652___Matt.S_CG_2694.JPG`
- Peringatan website: ketiga model tidak sepakat, porsi HH 18,6%

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 85,1% ✓ | Septoria leaf spot 63,6% ✓ | Late blight 77,0% ✗ |
| Rerata 3 seed | Septoria leaf spot 81,7% ✓ | Septoria leaf spot 72,6% ✓ | Late blight 66,3% ✗ |

**Model utama (seed 0)**

![Citra 2 seed 0](gambar/citra2_seed0.png)

**Rerata 3 seed**

![Citra 2 rerata 3 seed](gambar/citra2_rerata3seed.png)

## Citra 3: daun dengan bercak kecil

- File PlantVillage: `009bb542-f0c0-40f2-98a7-f547c5adec45___Matt.S_CG_1355.JPG`
- Peringatan website: keyakinan rendah (E1, E2), ketiga model tidak sepakat, porsi HH 15,9%

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 46,5% ✓ | Bacterial spot 40,5% ✗ | Late blight 86,9% ✗ |
| Rerata 3 seed | Septoria leaf spot 47,8% ✓ | Septoria leaf spot 38,7% ✓ | Late blight 75,5% ✗ |

**Model utama (seed 0)**

![Citra 3 seed 0](gambar/citra3_seed0.png)

**Rerata 3 seed**

![Citra 3 rerata 3 seed](gambar/citra3_rerata3seed.png)

## Ringkasan

| Mode | E1 benar | E2 benar | E3 benar |
|---|---|---|---|
| Model utama (seed 0) | 3/3 | 1/3 | 0/3 |
| Rerata 3 seed | 3/3 | 3/3 | 0/3 |
