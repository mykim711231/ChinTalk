import { useEffect, useMemo, useState } from 'react';
import { loadMeta } from '../lib/contentLoader';
import type { LessonMeta } from '../types/lesson';

const NO_LESSONS: LessonMeta[] = [];
const NO_IDS: ReadonlySet<string> = new Set();

export function useLessonRange(
  requestedId: string | null,
  initial: 'all' | 'volume',
  available?: (lesson: LessonMeta) => boolean,
) {
  const [data, setData] = useState<{
    request: string | null;
    lessons: LessonMeta[];
    selected: ReadonlySet<string>;
    failed?: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void loadMeta().then((meta: LessonMeta[]) => {
      if (!active) return;
      const lessons = available ? meta.filter(available) : meta;
      const requested = lessons.find((lesson) => lesson.id === requestedId);
      const defaults = initial === 'all' ? lessons
        : requested ? [requested] : lessons.filter((lesson) => lesson.vol === lessons[0]?.vol);
      setData({ request: requestedId, lessons, selected: new Set(defaults.map(({ id }) => id)), failed: !meta.length });
    }, () => {
      if (active) setData({ request: requestedId, lessons: NO_LESSONS, selected: NO_IDS, failed: true });
    });
    return () => { active = false; };
  }, [requestedId, initial, available, attempt]);

  const current = data?.request === requestedId ? data : null;
  const lessons = current?.lessons ?? NO_LESSONS;
  const selected = current?.selected ?? NO_IDS;
  const scope = useMemo(() => lessons.filter(({ id }) => selected.has(id)), [lessons, selected]);
  const setSelected = (next: ReadonlySet<string>) => setData((previous) =>
    previous?.request === requestedId ? { ...previous, selected: next } : previous);
  const retry = () => {
    setData(null);
    setAttempt((value) => value + 1);
  };

  return { lessons, selected, scope, setSelected, retry, loading: current === null, failed: !!current?.failed };
}
