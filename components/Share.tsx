'use client';

import { CalendarCheck, Camera, Flame, Globe2, Loader2, MapPin, Medal, Share2, Timer, Users, Weight, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { findExercise } from '@/lib/exercises';
import { api, errorText } from '@/lib/api';
import { useStore } from '@/lib/store';
import type { Post, WorkoutLog } from '@/lib/types';
import { fmtDuration, fmtNum, workoutDistance, workoutKind } from '@/lib/utils';
import { downsample } from '@/lib/gps';
import { DualCamera, DualPhoto, type DualShot } from './DualCamera';
import { RouteCard } from './LiveTracking';
import { Modal, Toggle, useToast } from './ui';
import { WorkoutRecap, type RecapData } from './WorkoutRecap';

export function describeEntries(log: WorkoutLog, custom = [] as Parameters<typeof findExercise>[1]) {
  return log.entries.map((e) => {
    const ex = findExercise(e.exerciseId, custom);
    let detail = '';
    if (e.sets.length) {
      const top = e.sets.reduce((a, s) => (s.weight * s.reps > a.weight * a.reps ? s : a), e.sets[0]);
      detail = `${e.sets.length} sets · ${top.weight > 0 ? `${top.weight} kg × ` : ''}${top.reps} reps`;
    } else if (e.cardio) detail = `${e.cardio.distanceKm.toFixed(1)} km · ${Math.round(e.cardio.durationSec / 60)} min`;
    else if (e.racket) detail = `${e.racket.sets.map((s) => s.join('-')).join(', ')}`;
    else if (e.golf) detail = `${e.golf.strokes.reduce((a, b) => a + b, 0)} strokes`;
    else if (e.court) detail = `${e.court.points} pts · ${e.court.sprints} sprints`;
    else if (e.durationMin) detail = `${e.durationMin} min`;
    return { name: ex.name, detail };
  });
}

export function ShareModal({ log, open, onClose }: { log: WorkoutLog | null; open: boolean; onClose: () => void }) {
  const { state, update, refreshSocial } = useStore();
  const toast = useToast();
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState(state.user.gym);
  const [busy, setBusy] = useState(false);
  const [privacy, setPrivacy] = useState<'mutuals' | 'public'>('mutuals');
  const [camera, setCamera] = useState(false);
  const [shot, setShot] = useState<DualShot | null>(null);
  if (!log) return null;
  const kind = workoutKind(log, state.customExercises);
  const dist = workoutDistance(log);
  const segs = log.entries.flatMap((e) => e.cardio?.segments ?? []).filter((x) => x.length > 1);
  const route = downsample(segs.flat(), 250);
  const scene: Post['scene'] = kind === 'gym' ? 'gym' : log.entries.some((e) => e.racket) ? 'padel' : log.entries.some((e) => e.court) ? 'court' : 'run';
  const sportish = log.entries.some((e) => e.racket || e.court || e.golf);
  const recap: RecapData = {
    title: log.title,
    kind: kind === 'gym' || kind === 'both' ? 'gym' : sportish ? 'sports' : 'cardio',
    durationMin: Math.round(log.durationSec / 60),
    volume: log.volume,
    distanceKm: dist || undefined,
    exercises: describeEntries(log, state.customExercises),
    pr: log.prs[0],
  };

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api('POST', '/api/posts', {
        title: log.title,
        caption: caption.trim() || `${log.title} done`,
        kind: kind === 'gym' || kind === 'both' ? 'gym' : sportish ? 'sports' : 'cardio',
        durationMin: Math.round(log.durationSec / 60),
        volume: log.volume,
        distanceKm: dist || undefined,
        exercises: describeEntries(log, state.customExercises),
        privacy,
        location: location.trim(),
        scene,
        pr: log.prs[0],
        route: route.length > 1 ? route : undefined,
        durationSec: log.durationSec,
        media: shot ? { a: shot.a, b: shot.b } : undefined,
      });
      setShot(null);
      update((d) => {
        d.xp += 10;
      });
      await refreshSocial();
      toast('Shared to your Social Feed', 'cyan');
      onClose();
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share Workout"
      subtitle="Post to your mutuals’ feed"
      footer={
        <button className="btn-primary h-12 w-full text-base" onClick={() => void share()} disabled={busy}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />} {busy ? 'Sharing' : 'Share Workout'}
        </button>
      }
    >
      <div className="grid gap-4 p-5">
        <div className="overflow-hidden rounded-2xl border border-line bg-raised">
          <div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="truncate font-semibold">{log.title}</div>
            <span className="shrink-0 text-[11px] text-muted">Preview</span>
          </div>
          {shot ? (
            <DualPhoto srcA={shot.a} srcB={shot.b} saveName="TRAAX-photo" run={dist > 0 ? { distanceKm: dist, durationSec: log.durationSec, route: route.length > 1 ? route : undefined } : null} />
          ) : (
            route.length > 1 && <RouteCard segments={segs} distanceKm={dist} durationSec={log.durationSec} title={log.title} mapClassName="h-52" />
          )}
          <WorkoutRecap data={recap} maxRows={shot ? 3 : 5} stats={route.length < 2 && !(shot && dist > 0)} className="border-t border-white/[0.05]" />
        </div>
        <p className="-mt-2 text-xs text-muted">Your workout recap is always shared. A dual photo is the only picture you can add.</p>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button className="btn-ghost" onClick={() => setCamera(true)}>
            <Camera size={16} /> {shot ? 'Retake Dual Photo' : 'Add Dual Photo'}
          </button>
          {shot && (
            <button className="btn-ghost px-3" onClick={() => setShot(null)} aria-label="Remove photo">
              <X size={16} />
            </button>
          )}
        </div>
        <DualCamera
          open={camera}
          onClose={() => setCamera(false)}
          onDone={(s) => {
            setShot(s);
            setCamera(false);
          }}
        />
        <div>
          <label className="label" htmlFor="cap">
            Caption
          </label>
          <textarea id="cap" className="input min-h-[84px] resize-none" placeholder="How did it go?" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={280} />
        </div>
        <div>
          <label className="label" htmlFor="loc">
            Gym or court
          </label>
          <div className="relative">
            <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-lime" />
            <input id="loc" className="input pl-9" placeholder="Where did you train?" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-line bg-raised p-3">
          <div className="flex items-center gap-3">
            {privacy === 'mutuals' ? <Users size={18} className="text-lime" /> : <Globe2 size={18} className="text-cyan" />}
            <div>
              <div className="text-sm font-semibold">{privacy === 'mutuals' ? 'Mutuals Only' : 'Public'}</div>
              <div className="text-xs text-muted">{privacy === 'mutuals' ? 'Only mutual friends can see this post' : 'Anyone on TRAAX can see this post'}</div>
            </div>
          </div>
          <Toggle checked={privacy === 'mutuals'} onChange={(v) => setPrivacy(v ? 'mutuals' : 'public')} label="Mutuals only" />
        </div>
      </div>
    </Modal>
  );
}

export function SummaryModal() {
  const { state, update } = useStore();
  const router = useRouter();
  const [sharing, setSharing] = useState(false);
  const log = state.workouts.find((w) => w.id === state.lastSummaryId) ?? null;
  const close = () => update((d) => (d.lastSummaryId = null));
  const dist = log ? workoutDistance(log) : 0;
  const gps = log?.entries.find((e) => e.cardio && e.cardio.distanceKm > 0);
  return (
    <>
      <Modal
        open={!!log && !sharing}
        onClose={close}
        title="Workout Complete"
        subtitle={log ? `${log.title} · saved to your calendar` : undefined}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button
              className="btn-ghost"
              onClick={() => {
                close();
                router.push('/calendar');
              }}
            >
              <CalendarCheck size={16} /> View Calendar
            </button>
            <button className="btn-primary" onClick={() => setSharing(true)}>
              <Share2 size={16} /> Share to Feed
            </button>
          </div>
        }
      >
        {log && (
          <div className="p-5">
            {gps?.cardio?.segments?.some((s) => s.length > 1) && <RouteCard segments={gps.cardio.segments} distanceKm={dist} durationSec={log.durationSec} title={log.title} className="mb-4 rounded-2xl" mapClassName="h-52" />}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { icon: Timer, label: 'Duration', value: fmtDuration(log.durationSec), c: '#e4e4e7' },
                { icon: Weight, label: 'Volume', value: `${fmtNum(log.volume)} kg`, c: '#A3E635' },
                { icon: Flame, label: 'Calories', value: `${fmtNum(log.calories)} kcal`, c: '#F59E0B' },
                { icon: Medal, label: dist ? 'Distance' : 'New PRs', value: dist ? `${dist.toFixed(2)} km` : String(log.prs.length), c: '#5ED6B4' },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-line bg-raised p-3">
                  <s.icon size={16} style={{ color: s.c }} />
                  <div className="tnum mt-2 text-lg font-bold">{s.value}</div>
                  <div className="text-[11px] uppercase tracking-wide text-muted">{s.label}</div>
                </div>
              ))}
            </div>
            {log.prs.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber/30 bg-amber/5 p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber">
                  <Medal size={16} /> Personal Record badges
                </div>
                <ul className="mt-2 grid gap-1 text-sm">
                  {log.prs.map((p) => (
                    <li key={p} className="tnum flex items-center gap-2">
                      <Medal size={14} className="text-amber" /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-4">
              <div className="eyebrow mb-2">Exercises</div>
              <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
                {describeEntries(log, state.customExercises).map((e, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span className="truncate font-medium">{e.name}</span>
                    <span className="tnum shrink-0 text-muted">{e.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
      <ShareModal
        log={log}
        open={sharing}
        onClose={() => {
          setSharing(false);
          close();
        }}
      />
    </>
  );
}
