import { audioStore, audioStoreSupported } from './audioStore';
import { useFlashcardStore } from '../stores/useFlashcardStore';
import { useHighlightStore } from '../stores/useHighlightStore';
import { useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';

export type StorageInfo = { usageMB: number; quotaMB: number; percent: number; audioMB: number; audioPercent: number; supported: boolean };

export async function getStorageInfo(): Promise<StorageInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate)
    return { usageMB: 0, quotaMB: 0, percent: 0, audioMB: 0, audioPercent: 0, supported: false };
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  const audio = Math.min(usage, audioStoreSupported() ? await audioStore.bytes().catch(() => 0) : 0);
  return {
    usageMB: +(usage / 1048576).toFixed(2),
    quotaMB: +(quota / 1048576).toFixed(1),
    percent: quota > 0 ? +((usage / quota) * 100).toFixed(2) : 0,
    audioMB: +(audio / 1048576).toFixed(2),
    audioPercent: quota > 0 ? +((audio / quota) * 100).toFixed(2) : 0,
    supported: true,
  };
}

/** ChinTalk MP3만 지운다. */
export async function clearDownloadedAudio(): Promise<void> {
  if (audioStoreSupported()) await audioStore.clear();
  if (typeof caches === 'undefined') return;
  const prefix = new URL(`${import.meta.env.BASE_URL}tts/`, location.origin).href;
  const names = await caches.keys();
  for (const name of names) {
    const cache = await caches.open(name);
    const requests = (await cache.keys()).filter((request) => request.url.startsWith(prefix));
    await Promise.all(requests.map((request) => cache.delete(request)));
  }
}

const KEYS = ['chintalk-settings', 'chintalk-progress', 'chintalk-highlight', 'chintalk-review', 'chintalk-flashcards'];
export type Backup = { app: 'chintalk'; version: 1; exportedAt: string; data: Record<string, string> };

export function exportBackup(): Backup {
  const data: Record<string, string> = {};
  for (const k of KEYS) {
    const v = localStorage.getItem(k);
    if (v != null) data[k] = v;
  }
  return { app: 'chintalk', version: 1, exportedAt: new Date().toISOString(), data };
}

export function importBackup(b: Backup): number {
  if (b?.app !== 'chintalk' || typeof b.data !== 'object') throw new Error('ChinTalk 백업 파일이 아닙니다.');
  let n = 0;
  for (const k of KEYS) {
    if (typeof b.data[k] === 'string') {
      localStorage.setItem(k, b.data[k]);
      n++;
    }
  }
  return n;
}

export function resetStudyRecords() {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  useHighlightStore.setState(useHighlightStore.getInitialState(), true);
  useReviewStore.setState(useReviewStore.getInitialState(), true);
  useFlashcardStore.setState(useFlashcardStore.getInitialState(), true);
}
