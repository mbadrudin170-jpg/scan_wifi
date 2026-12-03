/**
 * Menghasilkan sandi berdasarkan SSID.
 * SSID dengan panjang 1, 3, 4, 5, 6, atau 7 karakter akan ditambahi '1' hingga total 8 karakter.
 * SSID dengan panjang >= 8 karakter akan ditambahi '111'.
 * Jika SSID kurang dari 1 karakter atau panjangnya 2, sandi asli dikembalikan tanpa perubahan.
 */
export function buatSandiDariSsid(ssid: string): string[] {
  let daftar: string[] = [];
  const capitalize = (s: string): string => {
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  };
  const variants = [ssid, ssid.toUpperCase(), ssid.toLowerCase(), capitalize(ssid)];
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  for (const variant of variants) {
    for (const digit of digits) {
      if (variant.length === 1) {
        daftar.push(variant + digit.repeat(7));
      }
      if (variant.length === 2) {
        daftar.push(variant + digit.repeat(6));
      }
      if (variant.length === 3) {
        daftar.push(variant + digit.repeat(5));
      }
      if (variant.length === 4) {
        daftar.push(variant + digit.repeat(4));
      }
      if (variant.length === 5) {
        daftar.push(variant + digit.repeat(3));
      }
      if (variant.length === 6) {
        daftar.push(variant + digit.repeat(2));
      }
      if (variant.length === 7) {
        daftar.push(variant + digit);
      }
      if (variant.length >= 8) {
        daftar.push(variant + '111');
      }
    }
  }

  return Array.from(new Set(daftar));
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
export function validasiPanjangSandi(sandi: string, minimal: number = 8): boolean {
  const terlaluPendek = sandi.length >= minimal;
  return terlaluPendek;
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
    if (Array.isArray(value) && value.every((item): item is string => typeof item === 'string')) {
      return value;
    }
  } catch {}
  return [];
}
