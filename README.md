# Parfum Dashboard Analisis Pasar Parfum Indonesia

Dashboard web interaktif untuk mengeksplorasi, membandingkan, dan menyaring data katalog parfum berdasarkan kategori, tema gender, rentang harga, serta catatan aroma. Tujuannya membantu pengguna melihat pola pasar secara cepat melalui grafik dan tabel katalog yang dapat dicari serta diekspor ke CSV.

## Sumber dan Deskripsi Dataset

Dataset bersumber dari file `parfum_bersih.csv` yang dimuat ke dalam aplikasi melalui `data.js` (1.064 baris data dari 134 merek). Setiap entri merepresentasikan produk parfum beserta informasi merek, kategori/segmen, harga, volume, serta ringkasan notes/karakteristik.

## Visualisasi pada Dashboard

- **KPI Strip & Ringkasan Utama**: Menampilkan metrik ringkas seperti jumlah produk, rata-rata/rentang harga, dan indikator utama sesuai filter aktif.
- **Grafik Batang (Bar Chart)**: Membandingkan jumlah produk atau metrik utama antar merek/kategori teratas.
- **Grafik Garis / Tren**: Memperlihatkan pola distribusi atau perbandingan nilai lintas kelompok data.
- **Grafik Pie / Proporsi**: Menunjukkan pangsa komposisi kategori atau segmen (misalnya Pria, Wanita, Unisex).
- **Sorotan Aroma & Ribbon Panel**: Merangkum situasi pasar, distribusi volume, dan daftar sorotan yang bisa diklik untuk membuka detail.
- **Tabel Katalog Interaktif**: Menampilkan daftar lengkap parfum dengan fitur pencarian, pengurutan kolom, paginasi, modal detail produk, dan ekspor CSV UTF-8 BOM.

## Link Deployment

- **Repository GitHub**: https://github.com/ipinnnn/Dashboard_Parfume
- **Aplikasi Vercel**: https://dashboardparfume.vercel.app
- **Dataset Kaggle**: https://www.kaggle.com/datasets/zhafrankuncoro/indonesian-parfume