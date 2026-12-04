import * as SecureStore from 'expo-secure-store';
import { parseStringArray } from '../pembuat-sandi';
import { GLOBAL_CANDIDATES_KEY, candidatesKey } from './keys';
const CANDIDATE_SSIDS_KEY = 'wifi_candidate_ssids';
export async function saveGlobalCandidatePasswords(passwords: string[]) {
  await SecureStore.setItemAsync(GLOBAL_CANDIDATES_KEY, JSON.stringify(passwords));
}

export async function getGlobalCandidatePasswords(): Promise<string[]> {
  const raw = await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY);
  if (!raw) return [];
  try {
    return parseStringArray(raw);
  } catch {
    return [];
  }
}

export async function saveCandidatePasswords(ssid: string, passwords: string[]) {
  await SecureStore.setItemAsync(candidatesKey(ssid), JSON.stringify(passwords));
}

export async function getCandidatePasswords(ssid: string): Promise<string[]> {
  const raw = await SecureStore.getItemAsync(candidatesKey(ssid));
  if (!raw) return [];
  try {
    return parseStringArray(raw);
  } catch {
    return [];
  }
}
export async function saveCandidateSsid(ssid: string) {
  const existing = await getAllCandidateSsids();
  if (!existing.includes(ssid)) {
    const updated = [...existing, ssid];
    await SecureStore.setItemAsync(CANDIDATE_SSIDS_KEY, JSON.stringify(updated));
  }
}

export async function getAllCandidateSsids(): Promise<string[]> {
  const raw = await SecureStore.getItemAsync(CANDIDATE_SSIDS_KEY);
  if (!raw) return [];
  try {
    return parseStringArray(raw);
  } catch {
    return [];
  }
}
