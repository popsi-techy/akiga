'use client';

/**
 * Language picker for the sign-in screens, built to grow from a few languages to dozens.
 *
 * - Quiet trigger (tertiary button: globe, the current language's own name, chevron): findable
 *   without competing with Sign In.
 * - Each option shows the language's own name with its English name under it (العربية / Arabic),
 *   so a speaker and an admin helping them both find it. English repeats, so every row has the
 *   same two lines. No flags: flags are countries, not languages.
 * - Regional variants name the region in brackets: English (UK), English (US).
 * - Starts on the browser's preferred language when it is offered, else the first one, and
 *   remembers a choice in this browser. Once signed in, the user's profile setting should win.
 * - Past SEARCH_FROM languages the DS Menu shows a search field (matching both names and the
 *   code), with the browser's languages as a Suggested group above All Languages.
 *
 * Interface only: nothing is translated yet. `onChange` is where a locale gets applied, and
 * `dir` is carried so right-to-left languages can mirror the page when translations land.
 */

import * as React from 'react';
import ExpandMore from '@mui/icons-material/ExpandMore';
import LanguageOutlined from '@mui/icons-material/LanguageOutlined';
import { Button, Menu, type MenuActionItem } from '@ds/components';

export interface Language {
  /** BCP 47 code, e.g. `en`, `ar`, `pt-BR`. */
  code: string;
  /** The language's name for itself (Deutsch). */
  nativeName: string;
  /** Its English name (German): the second line, and a search term. */
  englishName: string;
  /** Text direction, for when translations land. @default 'ltr' */
  dir?: 'ltr' | 'rtl';
}

/** Languages offered on sign-in. Adding one is one line. */
export const SIGN_IN_LANGUAGES: Language[] = [
  { code: 'en-GB', nativeName: 'English (UK)', englishName: 'English (UK)' },
  { code: 'en-US', nativeName: 'English (US)', englishName: 'English (US)' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
];

/** Above this many languages the list gets a search field and a Suggested group. */
const SEARCH_FROM = 8;
const STORAGE_KEY = 'akiga.signin.language';

/** The offered languages the browser asks for, best first. An exact match wins, then the plain
 * language (`de-AT` matches `de`), then its first listed variant (`en-IN` matches `en-GB`). */
function browserMatches(languages: Language[]): Language[] {
  if (typeof navigator === 'undefined') return [];
  const wanted = navigator.languages?.length ? navigator.languages : [navigator.language];
  const out: Language[] = [];
  for (const tag of wanted) {
    const lower = tag.toLowerCase();
    const base = lower.split('-')[0];
    const hit =
      languages.find((l) => l.code.toLowerCase() === lower) ??
      languages.find((l) => l.code.toLowerCase() === base) ??
      languages.find((l) => l.code.toLowerCase().split('-')[0] === base);
    if (hit && !out.includes(hit)) out.push(hit);
  }
  return out;
}

export function LanguageMenu({
  languages = SIGN_IN_LANGUAGES,
  onChange,
}: {
  languages?: Language[];
  onChange?: (language: Language) => void;
}) {
  const [code, setCode] = React.useState(languages[0]?.code ?? 'en-GB');
  const [suggested, setSuggested] = React.useState<Language[]>([]);

  // After mount, so the server render and the first client render agree.
  React.useEffect(() => {
    const matches = browserMatches(languages);
    setSuggested(matches);
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked: fall back to the browser's language */
    }
    const start = languages.find((l) => l.code === saved) ?? matches[0];
    if (start) setCode(start.code);
  }, [languages]);

  const current = languages.find((l) => l.code === code) ?? languages[0];

  const choose = (l: Language) => {
    setCode(l.code);
    try {
      window.localStorage.setItem(STORAGE_KEY, l.code);
    } catch {
      /* not remembered, still applied */
    }
    onChange?.(l);
  };

  const searchable = languages.length >= SEARCH_FROM;
  const toItem = (l: Language, group?: string): MenuActionItem => ({
    label: l.nativeName,
    description: l.englishName,
    keywords: `${l.englishName} ${l.code}`,
    selected: l.code === code,
    group,
    onClick: () => choose(l),
  });

  // Grouped only when long: a few languages need no headings.
  const items: MenuActionItem[] =
    searchable && suggested.length
      ? [
          ...suggested.map((l) => toItem(l, 'Suggested')),
          ...languages.filter((l) => !suggested.includes(l)).map((l) => toItem(l, 'All Languages')),
        ]
      : languages.map((l) => toItem(l));

  return (
    <Menu
      ariaLabel="Language"
      offset={1}
      searchable={searchable}
      searchPlaceholder="Search Languages"
      trigger={
        <Button
          variant="tertiary"
          size="sm"
          aria-label={`Language: ${current?.englishName}`}
          startIcon={<LanguageOutlined />}
          endIcon={<ExpandMore />}
        >
          <span lang={current?.code}>{current?.nativeName}</span>
        </Button>
      }
      items={items}
    />
  );
}
