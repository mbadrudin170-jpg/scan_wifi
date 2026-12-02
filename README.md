# APK Scope

Aplikasi Android pribadi untuk analisis APK mendalam yang dihosting sendiri (client-server). Klien mobile dibangun dengan **React Native Expo**, sedangkan backend menggunakan **FastAPI** dengan **MobSF**.

Proyek ini membantu menganalisis file APK dengan deteksi kode, keamanan, dan eksplorasi native. Semua analisis dijalankan secara terisolasi dengan batas resource karena APK merupakan input yang tidak tepercaya.

## Struktur singkat

- `src/` — kode sumber aplikasi Expo Router
- `docs/` — dokumentasi, konfigurasi, dan skill (submodule)
- `android/` — konfigurasi build Android
- `app.json` — konfigurasi aplikasi Expo
- `package.json` — dependensi dan konfigurasi proyek

## Mulai

1. Install dependensi: `npm install`
2. Jalankan aplikasi: `npx expo start`
3. Lihat dokumentasi lengkap di folder `docs/`.
