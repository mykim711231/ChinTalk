import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { StudySource } from '../types/lesson';

export type FontSize = 'md' | 'lg' | 'xl';
export type BlueLight = 0 | 1 | 2 | 3;
export const THEMES = ['light', 'sepia', 'dark', 'system'] as const;
export type Theme = typeof THEMES[number];
type Level = 1 | 2 | 3 | 4;
type ToggleKey = 'showZh' | 'showPinyin' | 'showWordPinyin' | 'fadePinyin' | 'showKo';

type S = {
  showZh: boolean;
  showPinyin: boolean;
  showWordPinyin: boolean;
  fadePinyin: boolean;
  showKo: boolean;
  fontSize: FontSize;
  theme: Theme;
  ttsVolume: number;
  wifiOnlyDownloads: boolean;
  blueLight: BlueLight;
  ttsRate: number;
  voiceMode: 'device' | 'recorded';
  deviceAB: boolean;
  ttsVoiceUri: string | null;
  ttsVoiceUriB: string | null;
  setVoiceMode: (mode: 'device' | 'recorded') => void;
  setDeviceAB: (v: boolean) => void;
  setTtsVoiceUri: (uri: string | null) => void;
  setTtsVoiceUriB: (uri: string | null) => void;
  level: Level;
  onboarded: boolean;
  studySource: StudySource;
  setStudySource: (source: StudySource) => void;
  passiveLock: boolean;
  setPassiveLock: (enabled: boolean) => void;
  passiveChunk: boolean;
  setPassiveChunk: (enabled: boolean) => void;
  autoLevelRate: boolean;
  setAutoLevelRate: (enabled: boolean) => void;
  /** 녹음 음성 모드에서 전체 음원을 자동 저장하고 중단된 다운로드를 이어받는다. */
  autoDownload: boolean;
  setAutoDownload: (v: boolean) => void;
  lessonKoVoice: boolean;
  setLessonKoVoice: (v: boolean) => void;
  /** 데일리·편하게 듣기·마스터리에서 중국어 뒤에 한글 번역을 읽어 줌 */
  koVoice: boolean;
  koRate: number;
  koVoiceUri: string | null;
  /** 원문과 한국어 뜻을 읽는 순서. after: 원문 → 한국어, before: 한국어 → 원문 */
  setKoVoice: (v: boolean) => void;
  setKoRate: (v: number) => void;
  setKoVoiceUri: (v: string | null) => void;
  flashcardAutoPlay: boolean;
  setFlashcardAutoPlay: (v: boolean) => void;
  /** 설치 안내 "다시 보지 않기"/닫은 시각(ms), 7일 후 재표시 */
  installDismissedAt: number;
  setOnboarded: (v: boolean) => void;
  dismissInstall: () => void;
  toggle: (k: ToggleKey) => void;
  setLevel: (l: Level) => void;
  setFontSize: (f: FontSize) => void;
  setTheme: (t: Theme) => void;
  setTtsVolume: (v: number) => void;
  setWifiOnlyDownloads: (v: boolean) => void;
  setBlueLight: (b: BlueLight) => void;
  setTtsRate: (r: number) => void;
  resetSettings: () => void;
};

const defaults = {
  showZh: true,
  showPinyin: true,
  showWordPinyin: true,
  fadePinyin: false,
  showKo: true,
  fontSize: 'md',
  theme: 'light',
  ttsVolume: 1,
  wifiOnlyDownloads: false,
  blueLight: 0,
  ttsRate: 1,
  voiceMode: 'device',
  deviceAB: true,
  ttsVoiceUri: null,
  ttsVoiceUriB: null,
  level: 1,
  onboarded: false,
  studySource: 'text',
  passiveLock: false,
  passiveChunk: false,
  autoLevelRate: true,
  autoDownload: true,
  lessonKoVoice: true,
  koVoice: true,
  koRate: 1,
  koVoiceUri: null,
  flashcardAutoPlay: true,
  installDismissedAt: 0,
} as const;

export const useSettingsStore = create<S>()(
  persist(
    (set) => ({
      ...defaults,
      setVoiceMode: (voiceMode) => set({ voiceMode }),
      setDeviceAB: (deviceAB) => set({ deviceAB }),
      setTtsVoiceUri: (ttsVoiceUri) => set({ ttsVoiceUri }),
      setTtsVoiceUriB: (ttsVoiceUriB) => set({ ttsVoiceUriB }),
      setStudySource: (studySource) => set({ studySource }),
      setPassiveLock: (passiveLock) => set({ passiveLock }),
      setPassiveChunk: (passiveChunk) => set({ passiveChunk }),
      setAutoLevelRate: (autoLevelRate) => set({ autoLevelRate }),
      setAutoDownload: (autoDownload) => set({ autoDownload }),
      setLessonKoVoice: (lessonKoVoice) => set({ lessonKoVoice }),
      setKoVoice: (koVoice) => set({ koVoice }),
      setKoRate: (koRate) => set({ koRate }),
      setKoVoiceUri: (koVoiceUri) => set({ koVoiceUri }),
      setFlashcardAutoPlay: (flashcardAutoPlay) => set({ flashcardAutoPlay }),
      setOnboarded: (onboarded) => set({ onboarded }),
      dismissInstall: () => set({ installDismissedAt: Date.now() }),
      toggle: (k) => set((s) => ({ [k]: !s[k] }) as Partial<S>),
      setLevel: (level) => set({ level }),
      setFontSize: (fontSize) => set({ fontSize }),
      setTheme: (theme) => set({ theme }),
      setTtsVolume: (ttsVolume) => set({ ttsVolume }),
      setWifiOnlyDownloads: (wifiOnlyDownloads) => set({ wifiOnlyDownloads }),
      setBlueLight: (blueLight) => set({ blueLight }),
      setTtsRate: (ttsRate) => set({ ttsRate }),
      resetSettings: () => set(({ onboarded, installDismissedAt, autoDownload }) => ({
        ...defaults, onboarded, installDismissedAt, autoDownload,
      })),
    }),
    {
      name: 'chintalk-settings',
      version: 8,
      // 이전 단어/구/절 선택은 표시 여부만 유지한다. 나머지 사용자 설정은 보존한다.
      migrate: (old) => {
        const o = (old ?? {}) as Record<string, unknown>;
        const { large, showBreaks, breakLevel, showMeaningUnits, koOrder, ...rest } = o;
        return {
          ...rest,
          fontSize: rest.fontSize ?? (large ? 'lg' : 'md'),
          deviceAB: rest.deviceAB ?? true,
          ttsVoiceUriB: rest.ttsVoiceUriB ?? null,
          showWordPinyin: rest.showWordPinyin ?? rest.showPinyin ?? true,
        } as unknown as S;
      },
    },
  ),
);
