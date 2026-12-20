'use client';

import { ChevronDown, ExternalLink, LocateFixed, MapPin, Radio } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { findExercise } from '@/lib/exercises';
import { flatten, GPS_RULES, haversine, round5, type LatLng } from '@/lib/gps';
import { mapsRouteUrl, mapsSearchUrl } from '@/lib/nutrition';
import { useNow, useStore } from '@/lib/store';
import type { Friend, LiveGps, LiveStatus } from '@/lib/types';
import { cx, fmtClock, fmtPace } from '@/lib/utils';
import { Monogram } from './Logo';
import { Avatar, avatarUrl, useToast } from './ui';

// ------------------------------------------------------------------ map

type ML = typeof import('maplibre-gl');
let mlPromise: Promise<ML> | null = null;
function loadMapLibre(): Promise<ML> {
  if (!mlPromise) mlPromise = import('maplibre-gl').then((m) => ((m as unknown as { default?: ML }).default ?? m) as ML);
  return mlPromise;
}

/** OpenFreeMap vector tiles, free and keyless. Recoloured to the TRAAX palette on load. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
/** Used only if the vector style cannot load, a muted OpenStreetMap raster. */
const FALLBACK_STYLE = {
  version: 8 as const,
  sources: { osm: { type: 'raster' as const, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '&copy; OpenStreetMap' } },
  layers: [
    { id: 'bg', type: 'background' as const, paint: { 'background-color': '#0b1412' } },
    { id: 'osm', type: 'raster' as const, source: 'osm', paint: { 'raster-saturation': -0.8, 'raster-brightness-max': 0.42, 'raster-contrast': 0.15 } },
  ],
};

function themeMap(map: import('maplibre-gl').Map) {
  const set = (id: string, prop: string, value: unknown) => {
    try {
      map.setPaintProperty(id, prop, value);
    } catch {
      /* layer without this property */
    }
  };
  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id.toLowerCase();
    if (layer.type === 'background') set(layer.id, 'background-color', '#08110f');
    else if (layer.type === 'fill') {
      if (id.includes('water')) set(layer.id, 'fill-color', '#0d2a2d');
      else if (id.includes('park') || id.includes('wood') || id.includes('grass') || id.includes('landcover')) set(layer.id, 'fill-color', '#0e1f19');
      else if (id.includes('building')) set(layer.id, 'fill-color', '#131e1b');
      else set(layer.id, 'fill-color', '#0b1613');
    } else if (layer.type === 'line') {
      if (id.includes('water') || id.includes('river')) set(layer.id, 'line-color', '#123438');
      else if (id.includes('motorway') || id.includes('trunk') || id.includes('primary')) set(layer.id, 'line-color', '#2f4a43');
      else if (id.includes('road') || id.includes('highway') || id.includes('street') || id.includes('bridge') || id.includes('tunnel') || id.includes('path')) set(layer.id, 'line-color', '#203330');
      else if (id.includes('boundary')) set(layer.id, 'line-color', '#2a3b37');
    } else if (layer.type === 'symbol') {
      set(layer.id, 'text-color', '#8e9a93');
      set(layer.id, 'text-halo-color', '#070b0a');
    }
  }
}

const emptyFC = { type: 'FeatureCollection' as const, features: [] as GeoJSON.Feature[] };

/** Real map with the route drawn on top. Follows the latest point while live. */
export function LiveMap({
  segments,
  live,
  className,
  interactive = true,
  here,
  mode = 'walking',
}: {
  segments: LatLng[][];
  live?: boolean;
  className?: string;
  interactive?: boolean;
  here?: LatLng | null;
  mode?: 'walking' | 'bicycling';
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<import('maplibre-gl').Map | null>(null);
  const marker = useRef<import('maplibre-gl').Marker | null>(null);
  const userMoved = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadMapLibre()
      .then((ml) => {
        if (!alive || !el.current || map.current) return;
        let m: import('maplibre-gl').Map;
        try {
          m = new ml.Map({ container: el.current, style: STYLE_URL, center: [115.22, -8.65], zoom: 13, interactive, attributionControl: false, fadeDuration: 0 });
        } catch {
          setFailed(true);
          return;
        }
        m.addControl(new ml.AttributionControl({ compact: true }), 'top-right');
        let styled = false;
        const fallback = window.setTimeout(() => !styled && m.setStyle(FALLBACK_STYLE), 8000);
        m.on('error', (e) => {
          if (!styled && /style|tiles\.openfreemap/i.test(String((e as { error?: Error }).error?.message ?? ''))) {
            styled = true;
            window.clearTimeout(fallback);
            m.setStyle(FALLBACK_STYLE);
          }
        });
        m.on('style.load', () => {
          styled = true;
          window.clearTimeout(fallback);
          themeMap(m);
          if (!m.getSource('route')) {
            m.addSource('route', { type: 'geojson', data: emptyFC });
            m.addSource('start', { type: 'geojson', data: emptyFC });
            m.addLayer({
              id: 'route-glow',
              type: 'line',
              source: 'route',
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: { 'line-color': '#A3E635', 'line-width': 16, 'line-opacity': 0.18, 'line-blur': 6 },
            });
            m.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#A3E635', 'line-width': 5 } });
            m.addLayer({ id: 'start-dot', type: 'circle', source: 'start', paint: { 'circle-radius': 6, 'circle-color': '#ffffff', 'circle-stroke-color': '#0F3F3F', 'circle-stroke-width': 3 } });
          }
          setReady(false);
          setReady(true);
        });
        m.on('dragstart', () => (userMoved.current = true));
        map.current = m;
      })
      .catch(() => setFailed(true));
    return () => {
      alive = false;
      marker.current?.remove();
      map.current?.remove();
      map.current = null;
    };
  }, [interactive]);

  const pts = flatten(segments);
  const last = pts[pts.length - 1] ?? here ?? null;
  const key = `${pts.length}:${last?.join(',')}:${live}`;

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    void loadMapLibre().then((ml) => {
      const route = m.getSource('route') as import('maplibre-gl').GeoJSONSource | undefined;
      const start = m.getSource('start') as import('maplibre-gl').GeoJSONSource | undefined;
      if (!route || !start) return;
      const lines = segments.filter((s) => s.length > 1).map((s) => s.map(([la, ln]) => [ln, la]));
      route.setData({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines } });
      start.setData(pts[0] ? { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [pts[0][1], pts[0][0]] } } : emptyFC);
      if (last) {
        if (!marker.current) {
          const dot = document.createElement('span');
          marker.current = new ml.Marker({ element: dot }).setLngLat([last[1], last[0]]).addTo(m);
        }
        marker.current.getElement().className = `gps-dot${live ? ' gps-dot-live' : ''}`;
        marker.current.setLngLat([last[1], last[0]]);
      }
      if (!userMoved.current || !interactive) {
        if (pts.length > 1 && !live) {
          const b = new ml.LngLatBounds();
          pts.forEach(([la, ln]) => b.extend([ln, la]));
          m.fitBounds(b, { padding: 36, maxZoom: 16.5, duration: 0 });
        } else if (last) m.easeTo({ center: [last[1], last[0]], zoom: Math.max(m.getZoom(), 16), duration: 600 });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  return (
    <div className={cx('traax-map relative isolate overflow-hidden bg-[#08110f]', className)}>
      <div ref={el} className="absolute inset-0" />
      {failed && <div className="absolute inset-0 grid place-items-center p-6 text-center text-xs text-muted">The map needs WebGL, which this browser has turned off. Tracking still works.</div>}
      {last && (
        <a
          href={live || pts.length < 2 ? mapsSearchUrl(last.join(',')) : mapsRouteUrl(pts, mode)}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="glass absolute left-2 top-2 z-[5] flex h-8 items-center gap-1.5 rounded-full border border-white/10 px-3 text-[11.5px] font-semibold text-zinc-100"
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
            if (last && map.current) map.current.easeTo({ center: [last[1], last[0]], zoom: 17, duration: 500 });
          }}
          className="glass absolute right-2 top-11 z-[5] grid h-9 w-9 place-items-center rounded-full border border-white/10 text-zinc-200"
        >
          <LocateFixed size={16} />
        </button>
      )}
    </div>
  );
}

/** Run summary card, map with stats and a small TRAAX mark, used in posts and the share sheet. */
export function RouteCard({
  segments,
  distanceKm,
  durationSec,
  title,
  className,
  mapClassName = 'h-56 md:h-64',
}: {
  segments: LatLng[][];
  distanceKm: number;
  durationSec: number;
  title?: string;
  className?: string;
  mapClassName?: string;
}) {
  const pace = distanceKm > 0.02 ? durationSec / distanceKm : 0;
  return (
    <div className={cx('relative isolate overflow-hidden', className)}>
      <LiveMap segments={segments} interactive={false} className={mapClassName} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] bg-gradient-to-t from-[#070b0a] via-[#070b0a]/80 to-transparent px-4 pb-3.5 pt-12">
        <div className="flex items-end justify-between gap-3">
          <div className="grid grid-cols-3 gap-5">
            {[
              { v: distanceKm.toFixed(2), l: 'Km' },
              { v: pace ? fmtPace(pace) : '--', l: 'Pace' },
              { v: fmtClock(durationSec), l: 'Time' },
            ].map((x) => (
              <div key={x.l}>
                <div className="num text-[26px] leading-none text-white">{x.v}</div>
                <div className="mt-1 text-[10.5px] uppercase tracking-[0.14em] text-white/55">{x.l}</div>
              </div>
            ))}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {title && <span className="max-w-[9rem] truncate text-[11px] text-white/60">{title}</span>}
            <Monogram size={18} />
          </div>
        </div>
      </div>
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
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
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
    // keeps the screen from dimming and auto locking while a route records
    const takeLock = () =>
      nav.wakeLock
        ?.request('screen')
        .then((l) => (lock = l))
        .catch(() => undefined);
    void takeLock();
    let hiddenAt = 0;
    let watch = -1;

    // start a fresh segment for this tracking run
    update((d) => {
      const e = d.active?.entries.find((x) => x.id === entryId);
      if (e?.cardio) e.cardio.segments = [...(e.cardio.segments ?? []), []];
    });

    const onFix = (pos: GeolocationPosition) => {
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
    };
    const onErr = (err: GeolocationPositionError) => {
      // a timeout only means no fix yet, the watch keeps running
      if (err.code === err.PERMISSION_DENIED) emitGps('denied', null, gpsSnapshot.here);
      else if (gpsSnapshot.s !== 'ok') emitGps('locating', null, gpsSnapshot.here);
    };
    const startWatch = () => {
      if (watch >= 0) navigator.geolocation.clearWatch(watch);
      watch = navigator.geolocation.watchPosition(onFix, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    };
    startWatch();

    // Phones stop location for websites while the screen is off. When TRAAX comes back
    // the watch is restarted, and the next fix joins the route with a straight line.
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      void takeLock();
      const away = hiddenAt ? (Date.now() - hiddenAt) / 1000 : 0;
      hiddenAt = 0;
      if (away < 4) return;
      startWatch();
      if (away >= 20) {
        const min = Math.max(1, Math.round(away / 60));
        toastRef.current(
          min === 1
            ? 'GPS was paused for about 1 minute while the screen was off. The gap is joined with a straight line.'
            : `GPS was paused for about ${min} minutes while the screen was off. The gap is joined with a straight line.`,
          'cyan',
        );
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pageshow', onVis);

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
      window.removeEventListener('pageshow', onVis);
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
          <Avatar name={friend.name} hue={friend.hue} size={40} online src={avatarUrl(friend.id, friend.av)} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{friend.name}</div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted">Data updated {ago(now - gps.updatedAt)}</div>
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
            { v: fmtClock(moving), u: '', l: 'Activity Time' },
            { v: gps.distanceKm.toFixed(2), u: 'km', l: 'Distance' },
            { v: pace ? fmtPace(pace) : '--', u: '/km', l: 'Pace' },
            { v: moving > 0 ? ((gps.distanceKm / moving) * 3600).toFixed(1) : '0.0', u: 'km/h', l: 'Speed' },
          ].map((x) => (
            <div key={x.l}>
              <div className="num text-[28px] leading-none">
                {x.v}
                {x.u && <span className="ml-1 text-xs text-muted">{x.u}</span>}
              </div>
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
        <h2 className="display text-[22px]">Live Tracking</h2>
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
