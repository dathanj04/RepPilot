"use client";

import { useEffect, useRef, useState } from "react";

export type RouteMapStop = { accountId: string; name: string; lat: number | null; lng: number | null };
type Point = { lat: number; lng: number };
type MapInstance = { fitBounds: (bounds: unknown, options?: object) => void; setCenter: (point: Point) => void; setZoom: (zoom: number) => void };
type Overlay = { setMap: (map: null) => void };
type SDK = {
  Map: new (node: HTMLElement, options: object) => MapInstance;
  Marker: new (options: object) => Overlay & { addListener: (name: string, callback: () => void) => void };
  Polyline: new (options: object) => Overlay;
  LatLngBounds: new () => { extend: (point: Point) => void };
  SymbolPath: { FORWARD_CLOSED_ARROW: number };
};
function sdk() { return (window as unknown as { google?: { maps?: SDK } }).google?.maps; }

export function decodeRoutePolyline(encoded: string): Point[] {
  const result: Point[] = [];
  let index = 0, lat = 0, lng = 0;
  function read() {
    let value = 0, shift = 0;
    while (index < encoded.length && shift <= 30) {
      const chunk = encoded.charCodeAt(index++) - 63;
      if (chunk < 0 || chunk > 63) throw new Error("Invalid polyline");
      value |= (chunk & 31) << shift;
      if (chunk < 32) return value & 1 ? ~(value >> 1) : value >> 1;
      shift += 5;
    }
    throw new Error("Incomplete polyline");
  }
  try {
    while (index < encoded.length) {
      lat += read(); lng += read();
      const point = { lat: lat / 1e5, lng: lng / 1e5 };
      if (Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) return [];
      result.push(point);
    }
  } catch { return []; }
  return result;
}

export function RouteMap({ apiKey, stops, origin, destination, encodedPolyline, selectedId, onSelect }: {
  apiKey: string; stops: RouteMapStop[]; origin: Point | null; destination: Point | null; encodedPolyline: string | null;
  selectedId: string | null; onSelect: (id: string) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!apiKey) return;
    if (sdk()?.Map) {
      const timer = window.setTimeout(() => setReady(true), 0);
      return () => window.clearTimeout(timer);
    }
    let script = document.getElementById("google-maps-sdk") as HTMLScriptElement | null;
    const onLoad = () => sdk()?.Map ? setReady(true) : setFailed(true);
    const onError = () => setFailed(true);
    if (!script) {
      script = document.createElement("script");
      script.id = "google-maps-sdk";
      script.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(apiKey);
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    const timeout = window.setTimeout(() => { if (sdk()?.Map) setReady(true); else setFailed(true); }, 12000);
    return () => { script.removeEventListener("load", onLoad); script.removeEventListener("error", onError); window.clearTimeout(timeout); };
  }, [apiKey]);
  useEffect(() => {
    const maps = sdk();
    if (!ready || !maps || !node.current || failed) return;
    const located = stops.flatMap((stop, index) => stop.lat != null && stop.lng != null && Number.isFinite(stop.lat) && Number.isFinite(stop.lng) ? [{ ...stop, point: { lat: stop.lat, lng: stop.lng }, index }] : []);
    const center = origin ?? located[0]?.point ?? { lat: 39.5, lng: -98.35 };
    if (!map.current) map.current = new maps.Map(node.current, { center, zoom: origin || located.length ? 12 : 4, streetViewControl: false, mapTypeControl: false, fullscreenControl: true });
    const overlays: Overlay[] = [];
    const bounds = new maps.LatLngBounds();
    const path = encodedPolyline ? decodeRoutePolyline(encodedPolyline) : [];
    const addMarker = (point: Point, label: string, title: string, color: string, selected: boolean, click?: () => void) => {
      const size = selected ? 38 : 32;
      const marker = new maps.Marker({ map: map.current, position: point, title, label: { text: label, color: "white", fontWeight: "bold" }, icon: { path: "M 0,-15 A 15,15 0 1,1 0,15 A 15,15 0 1,1 0,-15 Z", fillColor: color, fillOpacity: 1, strokeColor: "white", strokeWeight: 2, scale: size / 30 }, zIndex: selected ? 100 : 10 });
      if (click) marker.addListener("click", click);
      overlays.push(marker); bounds.extend(point);
    };
    const roundTrip = origin && destination && origin.lat === destination.lat && origin.lng === destination.lng;
    if (origin) addMarker(origin, roundTrip ? "S/E" : "S", roundTrip ? "Start and finish" : "Start", "#008B65", false);
    if (destination && !roundTrip) addMarker(destination, "F", "Finish", "#10263E", false);
    located.forEach(stop => addMarker(stop.point, String(stop.index + 1), stop.name, "#783BE8", selectedId === stop.accountId, () => onSelect(stop.accountId)));
    if (path.length > 1) {
      path.forEach(point => bounds.extend(point));
      overlays.push(new maps.Polyline({ map: map.current, path, strokeColor: "#FFFFFF", strokeOpacity: 1, strokeWeight: 9 }));
      overlays.push(new maps.Polyline({ map: map.current, path, strokeColor: "#783BE8", strokeOpacity: 1, strokeWeight: 5, icons: [{ icon: { path: maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2, strokeColor: "#783BE8", fillColor: "#783BE8", fillOpacity: 1 }, repeat: "120px" }] }));
    }
    if (located.length + Number(Boolean(origin)) + Number(Boolean(destination)) > 1 || path.length > 1) map.current.fitBounds(bounds, { top: 45, bottom: 45, left: 45, right: 45 });
    else { map.current.setCenter(center); map.current.setZoom(origin || located.length ? 13 : 4); }
    return () => overlays.forEach(overlay => overlay.setMap(null));
  }, [ready, failed, stops, origin, destination, encodedPolyline, selectedId, onSelect]);
  return <section className="relative isolate overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
    <div ref={node} className="h-[360px] w-full md:h-[480px]" aria-label="Route map" />
    {(!apiKey || failed || !ready) && <div className="absolute inset-0 grid place-items-center bg-slate-100 p-5 text-center text-sm text-slate-600">{!apiKey ? "Google Maps browser key is not configured." : failed ? "The map could not load. Your itinerary is still available." : "Loading route map…"}</div>}
    {ready && !failed && <div className="pointer-events-none absolute left-3 top-3 max-w-[80%] rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow">{encodedPolyline ? "Driving route · Google Routes" : "Stop locations · calculate driving route to see road path"}</div>}
  </section>;
}
