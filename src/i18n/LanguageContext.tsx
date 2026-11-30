// ============================================================
// Interface language (English, Kinyarwanda, French).
// The choice is the "Language" setting (user_settings.language, Settings
// page). It is cached in the browser so it applies at once and offline;
// the saved setting wins when it loads. Texts are translated where they
// are defined (Translated values), so any screen can adopt this as it is
// translated; the Virtual Guide is the first.
// ============================================================

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../services/AuthContext';
import { fetchUserSettings } from '../services/dataService';

import { isLang, tr, type Lang, type Translated } from './lang';

export { LANGS, isLang, fill, tr } from './lang';
export type { Lang, Translated } from './lang';

const STORAGE_KEY = 'nbsap.lang';

function readCached(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isLang(v) ? v : 'en';
  } catch {
    return 'en';
  }
}

interface LanguageValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (text: Translated, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageValue>({
  lang: 'en',
  setLang: () => {},
  t: (text, vars) => tr(text, 'en', vars),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [lang, setLangState] = useState<Lang>(readCached);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // Private mode or storage blocked: the language still applies for this visit.
    }
  }, []);

  // The saved setting, once signed in (offline: the cached choice stays).
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    fetchUserSettings(user.id)
      .then(s => {
        if (alive && s && isLang(s.language)) setLang(s.language);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user?.id, setLang]);

  // The page itself stays lang="en" while most screens are English; translated
  // parts (the guide) set lang on their own container for screen readers.

  const t = useCallback(
    (text: Translated, vars?: Record<string, string | number>) => tr(text, lang, vars),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageValue {
  return useContext(LanguageContext);
}
