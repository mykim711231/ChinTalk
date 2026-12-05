// 1차: 사전 합성 mp3 (manifest 조회) / 2차: Web Speech 폴백 (§9.1)
import { useSettingsStore } from '../stores/useSettingsStore';
import { useOfflineStore } from '../stores/useOfflineStore';
import { cleanVoices, findVoice, pickAlternateVoice, pickVoice } from './voiceList';
const B = import.meta.env.BASE_URL;
// scripts/tts-texts.ts 의 normalizeTts 와 동일해야 한다
const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();

/** scripts/tts-texts.ts 의 zhSpeech 와 동일. 전화번호처럼 숫자 한자가 7개 이상 이어지면 1 은 yāo(幺)로 읽는다. 합성·기기 음성 모두 동일해야 한다 */
export const zhSpeech = (s: string) => s.replace(/[一二三四五六七八九零〇]{7,}/g, (m) => m.replace(/一/g, '幺'));

type Manifest = Record<string, string>;
let manifestP: Promise<Manifest> | null = null;
const loadManifest = (): Promise<Manifest> =>
  (manifestP ??= fetch(`${B}data/zh-tts-manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : ({} as Manifest)))
    .catch(() => ({} as Manifest)));

export const mp3Url = async (text: string): Promise<string | null> => {
  const f = (await loadManifest())[normalize(text)];
  return f ? `${B}tts/${f}` : null;
};

// ── B 화자 녹음 음원 (A와 다른 목소리) ──
let bManifestP: Promise<Manifest> | null = null;
const loadBManifest = (): Promise<Manifest> =>
  (bManifestP ??= fetch(`${B}data/zh-b-tts-manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : ({} as Manifest)))
    .catch(() => ({} as Manifest)));

export const bMp3Url = async (text: string): Promise<string | null> => {
  const f = (await loadBManifest())[normalize(text)];
  return f ? `${B}tts/${f}` : null;
};

/** B 화자(또는 세 번째 화자 C)는 A와 다른 음성/음원으로 재생한다. */
export const isSpeakerB = (speaker?: string) => speaker === 'B' || speaker === 'C';

// ── 한글 음성 (옵션): 본문 한글 번역을 사전 합성 mp3 로 재생 ──
/** scripts/tts-texts.ts 의 koSpeech 와 동일해야 한다 (괄호 보충설명은 읽지 않음) */
export const koSpeech = (s: string) => normalize(s.replace(/\([^)]*\)/g, ''));
let koManifestP: Promise<Manifest> | null = null;
const loadKoManifest = (): Promise<Manifest> =>
  (koManifestP ??= fetch(`${B}data/ko-tts-manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : ({} as Manifest)))
    .catch(() => ({} as Manifest)));
export const koMp3Url = async (text: string): Promise<string | null> => {
  const f = (await loadKoManifest())[koSpeech(text)];
  return f ? `${B}tts/${f}` : null;
};

let audio: HTMLAudioElement | null = null;
let settle: (() => void) | null = null; // 진행 중인 speakAsync 를 끝낸다
let speechRequest = 0;
export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** 이 기기에 해당 언어 음성이 있는지. 없으면 기기 음성 모드여도 녹음 음성으로 대신 재생한다. */
function hasDeviceVoice(voiceUri: string | null | undefined = null): boolean {
  if (!ttsSupported()) return false;
  return pickVoice(window.speechSynthesis.getVoices(), 'zh-CN', voiceUri ?? null) !== null;
}

export function stopSpeak() {
  speechRequest++;
  if (audio) { audio.pause(); audio = null; }
  if (ttsSupported()) window.speechSynthesis.cancel();
  const s = settle; settle = null; s?.();
}

function speakFallback(text: string, rate: number, done?: () => void, lang = 'zh-CN', voiceUri: string | null = null) {
  if (!ttsSupported()) {
    useOfflineStore.setState({ playbackError: '이 브라우저는 기기 음성을 지원하지 않아요. 녹음 음성을 선택해 주세요.' });
    return done?.();
  }
  const voice = pickVoice(window.speechSynthesis.getVoices(), lang, voiceUri) ?? undefined;
  const u = new SpeechSynthesisUtterance(lang.startsWith('zh') ? zhSpeech(text) : text);
  u.lang = voice ? voice.lang.replace('_', '-') : lang;
  if (voice) u.voice = voice;
  u.rate = rate;
  u.volume = useSettingsStore.getState().ttsVolume;
  let finished = false;
  let started = false;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (watchdog !== undefined) clearTimeout(watchdog);
    done?.();
  };
  u.onstart = () => { started = true; if (watchdog !== undefined) clearTimeout(watchdog); };
  u.onend = finish;
  u.onerror = finish;
  watchdog = setTimeout(() => { if (!started) finish(); }, 4000);
  window.speechSynthesis.speak(u);
}

/** 재생이 끝나거나(또는 stopSpeak 로 중단되면) resolve 된다. */
export async function speakAsync(
  text: string,
  rate: number = useSettingsStore.getState().ttsRate,
  lang: 'zh' | 'ko' = 'zh',
  voiceUriOverride: string | null = null,
  speaker?: string,
): Promise<void> {
  stopSpeak();
  useOfflineStore.setState({ playbackError: null });
  const request = speechRequest;
  const settingsNow = useSettingsStore.getState();
  const device = settingsNow.voiceMode === 'device' && (lang === 'ko' || hasDeviceVoice(voiceUriOverride ?? settingsNow.ttsVoiceUri));
  const url = device ? null : await (lang === 'ko'
    ? koMp3Url(text)
    : isSpeakerB(speaker)
      ? ((await bMp3Url(text)) ?? (await mp3Url(text)))
      : mp3Url(text));
  // 음원을 조회하는 동안 중단하거나 다른 재생을 시작했으면 이전 요청은 재생하지 않는다.
  if (request !== speechRequest) return;
  const fb = lang === 'ko' ? koSpeech(text) : text;
  const fl = lang === 'ko' ? 'ko-KR' : 'zh-CN';
  const voiceUri = voiceUriOverride ?? (lang === 'ko' ? useSettingsStore.getState().koVoiceUri : useSettingsStore.getState().ttsVoiceUri);
  return new Promise<void>((resolve) => {
    let finished = false;
    const finish = () => { if (!finished) { finished = true; if (settle === finish) settle = null; resolve(); } };
    settle = finish;
    const fallback = () => {
      if (!device && !navigator.onLine) {
        useOfflineStore.setState({ playbackError: '저장된 녹음 음원을 재생하지 못했어요. 연결 후 음원 저장 상태를 확인해 주세요.' });
        finish();
      } else speakFallback(fb, rate, finish, fl, voiceUri);
    };
    if (!url) return fallback();
    const a = new Audio(url);
    a.playbackRate = rate;
    a.volume = useSettingsStore.getState().ttsVolume;
    audio = a;
    a.onended = () => { if (audio === a) audio = null; finish(); };
    a.onerror = () => { if (audio === a) { audio = null; fallback(); } };
    a.play().catch(() => {
      if (audio === a && request === speechRequest) {
        audio = null;
        fallback();
      }
    });
  });
}

/** 화자에 맞춰 재생한다. 녹음은 B 음원, 기기는 분리 시 B 음성/단일 시 A 음성. */
export function speakLine(text: string, speaker?: string, rate = useSettingsStore.getState().ttsRate): Promise<void> {
  const s = useSettingsStore.getState();
  if (s.voiceMode !== 'device' || !s.deviceAB || !isSpeakerB(speaker)) {
    return speakAsync(text, rate, 'zh', null, speaker);
  }
  const voices = ttsSupported() ? window.speechSynthesis.getVoices() : [];
  const bUri = findVoice(cleanVoices(voices, 'zh-CN'), s.ttsVoiceUriB)?.voiceURI
    ?? pickAlternateVoice(voices, 'zh-CN', s.ttsVoiceUri)?.voiceURI
    ?? s.ttsVoiceUri;
  return speakAsync(text, rate, 'zh', bUri, speaker);
}

export function speakDialogueB(text: string, rate = useSettingsStore.getState().ttsRate): Promise<void> {
  return speakLine(text, 'B', rate);
}

/** 설정에서 한글 음성이 켜져 있으면 번역을 읽는다. 꺼져 있으면 즉시 반환 */
export async function speakKoIfOn(ko: string, rate?: number): Promise<void> {
  const settings = useSettingsStore.getState();
  if (!settings.koVoice || !koSpeech(ko)) return;
  await speakAsync(ko, rate ?? settings.koRate, 'ko');
}

/** 설정 화면 미리 듣기 — 한국어 뜻 읽기와 같은 음성 설정을 쓴다. */
export async function speakKorean(text: string, rate = useSettingsStore.getState().koRate): Promise<void> {
  await speakAsync(text, rate, 'ko');
}

export async function speak(text: string, rate: number = useSettingsStore.getState().ttsRate) {
  void speakAsync(text, rate);
}

// ── 편하게 듣기 전용: mp3 만 재생(Web Speech 폴백 금지, §6.8) ──
let passive: HTMLAudioElement | null = null;
export const getPassiveAudio = () => (passive ??= new Audio());
/** mp3 가 있으면 재생 후 true, 없으면 false (건너뛴다). 중단되면 true. */
let passiveRequest = 0;
export async function playPassive(text: string, rate: number, lang: 'zh' | 'ko' = 'zh', speaker?: string): Promise<boolean> {
  if (document.hidden) return false;
  const request = ++passiveRequest;
  if (useSettingsStore.getState().voiceMode === 'device') {
    if (lang === 'ko') await speakAsync(text, rate, 'ko');
    else await speakLine(text, speaker, rate);
    return !useOfflineStore.getState().playbackError;
  }
  const url = await (lang === 'ko'
    ? koMp3Url(text)
    : isSpeakerB(speaker)
      ? ((await bMp3Url(text)) ?? (await mp3Url(text)))
      : mp3Url(text));
  if (request !== passiveRequest || document.hidden || !url) return false;
  const a = getPassiveAudio();
  return new Promise<boolean>((resolve) => {
    a.onended = () => resolve(true);
    a.onerror = () => resolve(false);
    a.src = url;
    a.playbackRate = rate;
    a.volume = useSettingsStore.getState().ttsVolume;
    a.play().catch(() => resolve(false));
    stopCurrent = () => resolve(true);
  });
}
let stopCurrent: (() => void) | null = null;
export function stopPassive() {
  passiveRequest++;
  stopSpeak();
  const a = passive;
  if (a) { a.onended = null; a.onerror = null; a.pause(); }
  const s = stopCurrent; stopCurrent = null; s?.();
}

// 앱이 백그라운드로 가거나 닫히면 TTS와 편하게 듣기 오디오를 즉시 멈춘다.
// 모바일 PWA는 백그라운드에서도 페이지가 살아 있어 재생이 남을 수 있다.
if (typeof document !== 'undefined') {
  const stopOnHide = () => {
    if (document.visibilityState === 'hidden') stopPassive();
  };
  document.addEventListener('visibilitychange', stopOnHide);
  window.addEventListener('pagehide', stopPassive);
}
