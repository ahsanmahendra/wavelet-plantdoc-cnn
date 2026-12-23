---
title: Wavelet CNN Penyakit Daun Tomat
emoji: 🍅
colorFrom: green
colorTo: blue
sdk: static
app_file: index.html
pinned: false
license: cc-by-4.0
short_description: DWT Haar + CNN untuk klasifikasi penyakit daun tomat
---

# Wavelet × CNN: Klasifikasi Penyakit Daun Tomat

Demo Proyek Akhir KEB1412 Visi Komputer (Proyek 7, Kelompok 2), Program Studi Kecerdasan Buatan, IPB University.

Foto daun tomat diuraikan dengan DWT Haar satu level menjadi aproksimasi (LL) dan detail (LH, HL, HH), lalu tiga CNN
memprediksi kelas penyakit (Septoria leaf spot, Bacterial spot, Late blight) dari citra asli (E1), rekonstruksi LL
saja (E2), dan rekonstruksi detail saja (E3). Seluruh perhitungan berjalan di browser; gambar tidak diunggah ke server.

Model berakurasi uji sekitar 50% dan **bukan alat diagnosis**.

Dataset: PlantDoc (Singh dkk., 2020), CC BY 4.0, https://github.com/pratikkayal/PlantDoc-Dataset
