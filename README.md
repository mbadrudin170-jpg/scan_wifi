# APK Scope

Aplikasi Android pribadi untuk analisis APK mendalam (client-server self-hosted), dibangun dengan Flutter. Backend menggunakan FastAPI + MobSF, sedangkan klien mobile dibangun dengan Flutter.

Proyek ini membantu menganalisis file APK dengan deteksi kode, keamanan, dan eksplorasi native. Semua analisis dijalankan secara terisolasi dengan batas resource karena APK merupakan input yang tidak tepercaya.

## Struktur singkat

- `src/` — kode sumber aplikasi Flutter
- `docs/` — dokumentasi, konfigurasi, dan skill (submodule)
- `android/` — konfigurasi build Android
- `pubspec.yaml` — dependensi dan konfigurasi Flutter

## Mulai

1. Install dependensi: `flutter pub get`
2. Jalankan aplikasi: `flutter run`
3. Lihat dokumentasi lengkap di folder `docs/`.
