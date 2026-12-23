# Uji Tambahan PlantVillage: Late blight

Tiga citra kelas **Late blight** dari PlantVillage (`raw/color/Tomato___Late_blight`) diuji melalui website demo
(https://huggingface.co/spaces/sansan007/wavelet-plantdoc). Citra ini **tidak dipakai** untuk melatih,
memvalidasi, maupun mengevaluasi model; uji ini hanya melihat perilaku model terhadap foto dari sumber lain.

Label sebenarnya seluruh citra: **Late blight**. Tanda ✓ = prediksi benar, ✗ = prediksi salah.

## Citra 1: daun menggulung

- File PlantVillage: `0003faa8-4b27-4c65-bf42-6d9e352ca1a5___RS_Late.B 4946.JPG`
- Peringatan website: keyakinan rendah (seed 0: E1, E2; rerata: E1), ketiga model tidak sepakat (seed 0)

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 47,5% ✗ | Late blight 40,4% ✓ | Late blight 62,4% ✓ |
| Rerata 3 seed | Late blight 46,6% ✓ | Late blight 53,3% ✓ | Late blight 51,7% ✓ |

**Model utama (seed 0)**

![Citra 1 seed 0](gambar/citra1_seed0.png)

**Rerata 3 seed**

![Citra 1 rerata 3 seed](gambar/citra1_rerata3seed.png)

## Citra 2: daun lebar

- File PlantVillage: `00355ec2-f12c-4015-b8f9-94354f69ce22___RS_Late.B 5311.JPG`
- Peringatan website: keyakinan rendah, ketiga model tidak sepakat (seed 0), porsi HH 18,1% (di atas persentil 99 dataset, 15,8%)

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 64,4% ✗ | Late blight 47,1% ✓ | Late blight 91,2% ✓ |
| Rerata 3 seed | Late blight 48,7% ✓ | Late blight 50,5% ✓ | Late blight 82,9% ✓ |

**Model utama (seed 0)**

![Citra 2 seed 0](gambar/citra2_seed0.png)

**Rerata 3 seed**

![Citra 2 rerata 3 seed](gambar/citra2_rerata3seed.png)

## Citra 3: daun gelap

- File PlantVillage: `005a2c1f-4e15-49e4-9e5c-61dc3ecf9708___RS_Late.B 5096.JPG`
- Peringatan website: keyakinan rendah, ketiga model tidak sepakat (seed 0), porsi HH 21,2%

| Mode | E1 · Citra asli | E2 · Aproksimasi (LL) | E3 · Detail (LH+HL+HH) |
|---|---|---|---|
| Model utama (seed 0) | Septoria leaf spot 53,0% ✗ | Late blight 49,0% ✓ | Late blight 99,3% ✓ |
| Rerata 3 seed | Late blight 51,2% ✓ | Late blight 53,8% ✓ | Late blight 94,6% ✓ |

**Model utama (seed 0)**

![Citra 3 seed 0](gambar/citra3_seed0.png)

**Rerata 3 seed**

![Citra 3 rerata 3 seed](gambar/citra3_rerata3seed.png)

## Ringkasan

| Mode | E1 benar | E2 benar | E3 benar |
|---|---|---|---|
| Model utama (seed 0) | 0/3 | 3/3 | 3/3 |
| Rerata 3 seed | 3/3 | 3/3 | 3/3 |
