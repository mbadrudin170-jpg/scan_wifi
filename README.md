# scan_wifi

Aplikasi Android pribadi untuk pemindaian jaringan Wi-Fi lokal. Proyek menggunakan **React Native**, **Expo SDK 58**, **Expo Router**, dan **TypeScript**, dengan integrasi native Android melalui Expo Local Module berbasis Kotlin.

APK Android dibangun melalui **GitHub Actions + Gradle**. Proyek ini tidak menggunakan EAS Build cloud.

## Teknologi

- Expo SDK 58 dan React Native 0.88.1.
- React 19.3.0 dan TypeScript 6.
- Expo Router untuk navigasi.
- Zustand untuk state management.
- Expo Local Module dan Kotlin untuk integrasi native Android.
- Node.js 22; versi ditentukan melalui `.nvmrc`.
- npm dengan `package-lock.json` sebagai lockfile.

## Struktur utama

| Path | Keterangan |
| --- | --- |
| `src/` | Source code aplikasi dan routing Expo Router. |
| `modules/wifi-scanner/` | Modul native Android untuk fitur pemindaian Wi-Fi. |
| `assets/` | Ikon, gambar, dan aset aplikasi. |
| `docs/` | Submodule dokumentasi, aturan AI, skill, command, dan skrip workspace. |
| `scripts/` | Skrip proyek, termasuk reset project. |
| `.github/workflows/` | Workflow pemeriksaan kualitas dan build APK. |
| `app.json` | Konfigurasi Expo dan Android. |
| `package.json` | Dependency dan perintah npm. |
| `eslint.config.js` | Symlink konfigurasi ESLint dari dokumentasi bersama. |
| `.nvmrc` | Versi Node.js yang digunakan CI. |

## Menyiapkan lingkungan pengembangan

Pastikan Node.js versi 22 tersedia, kemudian jalankan:

```bash
npm ci
npx expo start
```

Jalankan aplikasi pada perangkat Android menggunakan development build yang sesuai dengan native module proyek. Perubahan pada kode Kotlin atau konfigurasi native memerlukan APK development baru agar masuk ke binary aplikasi.

> Proyek ini menggunakan native Android module. Expo Go tidak memuat modul native lokal proyek.

## Pemeriksaan kualitas kode

Pemeriksaan dapat dijalankan secara terpisah:

```bash
npx eslint .
npx tsc --noEmit
```

Workflow [Lint dan Analisis Statis](.github/workflows/lint.yml) menjalankan lima job independen:

1. **ESLint** — pemeriksaan aturan JavaScript/TypeScript.
2. **TypeScript** — pemeriksaan tipe tanpa menghasilkan file output.
3. **Android Lint** — generate proyek Android melalui Expo Prebuild, lalu menjalankan `:app:lintDebug`.
4. **Kotlin Compile** — memeriksa kompilasi Kotlin melalui Gradle.
5. **Detekt dan ktlint** — analisis statis dan format source Kotlin pada modul Wi-Fi.

Job dibuat terpisah agar kegagalan satu pemeriksaan tidak menghalangi pemeriksaan lainnya. Setiap job berjalan pada runner sendiri sehingga tahap persiapan dapat berulang.

## Build APK Android

Build dilakukan melalui GitHub Actions, bukan build lokal.

- [Build APK Debug](.github/workflows/android-debug.yml) — dipicu manual melalui `workflow_dispatch`; menghasilkan APK debug untuk ABI `arm64-v8a`.
- [Release APK](.github/workflows/release.yml) — berjalan ketika GitHub Release diterbitkan atau dipicu manual; menghasilkan APK release untuk ABI `arm64-v8a` dan mengunggahnya ke GitHub Release.

Untuk memulai build, buka tab **Actions** di repository, pilih workflow yang sesuai, lalu jalankan secara manual. Unduh APK dari artefak workflow atau halaman GitHub Release sesuai jenis build.

## Dokumentasi dan aturan kerja

Repository [docs](https://github.com/mbadrudin170-jpg/docs) dipasang sebagai submodule pada folder `docs/`. Gunakan dokumentasi tersebut untuk aturan AI/Kilo Code, skill, command, dan skrip yang dipakai lintas proyek.

Sebelum mengubah source code, ikuti instruksi `AGENTS.md`, aturan pada `.agents/rules/`, memori proyek, dan skill yang relevan.

## Lisensi

MIT. Lihat file [LICENSE](LICENSE).
