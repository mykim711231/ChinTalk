/** 데일리와 편하게 듣기는 대상 선택 없이 본문과 회화를 모두 사용한다. */
export function useStudySource() {
  return { source: 'all' as const };
}
