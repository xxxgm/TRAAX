"use client";

import * as React from "react";
import { ImageStreamHero, type CorridorPath } from "./ImageStreamHero";
import { TiltedGridHero } from "./TiltedGridHero";
import { BetaForm, type BetaAnswer } from "./BetaForm";
import { Wordmark } from "../Logo";
import { cx as cn } from "@/lib/utils";

/** One picture, one object. Rendered for this page, so every one of them belongs to TRAAX. */
const PICTURES = "/beta/";
const CORRIDOR = ["kettlebell", "basket", "avocado", "track", "plates", "court", "tee", "dumbbell", "rope"];

/** The same curve, scaled for a tall screen so the cards still fill it. */
const TALL: CorridorPath = { perspective: 53, cardWidth: 32, cardHeight: 44, cardRadius: 0.9, birthHeight: 6, exitHeight: 100, railBirth: -21, railExit: 46 };

const FEATURES = [
  ["log", "Workout log", "Every set, with weight, reps and effort."],
  ["city", "Outdoor runs", "GPS draws your route and keeps your pace."],
  ["muscle", "Recovery map", "Know which muscles are ready to go again."],
  ["swing", "Exercise demos", "See the movement before you lift the weight."],
  ["ring", "Rest timer", "Counts you down while your music keeps playing."],
  ["medal", "Monthly challenge", "Twelve sessions. One badge to show for it."],
  ["duel", "7 day duels", "Challenge a friend and stay in front."],
  ["wheel", "Bali Eats", "Can't decide on lunch? Spin for it."],
  ["month", "Training calendar", "Your whole month of training at a glance."],
  ["bars", "Analytics", "Volume, distance and calories, week by week."],
] as const;

/** Follows a media query. The server cannot know the screen, so it draws the phone version, which most visitors have. */
function useMedia(query: string) {
  const watch = React.useCallback(
    (changed: () => void) => {
      const m = matchMedia(query);
      m.addEventListener("change", changed);
      return () => m.removeEventListener("change", changed);
    },
    [query],
  );
  return React.useSyncExternalStore(watch, () => matchMedia(query).matches, () => true);
}

/** True while the element is on screen, so motion nobody sees can rest. */
function useSeen<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [seen, setSeen] = React.useState(true);
  React.useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "80px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

const toForm = (e: React.MouseEvent) => {
  e.preventDefault();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const y = document.getElementById("join")!.getBoundingClientRect().top + scrollY;
  scrollTo({ top: y, behavior: calm ? "auto" : "smooth" });
};

export function BetaPage({ onSend, saved, onChange, pictures = PICTURES }: { onSend: (a: BetaAnswer, trap: string) => Promise<void>; pictures?: string; saved?: BetaAnswer; onChange?: (v: BetaAnswer) => void }) {
  const tall = useMedia("(max-aspect-ratio: 1/1)");
  const [one, oneSeen] = useSeen<HTMLElement>();
  const [two, twoSeen] = useSeen<HTMLElement>();
  const [now, setNow] = React.useState(0);
  const images = React.useMemo(() => FEATURES.map(([n]) => ({ src: `${pictures}${n}-${tall ? "p" : "l"}.webp` })), [tall, pictures]);
  const corridor = React.useMemo(() => CORRIDOR.map((n) => ({ src: `${pictures}${n}-p.webp` })), [pictures]);

  return (
    <main className="beta">
      <section ref={one} className={cn("page", !oneSeen && "is-resting")} aria-label="TRAAX beta">
        <ImageStreamHero images={corridor} axis={tall ? 54 : 55} path={tall ? TALL : undefined} className="h-full">
          <div className="relative z-10 flex h-full flex-col items-center px-5 text-center">
            <div className="pt-7"><Wordmark height={17} color="#000" accent="#8FD021" /></div>
            <h1 className="display mt-[clamp(28px,6svh,64px)]">Every workout,<br />on the record.</h1>
            <div className="mt-auto pb-[clamp(28px,6svh,56px)]">
              <p className="mx-auto max-w-[34ch] text-balance text-[17px] font-semibold leading-snug">Track every set, run and recovery day on your phone. Try TRAAX before it opens.</p>
              <a href="#join" onClick={toForm} className="pill mt-6">Join the beta</a>
            </div>
          </div>
        </ImageStreamHero>
      </section>

      <section ref={two} className={cn("page border-t border-[#e8e8ed]", !twoSeen && "is-resting")} aria-label="What TRAAX does">
        <TiltedGridHero key={tall ? "p" : "l"} images={images} onCenter={setNow} axis={tall ? 54 : 56} {...(tall ? { aspectRatio: 0.72, tileHeight: 39, maxWidth: 54, curve: 52, gap: 8, fade: 8 } : {})} className="h-full">
          <div className="relative z-10 flex h-full flex-col items-center px-5 text-center">
            <h2 className="display mt-[clamp(52px,11svh,120px)]">Built for the gym,<br />and the hours after.</h2>
            <div aria-hidden className="mt-auto grid pb-[clamp(36px,8svh,84px)]">
              {FEATURES.map(([n, title, line], i) => (
                <div key={n} className={cn("caption", i === now && "is-on")}>
                  <p className="text-[clamp(22px,2.2vw,28px)] font-bold tracking-[-0.025em]">{title}</p>
                  <p className="mx-auto mt-1.5 max-w-[30ch] text-balance text-[17px] font-semibold leading-snug">{line}</p>
                </div>
              ))}
            </div>
            <ul className="sr-only">{FEATURES.map(([n, title, line]) => <li key={n}>{title}. {line}</li>)}</ul>
          </div>
        </TiltedGridHero>
      </section>

      <section id="join" className="border-t border-[#e8e8ed] px-5 pb-20 pt-[clamp(64px,12svh,130px)]" aria-label="Join the beta">
        <BetaForm onSend={onSend} saved={saved} onChange={onChange} />
      </section>
      <footer className="flex items-center justify-between border-t border-[#e8e8ed] px-5 py-7 sm:px-10">
        <Wordmark height={13} color="#000" accent="#8FD021" />
        <a href="https://www.instagram.com/traax.co" target="_blank" rel="noopener" className="py-3 text-[15px] font-bold">@traax.co</a>
      </footer>
    </main>
  );
}
