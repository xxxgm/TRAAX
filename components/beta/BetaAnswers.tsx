"use client";

import * as React from "react";
import { cx as cn } from "@/lib/utils";
import { INVITE_SUBJECT, inviteText } from "@/lib/betaInvite";
import { Wordmark } from "../Logo";

export type Answer = {
  id: string;
  name: string;
  email: string;
  reason: string;
  used: boolean;
  app: string;
  status: "new" | "accepted" | "declined";
  at: string;
  code: string | null;
  sentAt: string | null;
  joinedAt: string | null;
  handle: string | null;
};
export type InviteLink = { code: string; label: string; at: string; joinedAt: string | null; handle: string | null };
export type BetaData = { open: boolean; mail: boolean; answers: Answer[]; links: InviteLink[] };

/** Where the answers come from. The app talks to the server, the preview keeps them in memory. */
export type BetaApi = {
  load: () => Promise<BetaData>;
  accept: (id: string) => Promise<unknown>;
  decline: (id: string) => Promise<unknown>;
  send: (id: string, again: boolean) => Promise<unknown>;
  reset: (id: string) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
  addLink: (label: string) => Promise<unknown>;
  removeLink: (code: string) => Promise<unknown>;
  setOpen: (open: boolean) => Promise<unknown>;
};

const day = (at: string) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.cssText = "position:fixed;opacity:0";
    document.body.append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

function CopyButton({ text, children }: { text: string; children: string }) {
  const [state, setState] = React.useState<"" | "Copied" | "Hold the text to copy">("");
  return (
    <button
      type="button"
      className="quiet"
      onClick={async () => {
        setState((await copy(text)) ? "Copied" : "Hold the text to copy");
        setTimeout(() => setState(""), 1800);
      }}
    >
      {state || children}
    </button>
  );
}

type Mail = { to: string; sentAt: string | null; ready: boolean; send: (again: boolean) => Promise<void> };

function Invite({ name, mail, code, origin }: { name: string; mail?: Mail; code: string; origin: string }) {
  const link = `${origin}/?invite=${code}`;
  const text = inviteText(name, link);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState("");
  const [ask, setAsk] = React.useState(false);
  const send = async (again: boolean) => {
    if (!mail || busy) return;
    setBusy(true);
    setFailed("");
    try {
      await mail.send(again);
    } catch (e) {
      setFailed(e instanceof Error ? e.message : "The email was not sent. Try again.");
    }
    setBusy(false);
    setAsk(false);
  };
  return (
    <div className="mt-4 rounded-[16px] bg-[#f5f5f7] p-4">
      <p className="select-all break-all text-[15px] font-semibold">{link.replace(/^https?:\/\//, "")}</p>
      <div aria-live="polite">
        {mail?.sentAt ? <p className="mt-3 rounded-[12px] bg-[#A3E635] px-3.5 py-2.5 text-[15px] font-bold [overflow-wrap:anywhere]">Sent to {mail.to}, {day(mail.sentAt)}</p> : null}
        {failed ? <p className="mt-3 rounded-[12px] border border-black bg-white px-3.5 py-2.5 text-[15px] font-bold">{failed}</p> : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!mail ? null : !mail.ready ? (
          <a className="solid" href={`mailto:${encodeURIComponent(mail.to)}?subject=${encodeURIComponent(INVITE_SUBJECT)}&body=${encodeURIComponent(text)}`}>
            Write the email
          </a>
        ) : !mail.sentAt ? (
          <button type="button" className="solid" disabled={busy} onClick={() => void send(false)}>{busy ? "Sending" : failed ? "Try again" : "Send email"}</button>
        ) : ask ? (
          <>
            <button type="button" className="solid" disabled={busy} onClick={() => void send(true)}>{busy ? "Sending" : "Yes, send again"}</button>
            <button type="button" className="quiet" disabled={busy} onClick={() => setAsk(false)}>Cancel</button>
          </>
        ) : (
          <button type="button" className="quiet" onClick={() => setAsk(true)}>Send again</button>
        )}
        <CopyButton text={text}>Copy message</CopyButton>
        <CopyButton text={link}>Copy link</CopyButton>
      </div>
    </div>
  );
}

const TABS = [
  ["new", "New"],
  ["accepted", "Accepted"],
  ["declined", "Not now"],
] as const;

export function BetaAnswers({ api, origin, download = true }: { api: BetaApi; origin: string; download?: boolean }) {
  const [data, setData] = React.useState<BetaData | null>(null);
  const [error, setError] = React.useState<{ status: number; text: string } | null>(null);
  const [tab, setTab] = React.useState<Answer["status"]>("new");
  const [busy, setBusy] = React.useState("");
  const [ask, setAsk] = React.useState("");
  const [label, setLabel] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      setData(await api.load());
      setError(null);
    } catch (e) {
      setError({ status: (e as { status?: number }).status ?? 0, text: e instanceof Error ? e.message : "Could not load the answers." });
    }
  }, [api]);
  React.useEffect(() => void load(), [load]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(key);
    let failed: typeof error = null;
    try {
      await fn();
    } catch (e) {
      failed = { status: (e as { status?: number }).status ?? 0, text: e instanceof Error ? e.message : "That didn't work. Try again." };
    }
    await load();
    if (failed) setError(failed);
    setBusy("");
    setAsk("");
  };

  if (!data)
    return (
      <main className="beta grid min-h-[100svh] place-items-center px-5 text-center">
        <div className="flex flex-col items-center">
          <Wordmark height={17} color="#000" accent="#8FD021" />
          {error ? (
            <>
              <h1 className="display mt-8">{error.status === 401 ? "Sign in first." : error.status === 403 ? "Owner only." : "Not loaded."}</h1>
              <p className="mx-auto mt-4 max-w-[34ch] text-[17px] font-semibold leading-snug">
                {error.status === 401 ? "Sign in to TRAAX with the owner account, then open this page again." : error.text}
              </p>
              {error.status === 0 || error.status >= 500 ? (
                <button className="pill mt-7" onClick={() => void load()}>Try again</button>
              ) : (
                <button className="pill mt-7" onClick={() => window.location.assign("/")}>Go to TRAAX</button>
              )}
            </>
          ) : (
            <p className="mt-6 text-[17px] font-semibold">Loading answers</p>
          )}
        </div>
      </main>
    );

  const n = (s: Answer["status"]) => data.answers.filter((a) => a.status === s).length;
  const joined = data.answers.filter((a) => a.joinedAt).length + data.links.filter((l) => l.joinedAt).length;
  const list = data.answers.filter((a) => a.status === tab);
  const csv = () => {
    const cell = (x: string) => `"${(/^[=+\-@\t\r]/.test(x) ? `'${x}` : x).replace(/"/g, '""')}"`;
    const rows = [["Name", "Email", "Reason", "Used a similar app", "App", "Status", "Sent", "Joined as"], ...data.answers.map((a) => [a.name, a.email, a.reason, a.used ? "Yes" : "No", a.app, a.status, a.at, a.handle ? `@${a.handle}` : ""])];
    const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "traax-beta-answers.csv" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <main className="beta mx-auto min-h-[100svh] max-w-[820px] px-5 pb-28 pt-7">
      <header className="flex items-center justify-between">
        <Wordmark height={15} color="#000" accent="#8FD021" />
        {download && data.answers.length ? <button className="quiet" onClick={csv}>Download list</button> : null}
      </header>
      <h1 className="display mt-12">Beta answers</h1>
      <p className="mt-3 text-[17px] font-semibold">
        {n("new")} waiting, {n("accepted")} accepted, {joined} joined.
      </p>
      {error ? <p role="alert" className="mt-5 rounded-[14px] border border-black px-4 py-3 text-[15px] font-bold">{error.text}</p> : null}

      <div role="tablist" aria-label="Answers" className="mt-9 flex gap-2">
        {TABS.map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={cn("tab", tab === k && "is-on")} onClick={() => setTab(k)}>
            {t} <span className="tabular-nums">{n(k)}</span>
          </button>
        ))}
      </div>

      <ul className="mt-6 border-t border-[#d2d2d7]">
        {list.length === 0 ? (
          <li className="py-14 text-center text-[17px] font-semibold">{tab === "new" ? "No one is waiting. New answers show up here." : "Nobody here yet."}</li>
        ) : null}
        {list.map((a) => (
          <li key={a.id} className="border-b border-[#d2d2d7] py-7">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-[22px] font-bold tracking-[-0.025em] [overflow-wrap:anywhere]">{a.name}</h2>
              <p className="text-[14px] font-medium">{day(a.at)}</p>
            </div>
            <p className="mt-0.5 select-all text-[15px] font-semibold [overflow-wrap:anywhere]">{a.email}</p>
            <p className="mt-3 max-w-[62ch] whitespace-pre-wrap text-[17px] font-medium leading-snug [overflow-wrap:anywhere]">{a.reason}</p>
            <p className="mt-3 text-[15px] font-bold [overflow-wrap:anywhere]">{a.used ? `Has used ${a.app}` : "First app of this kind"}</p>

            {a.status === "accepted" && a.code && !a.joinedAt ? (
              <Invite
                name={a.name}
                code={a.code}
                origin={origin}
                mail={{ to: a.email, sentAt: a.sentAt, ready: data.mail, send: (again) => api.send(a.id, again).then(load) }}
              />
            ) : null}
            {a.joinedAt ? <p className="mt-4 rounded-[14px] bg-[#A3E635] px-4 py-3 text-[15px] font-bold">Joined{a.handle ? ` as @${a.handle}` : ""}, {day(a.joinedAt)}</p> : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {a.status === "new" ? (
                <>
                  <button className="solid" disabled={!!busy} onClick={() => run(`a${a.id}`, () => api.accept(a.id)).then(() => setTab("accepted"))}>{busy === `a${a.id}` ? "Making the link" : "Accept"}</button>
                  <button className="quiet" disabled={!!busy} onClick={() => run(`d${a.id}`, () => api.decline(a.id))}>Not now</button>
                </>
              ) : !a.joinedAt ? (
                <button className="quiet" disabled={!!busy} onClick={() => run(`r${a.id}`, () => api.reset(a.id))}>{a.status === "accepted" ? "Take back the invite" : "Move back to new"}</button>
              ) : null}
              {ask === a.id ? (
                <>
                  <button className="solid" disabled={!!busy} onClick={() => run(`x${a.id}`, () => api.remove(a.id))}>Yes, delete</button>
                  <button className="quiet" onClick={() => setAsk("")}>Keep</button>
                </>
              ) : (
                <button className="bare" onClick={() => setAsk(a.id)} aria-label={`Delete the answer from ${a.name}`}>Delete</button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-16">
        <h2 className="text-[26px] font-bold tracking-[-0.03em]">Invite someone directly</h2>
        <p className="mt-1.5 max-w-[52ch] text-[17px] font-medium leading-snug">Make a link for a friend who never filled in the form. It works once, like the others.</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const t = label.trim();
            if (t) void run("link", () => api.addLink(t)).then(() => setLabel(""));
          }}
        >
          <input id="friend" aria-label="Name of your friend" placeholder="Name" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} className="h-[48px] min-w-0 flex-1 rounded-[14px] border border-[#86868b] bg-white px-4 text-[17px] font-semibold text-black outline-none placeholder:text-[#6e6e73] focus:border-black" />
          <button className="solid !h-[48px]" disabled={!!busy || !label.trim()}>Make link</button>
        </form>
        <ul className="mt-2">
          {data.links.map((l) => (
            <li key={l.code} className="border-b border-[#d2d2d7] py-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[17px] font-bold [overflow-wrap:anywhere]">{l.label}</h3>
                {l.joinedAt ? <p className="rounded-full bg-[#A3E635] px-3 py-1 text-[14px] font-bold">Joined{l.handle ? ` as @${l.handle}` : ""}</p> : <button className="bare" disabled={!!busy} onClick={() => run(`l${l.code}`, () => api.removeLink(l.code))}>Remove</button>}
              </div>
              {l.joinedAt ? null : <Invite name={l.label} code={l.code} origin={origin} />}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 rounded-[22px] bg-[#f5f5f7] p-6">
        <h2 className="text-[26px] font-bold tracking-[-0.03em]">{data.open ? "Sign up is open to everyone" : "Sign up is invite only"}</h2>
        <p className="mt-1.5 max-w-[52ch] text-[17px] font-medium leading-snug">
          {data.open ? "Anyone who opens TRAAX can make an account." : "A new account needs one of your links. People who already have an account sign in as usual. Open it on launch day."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {ask === "open" ? (
            <>
              <button className="solid" disabled={!!busy} onClick={() => run("open", () => api.setOpen(!data.open))}>{data.open ? "Yes, lock it" : "Yes, open it"}</button>
              <button className="quiet" onClick={() => setAsk("")}>Cancel</button>
            </>
          ) : (
            <button className="solid" onClick={() => setAsk("open")}>{data.open ? "Back to invite only" : "Open to everyone"}</button>
          )}
        </div>
      </section>
    </main>
  );
}
