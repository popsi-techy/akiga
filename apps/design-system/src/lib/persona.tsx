'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';

/**
 * Persona context — which console experience is active (Admin / Reviewer / End
 * user). Driven by the top bar's console switcher; swaps the sidebar nav and the
 * dashboard. Persisted to localStorage so it survives reloads.
 *
 * A reviewer or end-user page always belongs to its own console, however it was reached (an
 * email, a link on an admin page), so there the address decides. Leaving it returns to the
 * chosen console.
 */
export type Persona = 'admin' | 'reviewer' | 'endUser' | 'emailTemplate' | 'research';

const KEY = 'iga.persona';
const isPersona = (v: unknown): v is Persona =>
  v === 'admin' || v === 'reviewer' || v === 'endUser' || v === 'emailTemplate' || v === 'research';

const ROUTE_CONSOLE: [string, Persona][] = [
  ['/iga/reviewer/', 'reviewer'],
  ['/iga/enduser/', 'endUser'],
];

interface PersonaCtx {
  persona: Persona;
  setPersona: (p: Persona) => void;
}
const Ctx = React.createContext<PersonaCtx>({ persona: 'admin', setPersona: () => {} });

export function PersonaProvider({ children }: { children: React.ReactNode }) {
  // Start as 'admin' on both server and first client render (avoids hydration
  // mismatch); adopt the stored persona after mount.
  const [chosen, setState] = React.useState<Persona>('admin');
  const pathname = usePathname() ?? '';
  const persona = ROUTE_CONSOLE.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? chosen;
  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(KEY);
      if (isPersona(stored)) setState(stored);
    } catch {
      /* ignore */
    }
  }, []);
  const setPersona = React.useCallback((p: Persona) => {
    setState(p);
    try {
      window.localStorage.setItem(KEY, p);
    } catch {
      /* ignore */
    }
  }, []);
  return <Ctx.Provider value={{ persona, setPersona }}>{children}</Ctx.Provider>;
}

export const usePersona = () => React.useContext(Ctx);
