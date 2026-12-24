'use client';

/**
 * English and Indonesian.
 *
 * The app is written in English. In Indonesian mode a light translator watches the page
 * and swaps every English text, placeholder and tooltip for its Indonesian version from
 * the dictionary. Text the user wrote (names, captions, comments) is marked
 * translate="no" and never touched. Components that split text into pieces, like the
 * animated headlines, call useT() directly instead.
 */
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { ID } from './i18n-id';

export type Lang = 'en' | 'id';
const KEY = 'traax-lang';

const NUM = /\d+(?:[.,:]\d+)*/g;

const id = (x: string) => translate(x, 'id');

/** Sentences that carry names or other free text. */
const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^([▲▼] \d+)% vs previous (\d+)([DMY])$/, (_, a, n, u) => `${a}% dari ${n}${{ D: 'H', M: 'B', Y: 'T' }[u]} lalu`],
  [/^(.+) followed you back\. You are now mutuals\.$/, (_, a) => `${a} mengikutimu balik. Sekarang kalian mutual.`],
  [/^(.+) hit a new PR\. (.+)$/, (_, a, b) => `${a} mencetak PR baru. ${b}`],
  [/^(.+) wants to be a beta tester\.$/, (_, a) => `${a} ingin menjadi beta tester.`],
  [/^(.+) started following you\.$/, (_, a) => `${a} mulai mengikutimu.`],
  [/^(.+) invited you to work out together\.$/, (_, a) => `${a} mengajakmu latihan bareng.`],
  [/^You and (.+) are now mutuals$/, (_, a) => `Kamu dan ${a} sekarang mutual`],
  [/^Following (.+)$/, (_, a) => `Mengikuti ${a}`],
  [/^Unfollow (.+)$/, (_, a) => `Berhenti ikuti ${a}`],
  [/^Leave (.+)$/, (_, a) => `Keluar dari ${a}`],
  [/^Welcome to (.+)$/, (_, a) => `Selamat datang di ${a}`],
  [/^New event for (.+)$/, (_, a) => `Acara baru untuk ${a}`],
  [/^(.+) is live$/, (_, a) => `${a} sedang live`],
  [/^(\d+) votes? · by you$/, (_, n) => `${n} suara · olehmu`],
  [/^(\d+) votes? · by (.+)$/, (_, n, a) => `${n} suara · oleh ${a}`],
  [/^No one found for “(.+)”$/, (_, a) => `Tidak ada yang ditemukan untuk “${a}”`],
  [/^No results for “(.+)”$/, (_, a) => `Tidak ada hasil untuk “${a}”`],
  [/^(.+), example dish$/, (_, a) => `${a}, contoh hidangan`],
  [/^(.+)’s post$/, (_, a) => `Postingan ${a}`],
  [/^(.+) added$/, (_, a) => `${id(a)} ditambahkan`],
  [/^(.+) posture$/, (_, a) => `Postur ${id(a)}`],
  [/^(.+) · saved to your calendar$/, (_, a) => `${id(a)} · tersimpan di kalendermu`],
  [/^(\w+) Recap$/, (_, a) => `Rekap ${id(a)}`],
  [/^(.+) is required\.$/, (_, a) => `${id(a)} wajib diisi.`],
  [/^(.+) is too long\.$/, (_, a) => `${id(a)} terlalu panjang.`],
  [/^(.+) is too short\.$/, (_, a) => `${id(a)} terlalu pendek.`],
  [/^(.+) must be a number\.$/, (_, a) => `${id(a)} harus berupa angka.`],
  [/^(.+) must be text\.$/, (_, a) => `${id(a)} harus berupa teks.`],
  [/^Invalid (.+)\.$/, (_, a) => `${id(a)} tidak valid.`],
  [/^Open (.+)$/, (_, a) => `Buka ${id(a)}`],
  [/^Chat with (.+)$/, (_, a) => `Obrolan dengan ${a}`],
  [/^(.+) tagged you in a workout\. (.*)$/, (_, a, b) => `${a} menandaimu di workout. ${b}`],
  [/^Repeat (.+)$/, (_, a) => `Ulangi ${a}`],
  [/^(.+), start position$/, (_, a) => `${a}, posisi awal`],
  [/^(.+), end position$/, (_, a) => `${a}, posisi akhir`],
  [/^Unfollow (.+)\?$/, (_, a) => `Berhenti ikuti ${a}?`],
  [/^Message (.+)$/, (_, a) => `Kirim pesan ke ${a}`],
  [/^Challenge (.+), scores come from logged workouts$/, (_, a) => `Tantang ${a}, skor diambil dari latihan yang dicatat`],
  [/^Waiting for (.+) to accept$/, (_, a) => `Menunggu ${a} menerima`],
  [/^Waiting for (.+) to train this week$/, (_, a) => `Menunggu ${a} latihan minggu ini`],
  [/^Waiting for (.+)$/, (_, a) => `Menunggu ${a}`],
  [/^(.+) won this duel$/, (_, a) => `${a} memenangkan duel ini`],
  [/^(.+) challenged you to a duel\.$/, (_, a) => `${a} menantangmu duel.`],
  [/^(.+) accepted your duel\. Game on\.$/, (_, a) => `${a} menerima duelmu. Ayo mulai.`],
  [/^(.+) declined your duel\.$/, (_, a) => `${a} menolak duelmu.`],
  [/^Duel finished\. The winner did (.+)\.$/, (_, a) => `Duel selesai. Pemenangnya mencatat ${a}.`],
  [/^Duel finished in a draw, (.+) each\.$/, (_, a) => `Duel berakhir seri, masing-masing ${a}.`],
];

const DATE_WORDS: Record<string, string> = {
  Jan: 'Jan', Feb: 'Feb', Mar: 'Mar', Apr: 'Apr', May: 'Mei', Jun: 'Jun', Jul: 'Jul', Aug: 'Agu', Sep: 'Sep', Sept: 'Sep', Oct: 'Okt', Nov: 'Nov', Dec: 'Des',
  January: 'Januari', February: 'Februari', March: 'Maret', April: 'April', June: 'Juni', July: 'Juli', August: 'Agustus', September: 'September', October: 'Oktober', November: 'November', December: 'Desember',
  Monday: 'Senin', Tuesday: 'Selasa', Wednesday: 'Rabu', Thursday: 'Kamis', Friday: 'Jumat', Saturday: 'Sabtu', Sunday: 'Minggu',
  Mon: 'Sen', Tue: 'Sel', Wed: 'Rab', Thu: 'Kam', Fri: 'Jum', Sat: 'Sab', Sun: 'Min', rest: 'istirahat', today: 'hari ini', at: 'pukul',
};

/** Dates, and comma lists of known words such as muscle names. */
function fallback(core: string): string | undefined {
  const words = core.match(/[A-Za-z]+/g) ?? [];
  if (words.length && words.every((w) => w in DATE_WORDS)) return core.replace(/[A-Za-z]+/g, (w) => DATE_WORDS[w]);
  if (core.includes(', ')) {
    const parts = core.split(', ');
    const out = parts.map((p) => ID[p] ?? (/^[A-Z]/.test(p) ? p : undefined));
    if (out.some((x, i) => x !== parts[i]) && out.every((x) => x !== undefined)) return out.join(', ');
  }
  return undefined;
}

export function translate(s: string, lang: Lang): string {
  if (lang === 'en' || !s) return s;
  const core = s.trim();
  if (!core || !/[A-Za-z]/.test(core)) return s;
  let out: string | undefined = ID[core];
  if (out === undefined) {
    const nums: string[] = [];
    const key = core.replace(NUM, (m) => (nums.push(m), '{n}'));
    const tpl = nums.length ? ID[key] : undefined;
    if (tpl !== undefined) {
      let i = 0;
      out = tpl.replace(/\{n\}/g, () => nums[i++] ?? '');
    }
  }
  if (out === undefined) {
    for (const [re, fn] of PATTERNS) {
      const m = re.exec(core);
      if (m) {
        out = fn(...m);
        break;
      }
    }
  }
  if (out === undefined) out = fallback(core);
  if (out === undefined) return s;
  return core === s ? out : s.replace(core, out);
}

// ---------------------------------------------------------------- page translator
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;
const SKIP = 'script,style,textarea,code,pre,[translate="no"],[data-no-i18n],.maplibregl-ctrl-attrib';
type Rec = { src: string; out: string };
const textRec = new WeakMap<Node, Rec>();
const attrRec = new WeakMap<Element, Map<string, Rec>>();
const touched = new Set<Node>();
let observer: MutationObserver | null = null;
let current: Lang = 'en';
let collect: Set<string> | null = null;
/** Dev only, lets tests gather every English string shown on screen. */
function seen(v: string) {
  if (!collect || collect.has(v)) return;
  collect.add(v);
  const r = (window as unknown as { __i18nReport?: (t: string) => void }).__i18nReport;
  if (r) void r(v);
}

function skip(el: Element | null): boolean {
  return !el || !!el.closest(SKIP);
}

function doText(n: Node) {
  const v = n.nodeValue ?? '';
  const rec = textRec.get(n);
  if (rec && v === rec.out) return;
  if (skip(n.parentElement)) return;
  if (collect && v.trim()) seen(v.trim());
  const out = translate(v, current);
  if (out !== v) {
    textRec.set(n, { src: v, out });
    touched.add(n);
    n.nodeValue = out;
  } else if (rec) textRec.delete(n);
}

function doAttrs(el: Element) {
  // what people type into a text area is theirs, its placeholder is ours
  if (skip(el.tagName === 'TEXTAREA' ? el.parentElement : el)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const map = attrRec.get(el);
    const rec = map?.get(a);
    if (rec && v === rec.out) continue;
    if (collect) seen(v.trim());
    const out = translate(v, current);
    if (out !== v) {
      const m = map ?? new Map<string, Rec>();
      m.set(a, { src: v, out });
      attrRec.set(el, m);
      touched.add(el);
      el.setAttribute(a, out);
    }
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return doText(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (el.tagName === 'TEXTAREA') return doAttrs(el);
  if (skip(el)) return;
  doAttrs(el);
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => {
      if (n.nodeType !== Node.ELEMENT_NODE || !(n as Element).matches(SKIP)) return NodeFilter.FILTER_ACCEPT;
      if ((n as Element).tagName === 'TEXTAREA') doAttrs(n as Element);
      return NodeFilter.FILTER_REJECT;
    },
  });
  let n = tw.nextNode();
  while (n) {
    if (n.nodeType === Node.TEXT_NODE) doText(n);
    else doAttrs(n as Element);
    n = tw.nextNode();
  }
}

/** Puts every translated text back to English. */
function restore() {
  for (const n of touched) {
    const r = textRec.get(n);
    if (r && n.nodeValue === r.out) n.nodeValue = r.src;
    if (n.nodeType === Node.ELEMENT_NODE) {
      const el = n as Element;
      attrRec.get(el)?.forEach((rec, a) => {
        if (el.getAttribute(a) === rec.out) el.setAttribute(a, rec.src);
      });
      attrRec.delete(el);
    }
    textRec.delete(n);
  }
  touched.clear();
}

function start(lang: Lang) {
  current = lang;
  if (typeof window !== 'undefined') {
    try {
      if (localStorage.getItem('traax-i18n-collect') === '1') {
        collect = new Set();
        (window as unknown as { __i18nSeen: Set<string> }).__i18nSeen = collect;
      }
    } catch {
      /* ignore */
    }
  }
  if (lang === 'en' && !collect) {
    observer?.disconnect();
    observer = null;
    restore();
    return;
  }
  if (lang === 'en') restore();
  walk(document.body);
  if (observer) return;
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
    if (touched.size > 4000) for (const n of touched) if (!n.isConnected) touched.delete(n);
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
}

// ---------------------------------------------------------------- React side
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'en', setLang: () => undefined });

export function readLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  try {
    return localStorage.getItem(KEY) === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  // Layout effects run before paint, so an Indonesian page never flashes English first.
  useLayoutEffect(() => setLangState(readLang()), []);
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    start(lang);
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* ignore */
    }
    setLangState(l);
  }, []);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}

/** Translate a string in render, for text the page translator cannot see whole. */
export function useT() {
  const { lang } = useContext(Ctx);
  return useCallback((s: string) => translate(s, lang), [lang]);
}
