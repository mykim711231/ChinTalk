type SeriesApp = {
  name: string;
  langKo: string;
  standard: string;
  reading: string;
  ttsLocale: string;
  windowsLang: string;
};

const CLASSIC_APPS: readonly SeriesApp[] = [
  {
    name: 'ChinSpeak', langKo: '중국어',
    standard: '본토 보통화', reading: '병음·성조', ttsLocale: 'zh-CN', windowsLang: '중국어 간체(중국)',
  },
  {
    name: 'EngSpeak', langKo: '영어',
    standard: '미국 영어', reading: 'IPA', ttsLocale: 'en-US', windowsLang: '영어(미국)',
  },
  {
    name: 'JapanSpeak', langKo: '일본어',
    standard: '표준 일본어', reading: '가나·요미가나', ttsLocale: 'ja-JP', windowsLang: '일본어(일본)',
  },
];

const SPEAK_APPS: readonly SeriesApp[] = [
  {
    name: 'SpeakArabic', langKo: '아랍어',
    standard: '현대 표준 아랍어(MSA)', reading: '하라카트·로마자', ttsLocale: 'ar-SA', windowsLang: '아랍어(사우디아라비아)',
  },
  {
    name: 'SpeakChinese', langKo: '중국어',
    standard: '본토 보통화', reading: '병음·성조', ttsLocale: 'zh-CN', windowsLang: '중국어 간체(중국)',
  },
  {
    name: 'SpeakEnglish', langKo: '영어',
    standard: '미국 영어', reading: 'IPA', ttsLocale: 'en-US', windowsLang: '영어(미국)',
  },
  {
    name: 'SpeakFrench', langKo: '프랑스어',
    standard: '프랑스 표준 프랑스어', reading: 'IPA', ttsLocale: 'fr-FR', windowsLang: '프랑스어(프랑스)',
  },
  {
    name: 'SpeakGerman', langKo: '독일어',
    standard: '독일 표준 독일어', reading: 'IPA', ttsLocale: 'de-DE', windowsLang: '독일어(독일)',
  },
  {
    name: 'SpeakIndonesian', langKo: '인도네시아어',
    standard: '표준 인도네시아어', reading: 'IPA', ttsLocale: 'id-ID', windowsLang: '인도네시아어(인도네시아)',
  },
  {
    name: 'SpeakJapanese', langKo: '일본어',
    standard: '표준 일본어', reading: '히라가나 읽기', ttsLocale: 'ja-JP', windowsLang: '일본어(일본)',
  },
  {
    name: 'SpeakRussian', langKo: '러시아어',
    standard: '표준 러시아어', reading: '강세·IPA', ttsLocale: 'ru-RU', windowsLang: '러시아어(러시아)',
  },
  {
    name: 'SpeakSpanish', langKo: '스페인어',
    standard: '중립 라틴아메리카 스페인어', reading: '강세·IPA', ttsLocale: 'es-419 우선, 없으면 es-MX', windowsLang: '스페인어(멕시코)',
  },
  {
    name: 'SpeakThai', langKo: '태국어',
    standard: '방콕 기준 표준 태국어', reading: '로마자·성조', ttsLocale: 'th-TH', windowsLang: '태국어(태국)',
  },
  {
    name: 'SpeakVietnamese', langKo: '베트남어',
    standard: '하노이 기준 표준 베트남어', reading: '성조·IPA', ttsLocale: 'vi-VN', windowsLang: '베트남어(베트남)',
  },
];

// 클래식 목록은 JapanSpeak, 언어별 목록은 SpeakJapanese의 앱 구성을 따른다.
export const SERIES_GROUPS = [
  { id: 'classic', title: 'Speak 클래식 시리즈', apps: CLASSIC_APPS },
  { id: 'speak', title: 'Speak 시리즈', apps: SPEAK_APPS },
] as const;

const seriesId = (app: SeriesApp) => app.name.toLowerCase();
export const seriesUrl = (app: SeriesApp) => `https://mykim711231.github.io/${app.name}/`;
export const seriesIconUrl = (app: SeriesApp) => `${import.meta.env.BASE_URL}series/${seriesId(app)}.png`;

export function seemsInstalled(app: SeriesApp): boolean {
  try { return localStorage.getItem(`speak-series-installed-${seriesId(app)}`) === '1'; } catch { return false; }
}

export type { SeriesApp };
