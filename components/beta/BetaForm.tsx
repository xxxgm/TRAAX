"use client";

import * as React from "react";
import { cx as cn } from "@/lib/utils";

export type BetaAnswer = { name: string; email: string; reason: string; used: "" | "yes" | "no"; app: string };
type Errors = Partial<Record<keyof BetaAnswer, string>>;
const EMPTY: BetaAnswer = { name: "", email: "", reason: "", used: "", app: "" };

function check(v: BetaAnswer): Errors {
  const e: Errors = {};
  if (!v.name.trim()) e.name = "Add your name.";
  if (!v.email.trim()) e.email = "Add your email so we can send the link.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "This email looks incomplete. Check it once more.";
  if (!v.reason.trim()) e.reason = "Tell us in a sentence or two.";
  if (!v.used) e.used = "Pick one.";
  else if (v.used === "yes" && !v.app.trim()) e.app = "Which app was it?";
  return e;
}

const box =
  "block w-full rounded-[14px] border bg-white px-4 text-[17px] font-semibold text-black outline-none transition-shadow duration-150 focus:border-black focus:shadow-[inset_0_0_0_1px_#000]";

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="mt-7">
      <label htmlFor={id} className="block text-[17px] font-bold tracking-[-0.015em]">{label}</label>
      {hint ? <p id={`${id}-hint`} className="mt-0.5 text-[14px] font-medium">{hint}</p> : null}
      <div className="mt-2.5">{children}</div>
      <Problem id={id} text={error} />
    </div>
  );
}

function Problem({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={`${id}-error`} className="mt-2 flex items-center gap-2 text-[14px] font-bold">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0"><circle cx="8" cy="8" r="8" /><path d="M8 4v5M8 11v1.4" stroke="#fff" strokeWidth="1.8" /></svg>
      {text}
    </p>
  );
}

/** `onSend` resolves once the answer is stored, and rejects when it was not. */
export function BetaForm({ onSend, saved, onChange }: { onSend: (answer: BetaAnswer, trap: string) => Promise<void>; saved?: BetaAnswer; onChange?: (v: BetaAnswer) => void }) {
  const [v, setV] = React.useState<BetaAnswer>(saved ?? EMPTY);
  const [tried, setTried] = React.useState(false);
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [problem, setProblem] = React.useState("");
  const trap = React.useRef<HTMLInputElement>(null);
  const form = React.useRef<HTMLFormElement>(null);
  const done = React.useRef<HTMLHeadingElement>(null);
  const errors = tried ? check(v) : {};
  const set = (k: keyof BetaAnswer, x: string) => setV((p) => ({ ...p, [k]: x }));
  React.useEffect(() => onChange?.(state === "sent" ? EMPTY : v), [v, state, onChange]);
  React.useEffect(() => { if (state === "sent") done.current?.focus({ preventScroll: true }); }, [state]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    const first = Object.keys(check(v))[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setState("sending");
    try {
      await onSend(v, trap.current?.value ?? "");
      setState("sent");
    } catch (x) {
      setProblem(x instanceof Error && x.message ? x.message : "That didn't send. Check your connection and try again.");
      setState("failed");
    }
  }
  const aria = (k: keyof BetaAnswer, hint?: boolean) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": [hint && `${k}-hint`, errors[k] && `${k}-error`].filter(Boolean).join(" ") || undefined,
  });
  const edge = (k: keyof BetaAnswer) => (errors[k] ? "border-black shadow-[inset_0_0_0_1px_#000]" : "border-[#86868b]");

  if (state === "sent")
    return (
      <div className="flex min-h-[60svh] flex-col items-center justify-center text-center">
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden className="pop"><circle cx="32" cy="32" r="32" /><path d="M20 33l8.5 8.5L45 25" fill="none" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <h2 ref={done} tabIndex={-1} className="display mt-7 outline-none">You&rsquo;re in the queue,<br />{v.name.trim().split(/\s+/)[0]}.</h2>
        <p className="mt-5 max-w-[34ch] text-[17px] font-semibold leading-snug [overflow-wrap:anywhere]">If you&rsquo;re picked, your TRAAX link goes to {v.email.trim()}. Check your spam folder too.</p>
        <a className="pill mt-8" href="https://www.instagram.com/traax.co" target="_blank" rel="noopener">Follow @traax.co</a>
      </div>
    );

  return (
    <>
      <div className="text-center">
        <h2 className="display">Be first<br />to train with it.</h2>
        <p className="mx-auto mt-5 max-w-[36ch] text-balance text-[17px] font-semibold leading-snug">Four quick questions. If you&rsquo;re picked, we&rsquo;ll email you the link to TRAAX.</p>
      </div>
      <form ref={form} noValidate onSubmit={submit} className="mx-auto mt-12 max-w-[520px]">
        <Field id="name" label="Name" error={errors.name}>
          <input id="name" name="name" autoComplete="name" maxLength={80} value={v.name} onChange={(e) => set("name", e.target.value)} className={cn(box, "h-[54px]", edge("name"))} {...aria("name")} />
        </Field>
        <Field id="email" label="Email" hint="Your link is sent here." error={errors.email}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={160} value={v.email} onChange={(e) => set("email", e.target.value)} className={cn(box, "h-[54px]", edge("email"))} {...aria("email", true)} />
        </Field>
        <Field id="reason" label="Why do you want to be a beta tester?" error={errors.reason}>
          <textarea id="reason" name="reason" rows={4} maxLength={600} value={v.reason} onChange={(e) => set("reason", e.target.value)} className={cn(box, "resize-none py-3.5 leading-snug", edge("reason"))} {...aria("reason")} />
        </Field>
        <fieldset className="mt-7">
          <legend className="text-[17px] font-bold tracking-[-0.015em]">Have you used a similar app before?</legend>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            {(["yes", "no"] as const).map((x) => (
              <label key={x} className={cn("choice", errors.used && "is-wrong")}>
                <input type="radio" name="used" id={`used-${x}`} value={x} checked={v.used === x} onChange={() => set("used", x)} className="sr-only" {...aria("used")} />
                <span>{x === "yes" ? "Yes" : "Not yet"}</span>
              </label>
            ))}
          </div>
          <Problem id="used" text={errors.used} />
        </fieldset>
        <div className={cn("which-app", v.used === "yes" && "is-open")} inert={v.used !== "yes"}>
          <div className="min-h-0 overflow-hidden px-[2px] -mx-[2px]">
            <Field id="app" label="Which app?" error={errors.app}>
              <input id="app" name="app" autoComplete="off" maxLength={120} value={v.app} onChange={(e) => set("app", e.target.value)} className={cn(box, "h-[54px]", edge("app"))} {...aria("app")} />
            </Field>
          </div>
        </div>
        {/* a field people never see, only scripts fill it in */}
        <input ref={trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-px w-px opacity-0" />
        <button type="submit" disabled={state === "sending"} className="pill mt-9 w-full !h-[56px]">{state === "sending" ? "Sending" : "Send my answers"}</button>
        {state === "failed" ? <p role="alert" className="mt-4 text-center text-[15px] font-bold">{problem}</p> : null}
        <p className="mt-5 text-center text-[14px] font-medium">We only use your answers to reply about the beta.</p>
      </form>
    </>
  );
}
