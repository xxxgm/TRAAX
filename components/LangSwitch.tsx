'use client';

import { useEffect } from 'react';
import { useLang, type Lang } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { cx } from '@/lib/utils';

const OPTS: { id: Lang; short: string; long: string }[] = [
  { id: 'en', short: 'EN', long: 'English' },
  { id: 'id', short: 'ID', long: 'Bahasa Indonesia' },
];

/** Two option pill. `long` shows full language names. */
export function LangSwitch({ long = false, className, onChange }: { long?: boolean; className?: string; onChange?: (l: Lang) => void }) {
  const { lang, setLang } = useLang();
  return (
    <div role="radiogroup" aria-label="Language" translate="no" className={cx('inline-flex rounded-full border border-white/10 bg-black/30 p-1 backdrop-blur', className)}>
      {OPTS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={lang === o.id}
          onClick={() => {
            setLang(o.id);
            onChange?.(o.id);
          }}
          className={cx('rounded-full px-3 py-1.5 text-xs font-semibold transition-colors', lang === o.id ? 'bg-lime text-obsidian' : 'text-zinc-300 hover:text-white')}
        >
          {long ? o.long : o.short}
        </button>
      ))}
    </div>
  );
}

/** Keeps the saved language and the device language in step once signed in. */
export function LangSync() {
  const { state, update } = useStore();
  const { lang, setLang } = useLang();
  const saved = state.settings.language;
  useEffect(() => {
    if (!saved) update((d) => void (d.settings.language = lang));
    else if (saved !== lang) setLang(saved);
    // only react to the stored value, the switch writes both
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);
  return null;
}
