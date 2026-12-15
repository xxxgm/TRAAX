'use client';

import { Activity, AlertTriangle, Bike, CheckCircle2, Dumbbell, Flame, Footprints, HeartPulse, PieChart, Route, Stethoscope, Trophy, Waves } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ALL_MUSCLES, findExercise, MUSCLE_LABEL } from '@/lib/exercises';
import { acwr, hrZones, inRange, pushPull, RANGES, setsPerGroup, type RangeKey, vo2max, weeklyLoads } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Muscle } from '@/lib/types';
import { bestE1RM, computeRecovery, cx, dayKey, entryMinutes, epley, fmtDate, fmtNum, fmtPace, recoveryColor, recoveryLabel } from '@/lib/utils';
import { BodyPair } from '../BodyMap';
import { BarChart, Donut, LineChart, Radar } from '../charts';
import { DeloadPlanner } from '../RoutineModals';
import { CardHead, Modal, Progress, Segmented, useToast } from '../ui';
import { SplitText } from '../motion';

export function AnalyticsView() {
  const { state } = useStore();
  const [range, setRange] = useState<RangeKey>('1M');
  const [soreOpen, setSoreOpen] = useState(false);
  const now = useMemo(() => Date.now(), []);
  const days = RANGES[range];
  const ws = useMemo(() => inRange(state.workouts, now, days), [state.workouts, now, days]);
  const prevWs = useMemo(() => state.workouts.filter((w) => {
    const age = now - new Date(w.date).getTime();
    return age > days * 86400000 && age <= 2 * days * 86400000;
  }), [state.workouts, now, days]);
  const cx0 = state.customExercises;

  useEffect(() => {
    if (window.location.hash === '#recovery') {
      const el = document.getElementById('recovery');
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    }
  }, []);

  // KPIs
  const volume = ws.reduce((a, w) => a + w.volume, 0);
  const dist = ws.reduce((a, w) => a + w.entries.reduce((b, e) => b + (e.cardio?.distanceKm ?? 0), 0), 0);
  const kcal = ws.reduce((a, w) => a + w.calories, 0);
  const gymSessions = ws.filter((w) => w.entries.some((e) => findExercise(e.exerciseId, cx0).category === 'gym')).length;
  const otherSessions = ws.length - gymSessions;
  const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : 0);

  // Recovery
  const rec = useMemo(() => computeRecovery(state.workouts, Date.now(), cx0), [state.workouts, cx0]);
  const latestSore = state.soreness[state.soreness.length - 1];
  const soreToday = latestSore && latestSore.date === dayKey(new Date()) ? latestSore.levels : {};
  const recList = ALL_MUSCLES.map((m) => ({ m, ...rec[m] })).sort((a, b) => a.pct - b.pct);
  const counts = { f: recList.filter((r) => r.pct <= 40).length, r: recList.filter((r) => r.pct > 40 && r.pct < 80).length, g: recList.filter((r) => r.pct >= 80).length };

  // Balance
  const sets = setsPerGroup(ws, cx0);
  const weeksInRange = Math.max(1, days / 7);
  const axes = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core'] as const;
  const weekly = axes.map((a) => sets[a] / weeksInRange);
  const maxW = Math.max(12, ...weekly);
  const pp = pushPull(ws, cx0);

  // Strength
  const strengthIds = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of state.workouts) for (const e of w.entries) if (e.sets.some((s) => s.weight > 0)) m.set(e.exerciseId, (m.get(e.exerciseId) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }, [state.workouts]);
  const [lift, setLift] = useState(strengthIds.includes('barbell-bench-press') ? 'barbell-bench-press' : strengthIds[0] ?? '');
  const liftSeries = useMemo(() => {
    const pts: { d: string; v: number }[] = [];
    for (const w of [...ws].sort((a, b) => a.date.localeCompare(b.date))) {
      const e = w.entries.find((x) => x.exerciseId === lift);
      if (!e) continue;
      const best = Math.max(0, ...e.sets.filter((s) => s.done && s.tag !== 'W').map((s) => epley(s.weight, s.reps)));
      if (best > 0) pts.push({ d: fmtDate(w.date), v: Math.round(best * 10) / 10 });
    }
    return pts;
  }, [ws, lift]);
  const prs = strengthIds
    .map((id) => ({ id, name: findExercise(id, cx0).name, v: bestE1RM(state.workouts, id) }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 6);

  // Cardio
  const runs = ws.flatMap((w) => w.entries.filter((e) => e.cardio && e.cardio.distanceKm > 0 && findExercise(e.exerciseId, cx0).pose === 'run'));
  const cardioSessions = [...ws]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((w) => w.entries.filter((e) => e.cardio && e.cardio.distanceKm > 0).map((e) => ({ w, e })));
  const zones = hrZones(ws);
  const vo2 = vo2max(inRange(state.workouts, now, 90));
  const sportMap = new Map<string, { mins: number; km: number; n: number }>();
  for (const w of ws)
    for (const e of w.entries) {
      const ex = findExercise(e.exerciseId, cx0);
      if (ex.category === 'gym') continue;
      const cur = sportMap.get(ex.name) ?? { mins: 0, km: 0, n: 0 };
      cur.mins += entryMinutes(e);
      cur.km += e.cardio?.distanceKm ?? 0;
      cur.n += 1;
      sportMap.set(ex.name, cur);
    }
  const sports = [...sportMap.entries()].sort((a, b) => b[1].mins - a[1].mins);

  // Load
  const loads = weeklyLoads(state.workouts, new Date(), 8);
  const ratio = acwr(state.workouts, Date.now());
  const over = ratio.ratio > 1.3;
  const under = ratio.ratio > 0 && ratio.ratio < 0.8;

  return (
    <div className="grid gap-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="eyebrow">Gym, cardio and sports performance</div>
          <h1 className="display-i mt-1 text-[40px] md:text-[50px]">
            <SplitText text="Analytics" />
          </h1>
        </div>
        <Segmented options={['7D', '1M', '3M', '1Y'] as const} value={range} onChange={setRange} />
      </div>

      {/* KPI */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.1fr)]">
        {[
          { l: 'Total Workouts', v: fmtNum(ws.length), d: pct(ws.length, prevWs.length), icon: Activity, c: '#e4e4e7' },
          { l: 'Total Volume', v: `${fmtNum(volume)}`, u: 'kg', d: pct(volume, prevWs.reduce((a, w) => a + w.volume, 0)), icon: Dumbbell, c: '#A3E635' },
          { l: 'Cardio Distance', v: dist.toFixed(1), u: 'km', d: pct(dist, prevWs.reduce((a, w) => a + w.entries.reduce((b, e) => b + (e.cardio?.distanceKm ?? 0), 0), 0)), icon: Route, c: '#5ED6B4' },
          { l: 'Active Calories', v: fmtNum(kcal), u: 'kcal', d: pct(kcal, prevWs.reduce((a, w) => a + w.calories, 0)), icon: Flame, c: '#F59E0B' },
        ].map((k) => (
          <div key={k.l} className="card p-4">
            <div className="flex items-center justify-between text-xs text-muted">
              {k.l}
              <k.icon size={16} style={{ color: k.c }} />
            </div>
            <div className="tnum mt-2 text-2xl font-bold">
              {k.v}
              {k.u && <span className="ml-1 text-sm font-medium text-muted">{k.u}</span>}
            </div>
            <div className={cx('tnum mt-1 text-xs', k.d >= 0 ? 'text-lime' : 'text-alert')}>
              {k.d >= 0 ? '▲' : '▼'} {Math.abs(k.d)}% vs previous {range}
            </div>
          </div>
        ))}
        <div className="card col-span-2 p-4 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-muted">
            Consistency
            <PieChart size={16} className="text-cyan" />
          </div>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <Donut size={64} thickness={9} segments={[{ value: gymSessions, color: '#A3E635' }, { value: otherSessions, color: '#5ED6B4' }]}>
              <div className="tnum text-base font-bold">{ws.length}</div>
            </Donut>
            <div className="grid min-w-[92px] flex-1 gap-1.5 text-xs">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-lime" />
                <span className="truncate text-zinc-300">Gym</span>
                <span className="tnum ml-auto font-semibold">{gymSessions}</span>
              </div>
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-cyan" />
                <span className="truncate text-zinc-300">Cardio</span>
                <span className="tnum ml-auto font-semibold">{otherSessions}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recovery */}
      <section id="recovery" className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="card p-5">
          <CardHead
            title="Muscle Condition & Recovery Map"
            sub="Computed live from your logged workouts"
            action={
              <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setSoreOpen(true)}>
                <Stethoscope size={14} /> Soreness Check-In
              </button>
            }
          />
          <div className="mx-auto max-w-md">
            <BodyPair colorFor={(m) => recoveryColor(rec[m].pct)} />
          </div>
          <div className="mt-4 grid gap-2">
            {[
              { l: 'Fatigued', r: '0 to 40%', n: counts.f, c: '#EF4444' },
              { l: 'Recovering', r: '41 to 79%', n: counts.r, c: '#F59E0B' },
              { l: 'Fresh', r: '80 to 100%', n: counts.g, c: '#A3E635' },
            ].map((x) => (
              <div key={x.l} className="grid grid-cols-[110px_1fr_70px] items-center gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded" style={{ background: x.c }} /> {x.l}
                </span>
                <Progress value={(x.n / 18) * 100} color={x.c} height={8} />
                <span className="tnum text-right text-xs text-muted">
                  {x.n} · {x.r}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <CardHead title="Recovery Countdown" sub="Per muscle group, lowest first" />
          <ul className="grid max-h-[560px] gap-1.5 overflow-y-auto pr-1">
            {recList.map((r) => (
              <li key={r.m} className="grid grid-cols-[1fr_auto] items-center gap-x-3 rounded-xl border border-line bg-raised px-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {MUSCLE_LABEL[r.m]}
                    {soreToday[r.m] ? <span className="rounded bg-alert/15 px-1.5 text-[10px] font-semibold text-alert">sore {soreToday[r.m]}/5</span> : null}
                  </div>
                  <Progress className="mt-1.5" value={r.pct} color={recoveryColor(r.pct)} height={5} />
                </div>
                <div className="text-right">
                  <div className="tnum text-sm font-bold" style={{ color: recoveryColor(r.pct) }}>
                    {r.pct}%
                  </div>
                  <div className="tnum text-[11px] text-muted">{r.pct >= 80 ? (r.pct >= 100 ? recoveryLabel(r.pct) : `100% in ${r.hoursToFull}h`) : `Ready in ${r.hoursToReady}h`}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Balance */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="card p-5">
          <CardHead title="Muscle Volume & Balance" sub="Avg weekly working sets" />
          <Radar axes={[...axes]} values={weekly.map((v) => v / maxW)} />
          <div className="tnum mt-2 grid grid-cols-4 gap-1 text-center text-[11px] text-muted">
            {axes.slice(0, 4).map((a, i) => (
              <div key={a}>
                <div className="font-semibold text-zinc-200">{weekly[i].toFixed(1)}</div>
                {a}
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <CardHead title="Push vs Pull · Upper vs Lower" sub={`Working sets in ${range}`} />
          {[
            { a: 'Push', av: pp.push, b: 'Pull', bv: pp.pull },
            { a: 'Upper', av: pp.upper, b: 'Lower', bv: pp.lower },
          ].map((x) => {
            const tot = x.av + x.bv || 1;
            const ratioTxt = x.bv ? (x.av / x.bv).toFixed(2) : '-';
            return (
              <div key={x.a} className="mb-5">
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-semibold text-lime">
                    {x.a} {x.av}
                  </span>
                  <span className="tnum text-xs text-muted">ratio {ratioTxt}</span>
                  <span className="font-semibold text-cyan">
                    {x.bv} {x.b}
                  </span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full">
                  <div className="bg-lime" style={{ width: `${(x.av / tot) * 100}%` }} />
                  <div className="bg-cyan" style={{ width: `${(x.bv / tot) * 100}%` }} />
                </div>
              </div>
            );
          })}
          <p className="text-xs text-muted">{Math.abs(pp.push - pp.pull) / Math.max(1, pp.push + pp.pull) > 0.15 ? 'Imbalance above 15%. Add sets to the lower side next week.' : 'Balanced. Keep the ratio between 0.85 and 1.15.'}</p>
          <div className="mt-4">
            <BarChart height={150} data={axes.map((a, i) => ({ label: a.slice(0, 3), value: Math.round(weekly[i] * 10) / 10, color: weekly[i] < 6 ? '#F59E0B' : '#A3E635' }))} yFormat={(v) => v.toFixed(0)} />
          </div>
        </div>
        <div className="card p-5">
          <CardHead title="Personal Records" sub="Best estimated 1RM (Epley)" action={<Trophy size={18} className="text-amber" />} />
          <ul className="grid gap-2">
            {prs.map((p, i) => (
              <li key={p.id}>
                <button onClick={() => setLift(p.id)} className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors', lift === p.id ? 'border-lime/50 bg-lime/[0.06]' : 'border-line bg-raised')}>
                  <span className={cx('tnum grid h-7 w-7 place-items-center rounded-lg text-xs font-black', i === 0 ? 'bg-amber text-obsidian' : 'bg-surface text-zinc-400')}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                  <span className="tnum font-bold">{Math.round(p.v)} kg</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Strength progression */}
      <section className="card p-5">
        <CardHead
          title="Strength Progress · Estimated 1RM"
          sub={findExercise(lift, cx0).name}
          action={
            <select className="input w-auto py-1.5 text-sm" value={lift} onChange={(e) => setLift(e.target.value)} aria-label="Exercise">
              {strengthIds.map((id) => (
                <option key={id} value={id}>
                  {findExercise(id, cx0).name}
                </option>
              ))}
            </select>
          }
        />
        {liftSeries.length > 0 ? (
          <LineChart series={[{ values: liftSeries.map((p) => p.v), color: '#A3E635', fill: true, label: 'e1RM' }]} labels={liftSeries.map((p) => p.d)} yFormat={(v) => v.toFixed(Math.abs(v) < 200 ? 1 : 0)} />
        ) : (
          <p className="py-10 text-center text-sm text-muted">No sessions for this lift in the selected range.</p>
        )}
      </section>

      {/* Cardio */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <CardHead title="Cardio & Sports Analytics" sub="Distance per session and average pace" />
          {cardioSessions.length ? (
            <LineChart
              series={[
                { values: cardioSessions.map(({ e }) => e.cardio!.distanceKm), color: '#5ED6B4', fill: true, label: 'km' },
              ]}
              labels={cardioSessions.map(({ w }) => fmtDate(w.date))}
              yFormat={(v) => v.toFixed(1)}
              minZero
            />
          ) : (
            <p className="py-10 text-center text-sm text-muted">No GPS or distance sessions in this range.</p>
          )}
          {cardioSessions.length > 0 && (
            <div className="tnum mt-2 flex flex-wrap gap-4 text-xs text-muted">
              <span>
                Avg running pace{' '}
                <b className="text-cyan">
                  {runs.length ? fmtPace(runs.reduce((a, e) => a + e.cardio!.durationSec, 0) / Math.max(0.01, runs.reduce((a, e) => a + e.cardio!.distanceKm, 0))) : '--:--'}
                  /km
                </b>
              </span>
              <span>
                Longest <b className="text-zinc-200">{Math.max(...cardioSessions.map(({ e }) => e.cardio!.distanceKm)).toFixed(1)} km</b>
              </span>
            </div>
          )}
        </div>
        <div className="card p-5">
          <CardHead title={<span className="flex items-center gap-2"><HeartPulse size={16} className="text-alert" /> VO₂ Max score</span>} sub="Estimated from your best recent run" />
          <div className="flex items-end gap-3">
            <div className="tnum text-6xl font-black">{vo2 || '-'}</div>
            <div className="pb-2 text-sm text-muted">ml/kg/min</div>
          </div>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full">
            {['#EF4444', '#F59E0B', '#facc15', '#A3E635', '#5ED6B4'].map((c) => (
              <div key={c} className="flex-1" style={{ background: c }} />
            ))}
          </div>
          <div className="relative h-4">
            {vo2 > 0 && <span className="absolute top-0.5 h-3 w-0.5 bg-white" style={{ left: `${Math.min(100, Math.max(0, ((vo2 - 30) / 30) * 100))}%` }} />}
          </div>
          <div className="flex justify-between text-[10px] text-dim">
            <span>30 Poor</span>
            <span>45 Good</span>
            <span>60 Elite</span>
          </div>
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold">Heart Rate Zones 1 to 5</div>
            <BarChart
              height={140}
              data={zones.map((m, i) => ({ label: `Z${i + 1}`, value: m, color: ['#5ED6B4', '#A3E635', '#F59E0B', '#EF4444', '#71717a'][i] }))}
              yFormat={(v) => `${Math.round(v)}m`}
              showValues
            />
          </div>
        </div>
      </section>

      <section className="card p-5">
        <CardHead title="By Sport" sub={`Cardio & sports breakdown · ${range}`} />
        {sports.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sports.map(([name, s]) => (
              <div key={name} className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan/10 text-cyan">
                  {/cycl|bike/i.test(name) ? <Bike size={18} /> : /swim|surf/i.test(name) ? <Waves size={18} /> : /run|walk|hik/i.test(name) ? <Footprints size={18} /> : <Activity size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{name}</div>
                  <div className="tnum text-xs text-muted">{s.n} sessions</div>
                </div>
                <div className="tnum text-right">
                  <div className="font-bold">{s.km > 0 ? `${s.km.toFixed(1)} km` : `${(s.mins / 60).toFixed(1)} h`}</div>
                  <div className="text-[11px] text-muted">{Math.round(s.mins)} min</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted">No cardio or sports logged in this range.</p>
        )}
      </section>

      {/* Training load */}
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="card p-5">
          <CardHead
            title="Training Load & Fatigue"
            sub="Weekly load = minutes × session RPE"
            action={
              <span className={cx('tnum rounded-full px-2.5 py-1 text-xs font-bold', over ? 'bg-alert/15 text-alert' : under ? 'bg-cyan/15 text-cyan' : 'bg-lime/15 text-lime')}>
                ACWR {ratio.ratio.toFixed(2)}
              </span>
            }
          />
          <BarChart
            data={loads.map((l, i) => ({ label: `W${i + 1}`, value: l.load, color: i === loads.length - 1 ? (over ? '#EF4444' : '#A3E635') : '#4d7c0f' }))}
            refLine={{ value: ratio.chronic * 1.3, label: 'Overtraining line', color: '#EF4444' }}
            yFormat={(v) => fmtNum(v)}
            height={200}
          />
          <div className={cx('mt-4 flex gap-3 rounded-2xl border p-3', over ? 'border-alert/40 bg-alert/[0.06]' : 'border-lime/30 bg-lime/[0.05]')}>
            {over ? <AlertTriangle className="shrink-0 text-alert" size={20} /> : <CheckCircle2 className="shrink-0 text-lime" size={20} />}
            <div className="text-sm">
              <div className={cx('font-semibold', over ? 'text-alert' : 'text-lime')}>{over ? 'Overtraining alert' : under ? 'Detraining risk' : 'Load in the sweet spot'}</div>
              <p className="text-muted">
                {over
                  ? 'This week’s load is more than 30% above your 4-week average. Plan a deload week, halve your volume or drop intensity by 20%.'
                  : under
                    ? 'Load is well below your 4-week average. Add a session to keep adaptations going.'
                    : 'Acute to chronic ratio between 0.8 and 1.3. Keep progressing gradually.'}
              </p>
            </div>
          </div>
        </div>
        <DeloadPlanner />
      </section>

      <SorenessModal open={soreOpen} onClose={() => setSoreOpen(false)} />
    </div>
  );
}

function SorenessModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const today = dayKey(new Date());
  const existing = state.soreness.find((s) => s.date === today)?.levels ?? {};
  const [levels, setLevels] = useState<Partial<Record<Muscle, number>>>(existing);
  const [sel, setSel] = useState<Muscle | null>(null);
  const color = (n?: number) => (!n ? undefined : n <= 1 ? '#A3E635' : n <= 2 ? '#bef264' : n <= 3 ? '#F59E0B' : n <= 4 ? '#f97316' : '#EF4444');
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Soreness & Joint Pain Check-In"
      subtitle="Tap a muscle, then rate soreness 1 to 5"
      size="lg"
      footer={
        <button
          className="btn-primary w-full"
          onClick={() => {
            update((d) => {
              d.soreness = d.soreness.filter((s) => s.date !== today);
              d.soreness.push({ date: today, levels });
            });
            toast('Soreness check-in saved');
            onClose();
          }}
        >
          Save Check-In
        </button>
      }
    >
      <div className="grid gap-5 p-5 md:grid-cols-2">
        <BodyPair colorFor={(m) => color(levels[m])} onSelect={setSel} selected={sel} />
        <div>
          <div className="font-semibold">{sel ? MUSCLE_LABEL[sel] : 'Select a muscle'}</div>
          <div className="mt-3 grid grid-cols-6 gap-1.5">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                disabled={!sel}
                onClick={() => sel && setLevels((l) => ({ ...l, [sel]: n || undefined }))}
                className={cx('tnum rounded-xl border py-2.5 text-sm font-bold', sel && (levels[sel] ?? 0) === n ? 'border-white' : 'border-line')}
                style={{ background: n ? `${color(n)}33` : undefined, color: n ? color(n) : undefined }}
              >
                {n === 0 ? 'None' : n}
              </button>
            ))}
          </div>
          <ul className="mt-4 grid gap-1.5">
            {Object.entries(levels)
              .filter(([, v]) => v)
              .map(([m, v]) => (
                <li key={m} className="flex items-center justify-between rounded-xl border border-line bg-raised px-3 py-2 text-sm">
                  {MUSCLE_LABEL[m as Muscle]}
                  <span className="tnum font-bold" style={{ color: color(v) }}>
                    {v}/5
                  </span>
                </li>
              ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Sharp or joint pain that lasts more than a few days should be checked by a doctor or physiotherapist.</p>
        </div>
      </div>
    </Modal>
  );
}
