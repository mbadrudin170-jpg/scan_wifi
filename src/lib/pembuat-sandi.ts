/**
 * Menghasilkan sandi berdasarkan SSID.
 * SSID dengan panjang 1, 3, 4, 5, 6, atau 7 karakter akan ditambahi '1' hingga total 8 karakter.
 * SSID dengan panjang >= 8 karakter akan ditambahi '111'.
 * Jika SSID kurang dari 1 karakter atau panjangnya 2, sandi asli dikembalikan tanpa perubahan.
 */
export function buatSandiDariSsid(ssid: string): string[] {
  let daftar: string[] = [];

  if (ssid.length === 1) {
    daftar.push(ssid + '1'.repeat(7));
  }
  if (ssid.length === 3) {
    daftar.push(ssid + '1'.repeat(5));
  }
  if (ssid.length === 4) {
    daftar.push(ssid + '1'.repeat(4));
  }
  if (ssid.length === 5) {
    daftar.push(ssid + '1'.repeat(3));
  }
  if (ssid.length === 6) {
    daftar.push(ssid + '1'.repeat(2));
  }
  if (ssid.length === 7) {
    daftar.push(ssid + '1');
  }
  if (ssid.length >= 8) {
    daftar.push(ssid + '111');
  }

  return daftar;
}

/**
 * Memproses array sandi berdasarkan SSID.
 */
export function prosesDaftarSandi(ssid: string): string[] {
  return buatSandiDariSsid(ssid);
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

export function parseStringArray(json: string | null): string[] {
  if (!json) return [];
  try {
    const value: unknown = JSON.parse(json);
    if (
      Array.isArray(value) &&
      value.every((item): item is string => typeof item === 'string')
    ) {
      return value;
    }
  } catch {}
  return [];
}
