import * as SecureStore from 'expo-secure-store';

import { parseStringArray } from '../pembuat-sandi';

import {
  CANDIDATE_SSIDS_KEY,
  GLOBAL_CANDIDATES_KEY,
  candidatesKey,
  failedKey,
} from './keys';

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

export async function addGlobalCandidatePassword(password: string) {
  const existing = await getGlobalCandidatePasswords();
  if (!existing.includes(password)) {
    const updated = [password, ...existing];
    await saveGlobalCandidatePasswords(updated);
  }
}

export async function removeGlobalCandidatePassword(password: string) {
  const existing = await getGlobalCandidatePasswords();
  const updated = existing.filter((p) => p !== password);
  await saveGlobalCandidatePasswords(updated);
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

export async function addCandidatePassword(ssid: string, password: string) {
  const existing = await getCandidatePasswords(ssid);
  if (!existing.includes(password)) {
    const updated = [password, ...existing];
    await saveCandidatePasswords(ssid, updated);
  }
}

export async function removeCandidatePassword(ssid: string, password: string) {
  const existing = await getCandidatePasswords(ssid);
  const updated = existing.filter((p) => p !== password);
  await saveCandidatePasswords(ssid, updated);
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

export async function saveFailedPasswords(ssid: string, passwords: string[]) {
  await SecureStore.setItemAsync(failedKey(ssid), JSON.stringify(passwords));
}

export async function getFailedPasswords(ssid: string): Promise<string[]> {
  const raw = await SecureStore.getItemAsync(failedKey(ssid));
  if (!raw) return [];
  try {
    return parseStringArray(raw);
  } catch {
    return [];
  }
}

export async function addFailedPassword(ssid: string, password: string) {
  const existing = await getFailedPasswords(ssid);
  if (!existing.includes(password)) {
    await saveFailedPasswords(ssid, [password, ...existing]);
  }
}

export async function removeFailedPassword(ssid: string, password: string) {
  const existing = await getFailedPasswords(ssid);
  await saveFailedPasswords(
    ssid,
    existing.filter((p) => p !== password)
  );
}
