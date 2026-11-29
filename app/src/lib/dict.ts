// 단어장(word-dict.json): 교재 '단어'·'관련 어휘'와 공통 사전 md(Doc/Dictionary/dict-*.md)에서 생성.
// 글자를 탭하면 그 글자를 포함한 가장 긴 단어를 찾는다. 예문은 표시하지 않는다.
export type RelatedWord = { zh: string; pinyin: string; ko: string };
export type DictEntry = {
  p: string; pos?: string; ko: string; h?: string;
  l: string; senses?: string[];
  readingKind?: 'ipa' | 'pinyin' | 'furigana';
  related?: RelatedWord[];
};
export type SenseView = { korean: string };
const glossParts = (value: string) => value.split(/[,、，]/).map((part) => part.trim()).filter(Boolean);
const compareGloss = (value: string) =>
  value
    .replace(/^\s*\[[^\]]+\]\s*/, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[/·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
export function senseViews(entry: DictEntry): SenseView[] {
  const explicit = (entry.senses ?? []).map((sense) => sense.trim()).filter(Boolean);
  const primary = entry.ko?.trim() || explicit.shift() || '';
  if (!primary) return [];
  const primaryNorm = compareGloss(primary);
  const primaryParts = new Set(glossParts(primaryNorm));
  const others = explicit.filter((sense, index) => {
    const norm = compareGloss(sense);
    if (!norm || norm === primaryNorm) return false;
    const parts = glossParts(norm);
    if (parts.length && parts.every((part) => primaryParts.has(part))) return false;
    // 뜻이 대표 뜻을 포함하는 상위 표현이면 중복으로 본다 (예: 대표 "어느" vs "어느, 어디").
    if (primaryParts.size && [...primaryParts].every((part) => parts.includes(part))) return false;
    return explicit.indexOf(sense) === index;
  });
  return [{ korean: primary }, ...others.map((korean) => ({ korean }))];
}
/** 읽기 표기 언어: 영어 IPA, 중국어 병음, 일본어 요미가나 */
export const readingLang = (entry: DictEntry) =>
  entry.readingKind === 'ipa' ? 'en-Latn' : entry.readingKind === 'furigana' ? 'ja' : 'zh-Latn-pinyin';
const B = import.meta.env.BASE_URL;
let dictP: Promise<Record<string, DictEntry>> | null = null;
export const loadDict = (): Promise<Record<string, DictEntry>> =>
  (dictP ??= fetch(`${B}data/word-dict.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, DictEntry>>) : {}))
    .catch(() => ({} as Record<string, DictEntry>)));

export type Hit = { word: string; entry: DictEntry };
/** sentence 의 idx 번째 글자를 포함하는 단어들을 긴 것부터 반환 */
export async function lookup(sentence: string, idx: number): Promise<Hit[]> {
  const d = await loadDict();
  const chars = [...sentence];
  const hits: Hit[] = [];
  const seen = new Set<string>();
  for (let len = Math.min(8, chars.length); len >= 1; len--) {
    for (let s = Math.max(0, idx - len + 1); s <= idx && s + len <= chars.length; s++) {
      const w = chars.slice(s, s + len).join('');
      if (d[w] && !seen.has(w)) { seen.add(w); hits.push({ word: w, entry: d[w] }); }
    }
  }
  return hits;
}
