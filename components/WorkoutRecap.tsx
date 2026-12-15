"use client";

import { Activity, Dumbbell, Timer, Trophy } from "lucide-react";
import type { Category, PostExercise } from "@/lib/types";
import { cx, fmtNum } from "@/lib/utils";
import { Monogram } from "./Logo";

export interface RecapData {
  title: string;
  kind: Category;
  durationMin: number;
  volume: number;
  distanceKm?: number;
  exercises: PostExercise[];
  pr?: string;
}

const KIND = {
  gym: { label: "Strength", color: "#A3E635", icon: Dumbbell },
  cardio: { label: "Cardio", color: "#5ED6B4", icon: Activity },
  sports: { label: "Sports", color: "#F59E0B", icon: Trophy },
} as const;

/** How hard one exercise was, read from its summary line, so the bars compare inside one workout. */
function effort(detail: string): { sets: number; score: number } {
  const sets = Number(/(\d+)\s*sets?/.exec(detail)?.[1] ?? 0);
  const kg = Number(/([\d.]+)\s*kg/.exec(detail)?.[1] ?? 0);
  const reps = Number(/(\d+)\s*reps/.exec(detail)?.[1] ?? 0);
  const km = Number(/([\d.]+)\s*km/.exec(detail)?.[1] ?? 0);
  const min = Number(/(\d+)\s*min/.exec(detail)?.[1] ?? 0);
  const pts = Number(/(\d+)\s*pts/.exec(detail)?.[1] ?? 0);
  const score = sets
    ? sets * Math.max(1, kg) * Math.max(1, reps)
    : km
      ? km * 10
      : pts || min || 1;
  return { sets, score };
}

/**
 * The visual for a shared workout: the main number, the supporting stats and every
 * exercise with a bar showing where the work went. Used in the feed and the share sheet.
 */
export function WorkoutRecap({
  data,
  className,
  maxRows = 5,
  stats = true,
}: {
  data: RecapData;
  className?: string;
  maxRows?: number;
  /** false when a route card above already shows the numbers */ stats?: boolean;
}) {
  const k = KIND[data.kind] ?? KIND.gym;
  const rows = data.exercises.map((e) => ({ ...e, ...effort(e.detail) }));
  const top = Math.max(1, ...rows.map((r) => r.score));
  const totalSets = rows.reduce((a, r) => a + r.sets, 0);
  const hero = data.distanceKm
    ? {
        v: data.distanceKm.toFixed(data.distanceKm >= 10 ? 1 : 2),
        u: "km",
        l: "Distance",
      }
    : data.volume
      ? { v: fmtNum(data.volume), u: "kg", l: "Volume" }
      : { v: String(data.durationMin), u: "min", l: "Duration" };
  const side = [
    hero.l !== "Duration" && {
      icon: Timer,
      v: `${data.durationMin} min`,
      l: "Duration",
    },
    {
      icon: k.icon,
      v: String(rows.length),
      l: rows.length === 1 ? "Exercise" : "Exercises",
    },
    totalSets > 0 && { icon: Dumbbell, v: String(totalSets), l: "Sets" },
  ].filter(Boolean) as { icon: typeof Timer; v: string; l: string }[];
  const shown = rows.slice(0, maxRows);
  const more = rows.length - shown.length;

  return (
    <div
      className={cx("relative overflow-hidden", className)}
      style={{
        background: `radial-gradient(120% 90% at 100% 0%, ${k.color}26, transparent 55%), linear-gradient(160deg, rgba(20,30,27,.95), rgba(9,14,13,.96))`,
      }}
    >
      {/* big faint monogram as texture */}
      <Monogram
        size={190}
        color="rgba(255,255,255,.035)"
        accent={`${k.color}14`}
        className="pointer-events-none absolute -bottom-10 -right-6"
      />

      <div className="relative p-4 md:p-5">
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide"
            style={{ background: `${k.color}1f`, color: k.color }}
          >
            <k.icon size={13} /> {k.label}
          </span>
        </div>

        {stats && (
          <>
            <div className="mt-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-muted">
                {hero.l}
              </div>
              <div
                className="num mt-1 leading-none"
                style={{ color: k.color, fontSize: "clamp(46px, 14vw, 64px)" }}
              >
                {hero.v}
                <span className="ml-1 text-xl text-zinc-400">{hero.u}</span>
              </div>
            </div>
            <div
              className="mt-4 grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${side.length}, minmax(0, 1fr))`,
              }}
            >
              {side.map((s) => (
                <div
                  key={s.l}
                  className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2"
                >
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted">
                    <s.icon
                      size={12}
                      className="shrink-0"
                      style={{ color: k.color }}
                    />
                    <span className="truncate">{s.l}</span>
                  </div>
                  <div className="num mt-0.5 text-xl text-zinc-100">{s.v}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {shown.length > 0 && (
          <ol
            className={cx(
              "grid gap-2.5",
              stats ? "mt-4 border-t border-white/[0.06] pt-4" : "mt-3",
            )}
          >
            {shown.map((r, i) => (
              <li
                key={i}
                className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1"
              >
                <span className="num text-sm text-dim">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="truncate text-sm font-semibold text-zinc-100">
                  {r.name}
                </span>
                <span className="tnum text-right text-xs text-muted">
                  {r.detail}
                </span>
                <span />
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${Math.max(8, (r.score / top) * 100)}%`,
                      background: `linear-gradient(90deg, ${k.color}99, ${k.color})`,
                    }}
                  />
                </span>
              </li>
            ))}
            {more > 0 && (
              <li className="pl-8 text-xs text-muted">
                {more === 1 ? "+1 more exercise" : `+${more} more exercises`}
              </li>
            )}
          </ol>
        )}

        {data.pr && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber/25 bg-amber/[0.07] px-3 py-2 text-xs text-amber">
            <Trophy size={14} className="shrink-0" />
            <span className="truncate" translate="no">
              {data.pr}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
