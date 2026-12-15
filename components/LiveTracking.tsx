'use client';

import { ChevronDown, ExternalLink, LocateFixed, MapPin, Radio } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type * as Leaflet from 'leaflet';
import { api } from '@/lib/api';
import { findExercise } from '@/lib/exercises';
import { flatten, GPS_RULES, haversine, round5, type LatLng } from '@/lib/gps';
import { mapsRouteUrl, mapsSearchUrl } from '@/lib/nutrition';
import { useNow, useStore } from '@/lib/store';
import type { Friend, LiveGps, LiveStatus } from '@/lib/types';
import { cx, fmtClock, fmtPace } from '@/lib/utils';
import { Avatar } from './ui';

// ------------------------------------------------------------------ map

type L = typeof Leaflet;
let leafletPromise: Promise<L> | null = null;
function loadLeaflet(): Promise<L> {
  if (!leafletPromise) leafletPromise = import('leaflet').then((m) => (m.default ?? m) as unknown as L);
  return leafletPromise;
}

// OpenStreetMap tiles need no API key. They are restyled dark in CSS (.traax-map .leaflet-tile-pane).
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Real map with the route drawn on top. Follows the latest point while live. */
export function LiveMap({ segments, live, className, interactive = true, here, mode = 'walking' }: { segments: LatLng[][]; live?: boolean; className?: string; interactive?: boolean; here?: LatLng | null; mode?: 'walking' | 'bicycling' }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const userMoved = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadLeaflet().then((Lf) => {
      if (!alive || !el.current || map.current) return;
      const m = Lf.map(el.current, { zoomControl: false, attributionControl: true, dragging: interactive, scrollWheelZoom: false, touchZoom: interactive, doubleClickZoom: interactive, boxZoom: false, keyboard: false });
      m.attributionControl.setPrefix(false);
      Lf.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19, crossOrigin: true }).addTo(m);
      m.setView([-8.65, 115.22], 13);
      m.on('dragstart', () => (userMoved.current = true));
      layer.current = Lf.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
  }, [interactive]);

  const pts = flatten(segments);
  const last = pts[pts.length - 1] ?? here ?? null;
  const key = `${pts.length}:${last?.join(',')}:${live}`;

  useEffect(() => {
    if (!ready) return;
    void loadLeaflet().then((Lf) => {
      const m = map.current;
      const g = layer.current;
      if (!m || !g) return;
      g.clearLayers();
      segments.forEach((seg) => {
        if (seg.length < 2) return;
        Lf.polyline(seg, { color: '#A3E635', weight: 14, opacity: 0.16, lineCap: 'round', lineJoin: 'round' }).addTo(g);
        Lf.polyline(seg, { color: '#A3E635', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(g);
      });
      if (pts[0]) Lf.circleMarker(pts[0], { radius: 6, color: '#0F3F3F', weight: 3, fillColor: '#FFFFFF', fillOpacity: 1 }).addTo(g);
      if (last) {
        Lf.marker(last, {
          icon: Lf.divIcon({ className: '', html: `<span class="gps-dot${live ? ' gps-dot-live' : ''}"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] }),
          interactive: false,
        }).addTo(g);
      }
      if (!userMoved.current || !interactive) {
        if (pts.length > 1 && !live) m.fitBounds(Lf.latLngBounds(pts), { padding: [28, 28], maxZoom: 17 });
        else if (last) m.setView(last, Math.max(m.getZoom(), 16), { animate: true });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  return (
    <div className={cx('traax-map relative isolate overflow-hidden bg-[#0d1513]', className)}>
      <div ref={el} className="absolute inset-0" />
      {last && (
        <a
          href={live || pts.length < 2 ? mapsSearchUrl(last.join(',')) : mapsRouteUrl(pts, mode)}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="glass absolute left-2 top-2 z-[500] flex h-8 items-center gap-1.5 rounded-full border border-white/10 px-3 text-[11.5px] font-semibold text-zinc-100"
        >
          <ExternalLink size={13} /> {live || pts.length < 2 ? 'Google Maps' : 'Route in Google Maps'}
        </a>
      )}
      {interactive && (
        <button
          type="button"
          aria-label="Center on my position"
          onClick={() => {
            userMoved.current = false;
            if (last && map.current) map.current.setView(last, 17, { animate: true });
          }}
          className="glass absolute right-2 top-2 z-[500] grid h-9 w-9 place-items-center rounded-full border border-white/10 text-zinc-200"
        >
          <LocateFixed size={16} />
        </button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ engine

type GpsState = 'idle' | 'locating' | 'ok' | 'denied' | 'unavailable' | 'insecure';
const gpsListeners = new Set<(s: GpsState, acc: number | null, here: LatLng | null) => void>();
let gpsSnapshot: { s: GpsState; acc: number | null; here: LatLng | null } = { s: 'idle', acc: null, here: null };
function emitGps(s: GpsState, acc: number | null, here: LatLng | null) {
  gpsSnapshot = { s, acc, here };
  gpsListeners.forEach((fn) => fn(s, acc, here));
}
/** One position fix before tracking starts, so the map centres on the user and shows signal quality. */
export function warmUpGps() {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator) || gpsSnapshot.s === 'ok') return;
  if (!window.isSecureContext) return emitGps('insecure', null, null);
  emitGps('locating', null, gpsSnapshot.here);
  navigator.geolocation.getCurrentPosition(
    (pos) => emitGps('ok', Math.round(pos.coords.accuracy), [round5(pos.coords.latitude), round5(pos.coords.longitude)]),
    (err) => emitGps(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable', null, null),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
}

export function useGpsSignal() {
  const [v, setV] = useState(gpsSnapshot);
  useEffect(() => {
    const fn = (s: GpsState, acc: number | null, here: LatLng | null) => setV({ s, acc, here });
    gpsListeners.add(fn);
    return () => void gpsListeners.delete(fn);
  }, []);
  return v;
}

/**
 * Runs for the whole app while a GPS activity is being tracked, so the route keeps
 * recording when the user switches pages. Points are filtered for accuracy and
 * committed to the store in small batches.
 */
export function GpsEngine() {
  const { state, update } = useStore();
  const tracking = state.active?.entries.find((e) => e.cardio?.tracking && findExercise(e.exerciseId, state.customExercises).track === 'gps') ?? null;
  const entryId = tracking?.id ?? null;
  const buffer = useRef<{ p: LatLng; alt: number | null }[]>([]);
  const lastAccepted = useRef<{ p: LatLng; t: number; alt: number | null } | null>(null);

  useEffect(() => {
    if (!entryId) {
      if (gpsSnapshot.s === 'locating') emitGps('idle', null, gpsSnapshot.here);
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      emitGps('unavailable', null, null);
      return;
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      emitGps('insecure', null, null);
      return;
    }
    emitGps('locating', null, gpsSnapshot.here);
    lastAccepted.current = null;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const takeLock = () => nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => undefined);
    void takeLock();
    const onVis = () => document.visibilityState === 'visible' && void takeLock();
    document.addEventListener('visibilitychange', onVis);

    // start a fresh segment for this tracking run
    update((d) => {
      const e = d.active?.entries.find((x) => x.id === entryId);
      if (e?.cardio) e.cardio.segments = [...(e.cardio.segments ?? []), []];
    });

    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, altitude } = pos.coords;
        const p: LatLng = [round5(latitude), round5(longitude)];
        emitGps('ok', Math.round(accuracy), p);
        if (accuracy > GPS_RULES.maxAccuracyM) return;
        const prev = lastAccepted.current;
        if (prev) {
          const dist = haversine(prev.p, p);
          const dt = Math.max(1, (pos.timestamp - prev.t) / 1000);
          // ignore jitter smaller than the reported accuracy, and impossible jumps
          const minStep = Math.max(GPS_RULES.minStepM, Math.min(15, accuracy * 0.5));
          if (dist < minStep || dist / dt > GPS_RULES.maxSpeedMs) return;
        }
        lastAccepted.current = { p, t: pos.timestamp, alt: altitude };
        buffer.current.push({ p, alt: altitude });
      },
      (err) => {
        // a timeout only means no fix yet, the watch keeps running
        if (err.code === err.PERMISSION_DENIED) emitGps('denied', null, gpsSnapshot.here);
        else if (gpsSnapshot.s !== 'ok') emitGps('locating', null, gpsSnapshot.here);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
    );

    let lastAlt: number | null = null;
    const flush = () => {
      const pts = buffer.current.splice(0);
      if (!pts.length) return;
      update((d) => {
        const e = d.active?.entries.find((x) => x.id === entryId);
        const c = e?.cardio;
        if (!c) return;
        const segs = c.segments && c.segments.length ? c.segments : [[]];
        const seg = segs[segs.length - 1];
        let addM = 0;
        let gain = 0;
        for (const { p, alt } of pts) {
          const prev = seg[seg.length - 1];
          if (prev) addM += haversine(prev, p);
          seg.push(p);
          if (alt !== null) {
            if (lastAlt !== null && alt - lastAlt > 1.5) gain += alt - lastAlt;
            lastAlt = alt;
          }
        }
        c.segments = segs;
        c.distanceKm = Math.round((c.distanceKm + addM / 1000) * 1000) / 1000;
        c.elevationM = Math.round(c.elevationM + gain);
      });
    };
    const t = window.setInterval(flush, 3000);
    return () => {
      navigator.geolocation.clearWatch(watch);
      window.clearInterval(t);
      flush();
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => undefined);
    };
  }, [entryId, update]);

  return null;
}

// ------------------------------------------------------------------ live viewers

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return 'less than 1 minute ago';
  const m = Math.round(s / 60);
  return `${m} minute${m === 1 ? '' : 's'} ago`;
}

/** Live tracking card for a mutual, styled after a sports watch live share. */
export function LiveTrackCard({ friend, initial }: { friend: Friend; initial: LiveGps }) {
  const [gps, setGps] = useState<LiveGps>(initial);
  const [open, setOpen] = useState(true);
  const now = useNow(1000);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const r = await api<{ live: LiveStatus | null }>('GET', `/api/live/${friend.id}`);
        if (alive && r.live?.gps) setGps(r.live.gps);
      } catch {
        /* keep last known */
      }
    };
    const t = window.setInterval(poll, 10_000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [friend.id]);
  const moving = gps.movingSec + (gps.tracking && gps.startedAt ? (now - gps.startedAt) / 1000 : 0);
  const pace = gps.distanceKm > 0.02 ? moving / gps.distanceKm : 0;
  return (
    <div className="tile tile-night overflow-hidden p-0">
      {open && <LiveMap segments={[gps.points]} live={gps.tracking} interactive={false} className="h-44 md:h-52" />}
      <div className="p-4">
        <div className="flex items-center gap-3">
          <Avatar name={friend.name} hue={friend.hue} size={40} online />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{friend.name}</div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
              Data updated {ago(now - gps.updatedAt)}
            </div>
          </div>
          <span className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold', gps.tracking ? 'bg-lime/15 text-lime' : 'bg-white/10 text-zinc-300')}>
            <Radio size={12} className={gps.tracking ? 'animate-pulse2' : ''} /> {gps.tracking ? gps.label : 'Paused'}
          </span>
          <button className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white/5" onClick={() => setOpen((v) => !v)} aria-label={open ? 'Hide map' : 'Show map'}>
            <ChevronDown size={16} className={cx('transition-transform', !open && '-rotate-90')} />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {[
            { v: fmtClock(moving), l: 'Activity time' },
            { v: gps.distanceKm.toFixed(2), l: 'Distance km' },
            { v: pace ? fmtPace(pace) : '--', l: 'Pace per km' },
            { v: moving > 0 ? ((gps.distanceKm / moving) * 3600).toFixed(1) : '0.0', l: 'Speed km/h' },
          ].map((x) => (
            <div key={x.l}>
              <div className="num text-[28px] leading-none">{x.v}</div>
              <div className="mt-1 text-[11px] text-muted">{x.l}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Mutuals who are tracking a GPS activity right now. Renders nothing otherwise. */
export function LiveMutuals({ className }: { className?: string }) {
  const { state } = useStore();
  const live = state.friends.filter((f) => f.status === 'mutual' && f.live?.gps);
  if (!live.length) return null;
  return (
    <section className={className}>
      <div className="mb-3 flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inset-0 animate-ping2 rounded-full bg-lime" />
          <span className="relative h-2.5 w-2.5 rounded-full bg-lime" />
        </span>
        <h2 className="display text-[22px]">Live tracking</h2>
        <span className="text-[13px] text-muted">
          <MapPin size={12} className="mr-0.5 inline" />
          {live.length} mutual{live.length === 1 ? '' : 's'} out now
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {live.map((f) => (
          <LiveTrackCard key={f.id} friend={f} initial={f.live!.gps!} />
        ))}
      </div>
    </section>
  );
}
