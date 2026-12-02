# scan_wifi

Aplikasi mobile Android pribadi berbasis **React Native Expo** (SDK 58) dengan navigasi **Expo Router**. Aplikasi dibangun sebagai development build dengan `expo-dev-client` dan dapat di-build menjadi APK melalui GitHub Actions (Gradle, tanpa EAS Build cloud).

## Teknologi yang digunakan

- **React Native Expo** (SDK 58) — klien mobile, Expo Router untuk navigasi berkas, `expo-dev-client` untuk build development.
- **React Native** 0.88.1, **React** 19.3.0, **TypeScript**.
- **GitHub Actions** — CI/CD untuk build APK Android (Gradle, tanpa EAS Build cloud).

## Struktur direktori

- `src/` — kode sumber aplikasi Expo Router (`src/app/` berisi layar dan tata letak).
- `assets/` — aset statis (ikon, gambar splash).
- `docs/` — dokumentasi, konfigurasi, dan skill (submodule `docs`).
- `scripts/` — skrip pembantu proyek (`reset-project.js`).
- `app.json` — konfigurasi aplikasi Expo.
- `package.json` — dependensi dan konfigurasi proyek.
- `package-lock.json` — lockfile dependensi.
- `tsconfig.json` — konfigurasi TypeScript.
- `eslint.config.js` — konfigurasi ESLint.
- `.nvmrc` — versi Node.js (22).
- `.github/workflows/` — workflow build APK Android via GitHub Actions (`android-debug.yml`, `release.yml`).

## Mulai

1. Install dependensi: `npm install`
2. Jalankan aplikasi: `npx expo start`
   - Android: `npm run android`
   - iOS: `npm run ios`
   - Web: `npm run web`
3. Lihat dokumentasi lengkap di folder `docs/`.

## Build APK (GitHub Actions)

Gunakan skrip `docs/script/build_apk` untuk memicu build melalui GitHub Actions lalu mengunduh artefak APK:

- Tanpa argumen: menu interaktif pilih Debug / Release / Keluar.
- `--debug`: build APK debug (workflow `android-debug.yml`).
- `--release`: build APK release dan upload ke GitHub Release (workflow `release.yml`).

Contoh:
```
docs/script/build_apk --debug
docs/script/build_apk --release
```

## Skrip yang tersedia

- `npm start` — jalankan development server Expo.
- `npm run android` — jalankan di Android.
- `npm run ios` — jalankan di iOS.
- `npm run web` — jalankan di web.
- `npm run reset-project` — reset project ke keadaan awal.
- `npm run lint` — jalankan ESLint.

## Lisensi

MIT (lihat file `LICENSE`).
