# TimeFlow

Jam digital real-time dan perencana aktivitas personal. TimeFlow menggunakan waktu lokal perangkat. Satu jadwal terdiri dari blok aktivitas berurutan yang dapat melewati tengah malam.

## Menjalankan aplikasi

Gunakan Node.js 22.16 atau lebih baru dan npm. Jalankan `npm ci`, lalu `npm run dev`. Buka http://localhost:3000.

| Perintah | Hasil |
| --- | --- |
| `npm run lint` | Pemeriksaan ESLint |
| `npm run typecheck` | Pembuatan tipe rute dan pemeriksaan TypeScript strict |
| `npm test` | Pengujian mesin jadwal, batas sesi, riwayat dan data |
| `npm run test:browser` | Uji Chromium terhadap hasil build, termasuk mode fokus, pergantian sesi, sinkronisasi dan offline |
| `npm run build` | Ekspor statis dan pembuatan cache offline di folder out |
| `npm start` | Sajikan hasil build lokal di port 3000. Variabel PORT dapat mengganti port |

Untuk uji browser pada mesin baru, jalankan `npx playwright install chromium`, lalu `npm run build` dan `npm run test:browser`. Pengujian membuka server sementara pada port lokal yang tersedia.

## Alarm saat tab ditutup

Di Chrome atau Edge desktop, buka **Alarm** → **Agar alarm dan timer berbunyi saat tab ditutup** → **Unduh ekstensi**. Ekstrak ZIP ke folder permanen. Buka `chrome://extensions` atau `edge://extensions`, aktifkan **Mode developer**, pilih **Load unpacked**, lalu pilih folder berisi `manifest.json`. Muat ulang TimeFlow dan pastikan menu Alarm menampilkan **Ekstensi aktif**.

Ekstensi berlaku untuk alamat TimeFlow tempat ZIP diunduh. Waktu alarm, waktu akhir jadwal, volume dan nada akhir disimpan lokal. Jeda, lanjutkan, pembatalan dan pengaturan suara ikut tersinkron. Dering antar sesi tetap memerlukan tab terbuka.

Biarkan browser berjalan dan perangkat tetap aktif. Browser bisa menunda alarm. Pengingat yang terlambat satu menit atau lebih dilewati. Setelah menonaktifkan atau menghapus ekstensi, muat ulang TimeFlow agar suara kembali ditangani tab.

## Menggunakan TimeFlow

Di **Buat jadwal**, pilih **Timer** untuk satu hitung mundur, **Pomodoro** untuk putaran fokus dan istirahat, atau **Kustom** untuk menyusun aktivitas sendiri. Jadwal memakai jam perangkat saat dimulai. Kustom menampilkan perkiraan jam selesai serta opsi untuk menyimpan draf atau template. Gunakan **Pakai lagi** di bagian **Terakhir dipakai** untuk langsung mengulang jadwal terakhir.

Jam perangkat tetap berjalan saat sesi berganti. **Jeda** menahan hitung mundur sesi. **Lanjutkan** meneruskannya dan menggeser jam selesai sesuai lama jeda. Di **Mode fokus**, kontrol ada di pojok kanan atas dan jam selesai seluruh jadwal ada di kiri atas saat jadwal berjalan. Mengganti atau mengakhiri jadwal aktif membutuhkan konfirmasi.

Saat sesi berakhir, TimeFlow menampilkan nama sesi berikutnya dan memutar dering jika suara aktif. Gunakan **Tes suara** di halaman **Buat jadwal** untuk mendengarkan dering sesi. Di **Menu → Riwayat**, **Pakai lagi** memulai jadwal dari awal. Pilih **Edit durasi** untuk mengubah menit atau detik sebelum memulai salinan baru.

Riwayat mencatat sesi terjadwal yang selesai dan waktu aktivitas yang berlalu, termasuk ketika jadwal diakhiri lebih awal. Waktu jeda tidak dihitung sebagai waktu aktivitas. Statistik tidak mengukur perhatian atau kerja aktual.

Di **Pengaturan**, sesuaikan tampilan, bahasa, audio, dan layar. Di bagian **Data**, gunakan **Ekspor JSON** untuk membuat cadangan atau **Impor cadangan** untuk memeriksa ringkasan lalu mengganti data lokal. Cadangan mencakup pengaturan, template, draft, jadwal aktif dan riwayat.

| Tombol | Fungsi |
| --- | --- |
| F | Masuk atau keluar layar penuh |
| S | Buka editor jadwal |
| M | Aktifkan atau matikan suara |
| H | Lihat pintasan |
| Escape | Tutup dialog atau keluar dari fokus |

## Arsitektur

Next.js App Router menghasilkan halaman statis. React menjalankan logika interaktif di browser dengan TypeScript, Tailwind CSS dan ikon Lucide. Aplikasi tidak mengirim data aktivitas ke server.

- `app/` memuat halaman, metadata dan gaya responsif.
- `components/` berisi jam, editor, pustaka, riwayat, pengaturan dan dialog.
- `lib/timeflow.ts` mendefinisikan struktur data, validasi, interval waktu, jeda, dan riwayat. Posisi sesi memakai timestamp perangkat dan interval jeda yang tersimpan, sehingga durasi tidak bergantung pada jumlah tick browser.
- `lib/store.ts` menyimpan dokumen JSON berversi pada key `timeflow:workspace` dan menyinkronkan perubahan antartab melalui storage event. Pengaturan lama memperoleh nilai default untuk field baru. Impor menolak versi yang tidak dikenali.
- `lib/audio.ts` menghasilkan nada dengan Web Audio. Web Locks mengoordinasikan dering antartab bila tersedia. Identitas transisi terakhir disimpan secara lokal.
- `scripts/build-offline.mjs` membuat service worker berversi berdasarkan konten hasil build. Perubahan cache tidak menghapus data pengguna.
- `tests/` berisi pengujian waktu simulasi dan validasi.

## PWA dan instalasi

Gunakan HTTPS pada server produksi atau localhost untuk pengujian. Setelah build, buka aplikasi sekali saat online dan tunggu cache selesai. Pilih **Pengaturan → Layar → Instal TimeFlow**, atau gunakan menu browser. Di Safari iOS, gunakan Bagikan → Tambah ke Layar Utama. Service worker hanya didaftarkan pada build produksi.

## Uji perangkat

Di Safari pada iPhone dan Chrome pada Android, coba **Tes suara**, lalu jalankan jadwal pendek dengan dua aktivitas. Periksa dering dan pemberitahuan saat sesi berganti, masuk dan keluar **Mode fokus**, lalu pastikan hitung mundur tetap saat dijeda dan jam selesai bergeser setelah dilanjutkan. Ulangi dengan berpindah tab dan mengunci layar untuk mengetahui perilaku browser pada perangkat tersebut.

## Deployment ke Vercel

1. Simpan perubahan dalam commit lokal. Buat repositori GitHub, tambahkan remote yang sesuai, lalu push branch.
2. Di Vercel, pilih **Add New → Project**, lalu impor repositori GitHub tersebut.
3. Pilih preset **Next.js**, direktori proyek sebagai root, perintah build `npm run build`, dan direktori output `out` untuk ekspor statis. Tidak diperlukan variabel rahasia.
4. Deploy lalu periksa halaman utama dan cache offline di domain HTTPS yang diberikan.

## Batasan dan pemecahan masalah

- Data terikat pada browser, profil dan origin. Gunakan cadangan JSON untuk pindah perangkat atau domain. Mode privat, kuota penuh atau penghapusan data situs dapat memengaruhi penyimpanan.
- Aktifkan audio dengan tombol suara atau mulai jadwal melalui interaksi pengguna. Browser dapat menunda audio saat tab di latar belakang, layar terkunci atau perangkat tidur. Saat aplikasi ditutup tidak ada proses yang membunyikan dering. Saat kembali, jadwal langsung mengikuti waktu aktual.
- Bila fullscreen ditolak, TimeFlow menggunakan mode fokus dalam tab. Wake Lock bergantung pada dukungan sistem, visibilitas halaman dan daya perangkat.
- Untuk menguji offline, gunakan hasil build. Tunggu service worker aktif sebelum memutus jaringan. Jika ada masalah cache, muat ulang saat online. Menghapus data situs juga menghapus jadwal.
- Jika waktu salah, periksa jam dan zona waktu sistem. Saat data lokal tidak dapat disimpan, gunakan ekspor sebelum meninggalkan halaman.
