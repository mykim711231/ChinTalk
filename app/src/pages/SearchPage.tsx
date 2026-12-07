import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { loadDict, senseViews, type DictEntry } from '../lib/dict';
import { loadMeta } from '../lib/contentLoader';
import type { LessonMeta } from '../types/lesson';

type Result = { word: string; entry: DictEntry; score: number };
const SUGGESTIONS = ['你好', '谢谢', '多少钱', '감사', '예약'];
const PAGE_SIZE = 30;
const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase().trim();

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [input, setInput] = useState(query);
  const [dict, setDict] = useState<Record<string, DictEntry> | null>(null);
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => { setInput(query); setLimit(PAGE_SIZE); }, [query]);
  useEffect(() => {
    let active = true;
    void Promise.all([loadDict(), loadMeta()]).then(([entries, lessons]) => {
      if (!active) return;
      setDict(entries);
      setMeta(lessons);
    }).catch(() => { if (active) setDict({}); });
    return () => { active = false; };
  }, []);

  const results = useMemo(() => {
    const needle = normalize(query);
    if (!needle || !dict) return [];
    const hits: Result[] = [];
    for (const [word, entry] of Object.entries(dict)) {
      const fields = [word, entry.p ?? '', entry.ko ?? '', ...(entry.senses ?? [])].map(normalize);
      if (!fields.some((field) => field.includes(needle))) continue;
      const score = fields.some((field) => field === needle) ? 0
        : normalize(word).startsWith(needle) ? 1
          : normalize(entry.p ?? '').startsWith(needle) ? 2 : 3;
      hits.push({ word, entry, score });
    }
    return hits.sort((a, b) => a.score - b.score || a.word.length - b.word.length || a.word.localeCompare(b.word, 'zh-CN'));
  }, [dict, query]);

  const search = (event?: FormEvent<HTMLFormElement>, value = input) => {
    event?.preventDefault();
    const next = value.trim();
    setInput(next);
    setParams(next ? { q: next } : {});
  };

  return (
    <main className="space-y-4 p-4 pb-28">
      <header>
        <h1 className="text-xl font-bold">검색</h1>
        <p className="mt-1 text-sm text-slate-500">한자·병음·한국어 뜻으로 단어를 찾아요.</p>
      </header>
      <form role="search" onSubmit={(event) => search(event)} className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-semibold">검색어
          <input type="search" value={input} onChange={(event) => setInput(event.target.value)} placeholder="예: 你好, nǐ hǎo, 안녕하세요"
            className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal" />
        </label>
        <button type="submit" className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white">
          <Icon name="search" size={16} /> 검색
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((value) => <button key={value} type="button" onClick={() => search(undefined, value)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">{value}</button>)}
      </div>

      {!query.trim() ? <p className="text-sm text-slate-500">검색어를 입력하거나 예시를 눌러 보세요.</p> : dict === null ? (
        <p role="status" className="text-sm text-slate-500">단어를 검색하고 있어요…</p>
      ) : results.length === 0 ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">검색 결과가 없어요. 한자·병음·뜻을 짧게 입력해 다시 찾아보세요.</p>
      ) : (
        <>
          <p role="status" className="text-sm text-slate-600">단어 {results.length}개</p>
          <ul className="space-y-2">
            {results.slice(0, limit).map(({ word, entry }) => {
              const lesson = meta.find((item) => item.id === entry.l);
              const content = <>
                <div className="min-w-0 flex-1">
                  <p lang="zh-CN" className="font-target text-xl font-semibold">{word}</p>
                  <p className="text-sm text-slate-600">{entry.p}{entry.pos ? ` · ${entry.pos}` : ''}</p>
                  <p className="text-sm">{senseViews(entry).map((sense) => sense.korean).join(' / ')}</p>
                </div>
                <Icon name="chevronRight" size={18} className="shrink-0 text-slate-400" />
              </>;
              return <li key={word}>
                {lesson ? <Link to={`/lesson/${lesson.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  {content}<span className="sr-only">{lesson.vol}권 {lesson.no}과에서 보기</span>
                </Link> : <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">{content}</div>}
              </li>;
            })}
          </ul>
          {limit < results.length && <button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold text-brand">더 보기</button>}
        </>
      )}
    </main>
  );
}
