// ============================================================
// Interface languages and translated texts (English, Kinyarwanda,
// French). No dependencies, so content and tests can use it without
// loading the app's sign-in or database code.
// ============================================================

export type Lang = 'en' | 'rw' | 'fr';
export const LANGS: Lang[] = ['en', 'rw', 'fr'];
/** One text in every interface language. */
export type Translated = Record<Lang, string>;

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as string[]).includes(v);
}

/** Fill {name} placeholders. */
export function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** The text in `lang`, falling back to English. */
export function tr(t: Translated, lang: Lang, vars?: Record<string, string | number>): string {
  return fill(t[lang] || t.en, vars);
}
