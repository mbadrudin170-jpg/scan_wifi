/**
 * Menghasilkan sandi berdasarkan SSID.
 * Jika SSID tepat 4 karakter, tambahkan angka '1' hingga total 8 karakter.
 */
export function buatSandiDariSsid(ssid: string, sandiAsli: string): string {
  if (ssid.length === 4) {
    return ssid + '1'.repeat(8 - ssid.length); // mis. "wifi" -> "wifi1111"
  }
  if (ssid.length === 5) {
    return ssid + '1'.repeat(8 - ssid.length); // mis. "wifi" -> "wifi1111"
  }
  if (ssid.length === 6) {
    return ssid + '1'.repeat(8 - ssid.length); // mis. "wifi" -> "wifi1111"
  }
  if (ssid.length >= 8) {
    return ssid + '1'.repeat(11 - ssid.length); // mis. "wifi" -> "wifi1111"
  }

  return sandiAsli;
}

/**
 * Memproses array sandi berdasarkan SSID.
 */
export function prosesDaftarSandi(ssid: string, daftarSandi: string[]): string[] {
  return daftarSandi.map((sandi) => buatSandiDariSsid(ssid, sandi));
}

/**
 * Memvalidasi panjang sandi minimal 8 karakter.
 */
export function validasiPanjangSandi(
  daftarSandi: string[],
  minimal: number = 8
): { valid: boolean; terlaluPendek: string[] } {
  const terlaluPendek = daftarSandi.filter((sandi) => sandi.length < minimal);
  return {
    valid: terlaluPendek.length === 0,
    terlaluPendek,
  };
}
/**
 * Filter sandi yang panjangnya minimal 8 karakter.
 * Sandi yang lebih pendek akan dibuang, tidak menghentikan proses.
 */
export function filterSandiMinPanjang(daftarSandi: string[], minimal: number = 8): string[] {
  return daftarSandi.filter((sandi) => sandi.length >= minimal);
}
