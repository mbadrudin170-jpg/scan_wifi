export const PASSWORD_KEY_PREFIX = 'wifi_password_';
export const CANDIDATES_KEY_PREFIX = 'wifi_candidates_';
export const GLOBAL_CANDIDATES_KEY = 'wifi_candidates_global';
export const FAILED_KEY_PREFIX = 'wifi_failed_';
export const CANDIDATE_SSIDS_KEY = 'wifi_candidate_ssids';

/**
 * SecureStore hanya menerima key yang berisi karakter alfanumerik, ".", "-", dan "_".
 * SSID/BSSID dapat mengandung karakter lain (spasi, titik dua, unicode), sehingga
 * bagian key perlu disanitasi agar tidak memicu "Invalid key provided to SecureStore".
 */
function sanitizeKeyPart(value: string): string {
  const sanitized = value.replace(/[^a-zA-Z0-9._-]/g, '_');
  return sanitized.length > 0 ? sanitized : '_';
}

export function passwordKey(ssid: string) {
  return PASSWORD_KEY_PREFIX + sanitizeKeyPart(ssid);
}

export function candidatesKey(ssid: string) {
  return CANDIDATES_KEY_PREFIX + sanitizeKeyPart(ssid);
}

export function failedKey(ssid: string) {
  return FAILED_KEY_PREFIX + sanitizeKeyPart(ssid);
}
