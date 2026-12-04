export const PASSWORD_KEY_PREFIX = 'wifi_password_';
export const CANDIDATES_KEY_PREFIX = 'wifi_candidates_';
export const GLOBAL_CANDIDATES_KEY = 'wifi_candidates_global';
export const FAILED_KEY_PREFIX = 'wifi_failed_';
export const CANDIDATE_SSIDS_KEY = 'wifi_candidate_ssids';

export function passwordKey(ssid: string) {
  return PASSWORD_KEY_PREFIX + ssid;
}

export function candidatesKey(ssid: string) {
  return CANDIDATES_KEY_PREFIX + ssid;
}

export function failedKey(ssid: string) {
  return FAILED_KEY_PREFIX + ssid;
}
