// Fills {name} placeholders. Safe to import anywhere (no server-only imports).
export const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
