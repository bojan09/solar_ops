// Words in a note (completion notes need at least MIN_COMPLETION_WORDS). Same rule as the database (whitespace-separated).
export const MIN_COMPLETION_WORDS = 10;
export const wordCount = (s: string | null | undefined) => (s ?? '').trim().split(/\s+/).filter(Boolean).length;
