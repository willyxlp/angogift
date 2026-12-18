'use client';
import type * as L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/icons';

/**
 * Free maps: OpenStreetMap tiles drawn with Leaflet, and addresses looked up
 * through our API (which calls Nominatim within its usage policy). Set
 * NEXT_PUBLIC_MAP_TILE_URL to use another tile provider; set it to "none" to
 * draw no tiles (the pin still works).
 */
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION
  || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const LUANDA: [number, number] = [-8.8383, 13.2344];

export type Place = {
  lat: number; lng: number;
  label?: string; street?: string | null; neighbourhood?: string | null; municipality?: string | null; province?: string | null;
};

const pinIcon = (Lf: typeof L) => Lf.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [30, 42], iconAnchor: [15, 40] });

function useLeaflet(ref: React.RefObject<HTMLDivElement | null>, center: [number, number] | null, zoom: number, interactive: boolean) {
  const [map, setMap] = useState<{ Lf: typeof L; map: L.Map } | null>(null);
  useEffect(() => {
    let disposed = false;
    let m: L.Map | null = null;
    import('leaflet').then((mod) => {
      const Lf = ((mod as any).default ?? mod) as typeof L;
      if (disposed || !ref.current) return;
      m = Lf.map(ref.current, {
        center: center ?? LUANDA, zoom, scrollWheelZoom: false,
        dragging: interactive || !Lf.Browser.mobile, zoomControl: true, attributionControl: true,
      });
      m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      if (TILE_URL !== 'none') Lf.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(m);
      else m.attributionControl.addAttribution(TILE_ATTRIBUTION);
      setMap({ Lf, map: m });
    });
    return () => { disposed = true; m?.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return map;
}

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;

/** Pick a delivery spot: tap or drag the pin, search a place, or use GPS. */
export function MapPicker({ value, onPick }: { value: { lat: number; lng: number } | null; onPick: (p: Place) => void }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);
  const ctx = useLeaflet(box, value ? [value.lat, value.lng] : null, value ? 16 : 12, true);
  const marker = useRef<L.Marker | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  async function resolve(lat: number, lng: number) {
    setStatus(t('mapLooking'));
    onPickRef.current({ lat, lng });
    try {
      const place = await api<Place | null>(`/geo/reverse?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`);
      if (place) onPickRef.current({ ...place, lat, lng });
      setStatus(place?.label ? null : t('mapNoAddress'));
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  function place(lat: number, lng: number, zoomTo?: number) {
    if (!ctx) return;
    const { Lf, map } = ctx;
    if (!marker.current) {
      marker.current = Lf.marker([lat, lng], { draggable: true, icon: pinIcon(Lf), keyboard: true, title: t('mapPin') }).addTo(map);
      marker.current.on('dragend', () => { const p = marker.current!.getLatLng(); resolve(p.lat, p.lng); });
    } else marker.current.setLatLng([lat, lng]);
    if (zoomTo) map.setView([lat, lng], zoomTo);
  }

  useEffect(() => {
    if (!ctx) return;
    ctx.map.on('click', (e: L.LeafletMouseEvent) => { place(e.latlng.lat, e.latlng.lng); resolve(e.latlng.lat, e.latlng.lng); });
    return () => { ctx.map.off('click'); };
  }, [ctx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the value when the parent changes it (e.g. a saved address was chosen).
  useEffect(() => {
    if (!ctx) return;
    if (value) {
      const cur = marker.current?.getLatLng();
      if (!cur || Math.abs(cur.lat - value.lat) > 1e-6 || Math.abs(cur.lng - value.lng) > 1e-6) place(value.lat, value.lng, Math.max(ctx.map.getZoom(), 16));
    } else if (marker.current) {
      marker.current.remove();
      marker.current = null;
    }
  }, [ctx, value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  async function search() {
    if (q.trim().length < 3) return;
    setBusy(true);
    setStatus(null);
    try {
      const rows = await api<Place[]>(`/geo/search?q=${encodeURIComponent(q.trim())}`);
      setResults(rows);
    } catch (er) {
      setStatus((er as Error).message);
      setResults(null);
    } finally {
      setBusy(false);
    }
  }

  function choose(p: Place) {
    setResults(null);
    place(p.lat, p.lng, 17);
    onPickRef.current(p);
    setStatus(null);
  }

  function locate() {
    if (!navigator.geolocation) { setStatus(t('mapNoGps')); return; }
    setStatus(t('mapLocating'));
    navigator.geolocation.getCurrentPosition(
      (pos) => { place(pos.coords.latitude, pos.coords.longitude, 17); resolve(pos.coords.latitude, pos.coords.longitude); },
      () => setStatus(t('mapNoGps')),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="map-picker">
      {/* A div, not a form: the picker sits inside other forms. */}
      <div className="row nowrap map-tools" role="search">
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('mapSearch')} aria-label={t('mapSearch')}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }}
        />
        <button type="button" className="btn ghost" disabled={busy} onClick={search}>{t('search')}</button>
        <button type="button" className="btn ghost nowrap" onClick={locate}><Icon name="pin" size={16} /> {t('mapMyLocation')}</button>
      </div>
      {results && (
        <div className="map-results">
          {results.length === 0 && <div className="small muted">{t('mapNothingFound')}</div>}
          {results.map((r, i) => <button type="button" key={i} onClick={() => choose(r)}>{r.label}</button>)}
        </div>
      )}
      <div ref={box} className="map-box" aria-label={t('mapHint')} />
      <div className="small muted map-hint">{status ?? (value ? t('mapPinSet') : t('mapHint'))}</div>
    </div>
  );
}

/** A read-only map with the delivery pin and a link to open it in a maps app. */
export function MapView({ lat, lng, height = 200 }: { lat: number; lng: number; height?: number }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);
  const ctx = useLeaflet(box, [lat, lng], 16, false);
  useEffect(() => {
    if (!ctx) return;
    const m = ctx.Lf.marker([lat, lng], { icon: pinIcon(ctx.Lf), keyboard: false }).addTo(ctx.map);
    ctx.map.setView([lat, lng]);
    return () => { m.remove(); };
  }, [ctx, lat, lng]);
  return (
    <div className="map-view">
      <div ref={box} className="map-box" style={{ height }} />
      <a className="small" href={mapsLink(lat, lng)} target="_blank" rel="noopener"><Icon name="compass" size={14} /> {t('openInMaps')}</a>
    </div>
  );
}
