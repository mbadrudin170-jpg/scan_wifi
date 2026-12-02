# APK Scope

Aplikasi Android pribadi untuk analisis APK mendalam yang dihosting sendiri (client-server). Klien mobile dibangun dengan **React Native Expo**, sedangkan backend menggunakan **FastAPI** dengan **MobSF**.

Proyek ini membantu menganalisis file APK dengan deteksi kode, keamanan, dan eksplorasi native. Semua analisis dijalankan secara terisolasi dengan batas resource karena APK merupakan input yang tidak tepercaya.

## Teknologi yang digunakan

- **React Native Expo** (SDK 58) — klien mobile, Expo Router untuk navigasi, `expo-dev-client` untuk build development.
- **FastAPI + MobSF** — backend analisis APK.
- **GitHub Actions** — CI/CD untuk build APK Android (Gradle, tanpa EAS Build cloud).

## Struktur singkat

- `src/` — kode sumber aplikasi Expo Router.
- `docs/` — dokumentasi, konfigurasi, dan skill (submodule).
- `app.json` — konfigurasi aplikasi Expo.
- `package.json` — dependensi dan konfigurasi proyek.
- `.nvmrc` — versi Node.js (22).
- `.github/workflows/` — workflow build APK Android via GitHub Actions.
- `docs/script/build_apk` — script pembantu untuk memicu dan mengunduh build APK.

## Mulai

1. Install dependensi: `npm install`
2. Jalankan aplikasi: `npx expo start`
3. Lihat dokumentasi lengkap di folder `docs/`.

## Build APK (GitHub Actions)

Gunakan script `docs/script/build_apk` untuk memicu build melalui GitHub Actions lalu mengunduh artefak APK:

- Tanpa argumen: menu interaktif pilih Debug / Release / Keluar.
- `--debug`: build APK debug (workflow `android-debug.yml`).
- `--release`: build APK release dan upload ke GitHub Release (workflow `release.yml`).

Contoh:
```
docs/script/build_apk --debug
docs/script/build_apk --release
```
