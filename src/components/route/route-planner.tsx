"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
const RouteMap = dynamic(() => import("./route-map").then(mod => mod.RouteMap), { ssr: false, loading: () => <div className="grid h-[360px] place-items-center rounded-2xl bg-slate-100 text-sm">Loading map…</div> });
import { saveRouteAction, suggestRouteAction } from "@/lib/actions";
import { multiStopDirectionsUrl } from "@/lib/domain/distance";
import { computeDriveAction, resolveRouteAddressAction } from "@/lib/maps/actions";
import { formatDriveDuration } from "@/lib/maps/provider";
import type { RouteSettings } from "@/lib/maps/route-settings";
import { buildRouteSchedule, formatScheduleTime } from "@/lib/maps/route-schedule";

type Office = { id: string; name: string; address: string; lat: number | null; lng: number | null };

type Stop = {
  accountId: string;
  name: string;
  reasons: string[];
  straightLineMiles: number | null;
  lat: number | null;
  lng: number | null;
};

type DriveView = {
  summary: string;
  distanceMeters: number;
  encodedPolyline: string | null;
  trafficApplied: boolean;
  legs: { from: string; to: string; durationSeconds: number; distanceMeters: number }[];
};

export function RoutePlanner({
  savedRoutes,
  offices,
  googleMapsKey,
  initialAccountIds = [],
}: {
  savedRoutes: { id: string; createdAt: string; summary: string | null; settings: RouteSettings | null; stops: { accountId: string; name: string; reason: string }[] }[];
  offices: Office[];
  googleMapsKey: string;
  initialAccountIds?: string[];
}) {
  const [mobileView, setMobileView] = useState<"map" | "itinerary">(initialAccountIds.length ? "itinerary" : "map");
  const [expanded, setExpanded] = useState(true);
  const [dragId, setDragId] = useState<string | null>(null);
  const touchTarget = useRef<string | null>(null);
  const [workStart, setWorkStart] = useState("08:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [defaultMinutes, setDefaultMinutes] = useState(15);
  const [visitMinutes, setVisitMinutes] = useState<Record<string, number>>({});
  const [startMode, setStartMode] = useState<"current" | "address" | "first">("current");
  const [finishMode, setFinishMode] = useState<"last" | "return" | "address">("last");
  const [startAddress, setStartAddress] = useState("");
  const [finishAddress, setFinishAddress] = useState("");
  const [destination, setDestination] = useState<{lat: number; lng: number} | null>(null);
  const [origin, setOrigin] = useState<{lat: number; lng: number} | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"current" | "saved">("current");
  const [stops, setStops] = useState<Stop[]>(() => initialAccountIds.flatMap(id => { const office = offices.find(item => item.id === id); return office ? [{ accountId: office.id, name: office.name, reasons: ["Selected on territory map"], straightLineMiles: null, lat: office.lat, lng: office.lng }] : []; }));
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [drive, setDrive] = useState<DriveView | null>(null);
  const [pending, start] = useTransition();

  function clearDrive() {
    setDrive(null);
    setWarnings([]);
    setOrigin(null);
    setDestination(null);
  }

  function suggest() {
    setMessage("");
    clearDrive();
    start(async () => {
      const point = startMode === "address" ? await resolveRouteAddressAction(startAddress) : null;
      if (point && !point.point) { setMessage(point.message); return; }
      const origin = startMode === "current" ? await currentLocation() : point?.point ?? null;
      setOrigin(origin);
      const result = await suggestRouteAction(origin);
      setStops(
        result.recommendations.map((item) => {
          const office = offices.find((candidate) => candidate.id === item.accountId);
          return {
            accountId: item.accountId,
            name: item.name,
            reasons: item.reasons,
            straightLineMiles: item.straightLineMiles,
            lat: office?.lat ?? null,
            lng: office?.lng ?? null,
          };
        }),
      );
      setNote(result.note);
      if (result.recommendations.length === 0) setMessage("No offices need a stop from the current records.");
    });
  }

  function save() {
    setMessage("Saving route…");
    start(async () => {
      try {
      const result = await saveRouteAction({
        accountIds: stops.map((stop) => stop.accountId),
        reasons: Object.fromEntries(stops.map((stop) => [stop.accountId, stop.reasons.join(". ")])),
        settings: { workStart, workEnd, defaultMinutes, visitMinutes, startMode, finishMode, startAddress, finishAddress },
      });
      setMessage("error" in result ? result.error ?? "The route was not saved." : "Route saved successfully.");
      } catch { setMessage("Could not save route. Reopen RepPilot and try again."); }
    });
  }

  function checkDrive(optimize = false) {
    clearDrive();
    setMessage("Calculating driving route…");
    start(async () => {
      try {
      const startLookup = startMode === "address" ? await resolveRouteAddressAction(startAddress) : null;
      if (startLookup && !startLookup.point) { setMessage(startLookup.message); return; }
      const origin = startMode === "current" ? await currentLocation() : startLookup?.point ?? null;
      if (startMode === "current" && !origin) { setMessage("Location unavailable. Choose a custom address or start at the first practice."); return; }
      const finishLookup = finishMode === "address" ? await resolveRouteAddressAction(finishAddress) : null;
      if (finishLookup && !finishLookup.point) { setMessage(finishLookup.message); return; }
      const first = stops[0];
      const destination = finishMode === "return" ? origin ?? (first?.lat != null && first.lng != null ? {lat: first.lat, lng: first.lng} : null) : finishLookup?.point ?? null;
      if (finishMode === "return" && !destination) { setMessage("A valid starting point is required for a return trip."); return; }
      setOrigin(origin);
      setDestination(destination);
      const result = await computeDriveAction({
        origin,
        destination,
        accountIds: stops.map((stop) => stop.accountId),
        optimize,
      });
      if (optimize && result.plan) {
        const order = result.plan.orderedAccountIds;
        setStops(current => order.flatMap(id => current.filter(stop => stop.accountId === id)));
      }
      setWarnings(result.warnings);
      setMessage(result.message);
      setDrive(result.plan);
      if (result.plan) setMobileView("map");
      } catch { setMessage("Route calculation failed. Check your connection and try again."); }
    });
  }

  const navigation = multiStopDirectionsUrl(
    [...stops.flatMap((stop) => (stop.lat != null && stop.lng != null ? [{ lat: stop.lat, lng: stop.lng }] : [])), ...(destination ? [destination] : [])], origin,
  );
  const locatedCount = stops.filter((stop) => stop.lat != null && stop.lng != null).length;

  const schedule = drive ? buildRouteSchedule({ stops, legs: drive.legs, hasOrigin: Boolean(origin), hasDestination: Boolean(destination), start: workStart, end: workEnd, defaultMinutes, visitMinutes }) : null;
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Route view" className="inline-flex rounded-xl bg-slate-100 p-1">
        {(["current", "saved"] as const).map((item) => <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)} className={`rounded-lg px-5 py-2 text-sm font-semibold ${tab === item ? "bg-[#10263E] text-white" : "text-slate-600"}`}>{item === "current" ? "Current Route" : "Saved Routes"}</button>)}
      </div>
      <div hidden={tab !== "current"} className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <button className="h-12 rounded-xl bg-[#10263E] font-medium text-white" type="button" disabled={pending} onClick={suggest}>
          {pending ? "Working…" : "Suggest stops from my records"}
        </button>
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          const data = new FormData(event.currentTarget);
          const accountId = String(data.get("accountId") || "");
          const office = offices.find((item) => item.id === accountId);
          if (!office || stops.some((stop) => stop.accountId === office.id)) return;
          if (stops.length >= 12) { setMessage("A route supports up to 12 stops."); return; }
          clearDrive();
          setStops((current) => [...current, { accountId: office.id, name: office.name, reasons: ["Added manually"], straightLineMiles: null, lat: office.lat, lng: office.lng }]);
          event.currentTarget.reset();
        }}>
          <select name="accountId" aria-label="Add an office" className="h-12 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3" required>
            <option value="">Add an office</option>
            {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
          </select>
          <button className="h-12 rounded-xl bg-white px-4 text-sm font-medium ring-1 ring-slate-200" type="submit">Add</button>
        </form>
      </div>
      <details className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <summary className="cursor-pointer font-semibold text-[#10263E]">Start & finish locations</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Start<select disabled={pending} value={startMode} onChange={event => { clearDrive(); setStartMode(event.target.value as typeof startMode); }} className="h-11 rounded-lg border px-2"><option value="current">Current location</option><option value="address">Custom address</option><option value="first">First practice</option></select></label>
          <label className="grid gap-1 text-sm">Finish<select disabled={pending} value={finishMode} onChange={event => { clearDrive(); setFinishMode(event.target.value as typeof finishMode); }} className="h-11 rounded-lg border px-2"><option value="last">Last practice</option><option value="return">Return to start</option><option value="address">Custom address</option></select></label>
          {startMode === "address" && <label className="grid gap-1 text-sm">Starting street address<input disabled={pending} value={startAddress} onChange={event => { clearDrive(); setStartAddress(event.target.value); }} maxLength={250} placeholder="Street, city, state, ZIP" className="h-11 rounded-lg border px-2" /></label>}
          {finishMode === "address" && <label className="grid gap-1 text-sm">Ending street address<input disabled={pending} value={finishAddress} onChange={event => { clearDrive(); setFinishAddress(event.target.value); }} maxLength={250} placeholder="Street, city, state, ZIP" className="h-11 rounded-lg border px-2" /></label>}
        </div>
        <p className="mt-2 text-xs text-slate-500">Calculate the route to resolve your endpoints. Save Route stores your selected addresses and settings.</p>
      </details>
      <details className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <summary className="cursor-pointer font-semibold text-[#10263E]">Working hours & visit settings</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-xs text-slate-600">Start working<input type="time" value={workStart} onChange={event => setWorkStart(event.target.value)} className="h-11 rounded-lg border border-slate-200 px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs text-slate-600">Finish working<input type="time" value={workEnd} onChange={event => setWorkEnd(event.target.value)} className="h-11 rounded-lg border border-slate-200 px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs text-slate-600">Default visit duration<select value={defaultMinutes} onChange={event => setDefaultMinutes(Number(event.target.value))} className="h-11 rounded-lg border border-slate-200 px-2 text-sm">{[5,10,15,20,30,45,60,90,120].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</select></label>
        </div>
        <p className="mt-2 text-xs text-slate-500">Planning estimates use the latest calculated driving legs and selected workday start, not confirmed appointment times. Save Route stores your working hours and visit durations.</p>
        {workEnd <= workStart && <p role="alert" className="mt-2 text-sm text-amber-800">Finish time must be after start time on the same day.</p>}
        {schedule && <p className="mt-2 text-sm font-semibold text-[#10263E]">Estimated finish: {formatScheduleTime(schedule.finish)}{!origin ? " (starting at first practice)" : ""}</p>}
        {schedule && schedule.overrun > 0 && <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Route exceeds working hours by {schedule.overrun} minutes.</p>}
      </details>
      {note ? <p className="text-sm text-[#66758B]">{note}</p> : null}
      {message ? <p role="status" className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">{message}</p> : null}
      {warnings.map((warning) => (
        <p key={warning} className="rounded-xl bg-[#FFF6E8] px-3 py-2 text-sm text-[#10263E] ring-1 ring-[#F3B544]">{warning}</p>
      ))}
      <div className="flex gap-2 xl:hidden" role="group" aria-label="Mobile route view">{(["map", "itinerary"] as const).map(view => <button key={view} type="button" aria-pressed={mobileView === view} onClick={() => setMobileView(view)} className={`flex-1 rounded-xl px-3 py-3 text-sm font-semibold ${mobileView === view ? "bg-[#10263E] text-white" : "bg-white ring-1 ring-slate-200"}`}>{view === "map" ? "Map" : "Itinerary"}</button>)}</div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className={`min-w-0 space-y-3 ${mobileView === "map" ? "block" : "hidden xl:block"}`}>
      {tab === "current" && <RouteMap apiKey={googleMapsKey} stops={stops} origin={origin} destination={destination} encodedPolyline={drive?.encodedPolyline ?? null} selectedId={selectedId} onSelect={id => { setSelectedId(id); setExpanded(true); }} />}
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:grid-cols-3">
        <div><p className="text-xs text-slate-500">Route stops</p><p className="text-xl font-bold text-[#10263E]">{stops.length}</p></div>
        <div><p className="text-xs text-slate-500">Driving distance</p><p className="text-xl font-bold text-[#10263E]">{drive ? `${(drive.distanceMeters / 1609.344).toFixed(1)} mi` : "—"}</p></div>
        <div><p className="text-xs text-slate-500">Driving time</p><p className="text-xl font-bold text-[#10263E]">{drive ? drive.summary.replace(" drive time", "") : "—"}</p></div>
      </div>
      {drive ? (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-sm font-semibold">Google Routes</h2>
          <p className="mt-1 text-sm">{drive.summary}. {drive.trafficApplied ? "Current traffic changed this duration." : "Current traffic did not change the no-traffic duration."}</p>
          <ul className="mt-2 space-y-1 text-sm text-[#66758B]">
            {drive.legs.map((leg) => (
              <li key={`${leg.from}-${leg.to}`}>{leg.from} to {leg.to}: {formatDriveDuration(leg.durationSeconds)}</li>
            ))}
          </ul>
        </section>
      ) : null}
      </div>
      {stops.length > 0 ? (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-bold text-[#10263E]">Today’s Route <span className="text-sm font-normal text-slate-500">({stops.length})</span></h2><button type="button" aria-expanded={expanded} aria-controls="route-itinerary" onClick={() => setExpanded(value => !value)} className="rounded-lg px-3 py-2 text-xs font-semibold ring-1 ring-slate-200 xl:hidden">{expanded ? "Collapse" : "Expand"}</button></div><ol id="route-itinerary" className={`space-y-3 border-l-2 border-violet-100 pl-3 ${expanded || mobileView === "itinerary" ? "block" : "hidden xl:block"}`}>
          {stops.map((stop, index) => (
            <li key={stop.accountId} data-route-stop={stop.accountId} onDragOver={event => { if (dragId && !pending) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }} onDrop={event => { event.preventDefault(); if (dragId) reorder(dragId, stop.accountId); setDragId(null); }} className={`rounded-2xl p-4 ring-1 ${dragId === stop.accountId ? "opacity-60" : ""} ${selectedId === stop.accountId ? "bg-violet-50 ring-violet-400" : "bg-white ring-slate-200"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <button type="button" onClick={() => setSelectedId(stop.accountId)} className="flex items-center gap-2 text-left font-semibold text-[#10263E]"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#783BE8] text-sm text-white">{index + 1}</span>{stop.name}</button>
                  <p className="mt-1 text-xs text-slate-600">{offices.find(office => office.id === stop.accountId)?.address}</p>
                  {schedule && schedule.visits[index] && <p className="mt-2 text-xs font-semibold text-violet-700">Est. {formatScheduleTime(schedule.visits[index]!.arrival)} – {formatScheduleTime(schedule.visits[index]!.departure)}</p>}
                  <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">Visit duration<select value={visitMinutes[stop.accountId] ?? 0} onChange={event => { const minutes = Number(event.target.value); setVisitMinutes(current => { const next = {...current}; if (minutes) next[stop.accountId] = minutes; else delete next[stop.accountId]; return next; }); }} className="rounded-lg border border-slate-200 px-2 py-1"><option value={0}>Default ({defaultMinutes} min)</option>{[5,10,15,20,30,45,60,90,120].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</select></label>
                  {stop.straightLineMiles != null ? (
                    <p className="text-xs text-[#66758B]">{stop.straightLineMiles.toFixed(1)} miles straight-line. This is not driving distance.</p>
                  ) : (
                    <p className="text-xs text-[#66758B]">{stop.lat == null ? "Location is not on file, so distance is omitted." : "Added manually. Straight-line miles appear after a suggestion."}</p>
                  )}
                  <ul className="mt-2 list-disc pl-4 text-sm">
                    {stop.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                </div>
                <div className="grid shrink-0 gap-1">
                  <button type="button" disabled={pending} draggable={!pending} aria-label={`Drag to reorder ${stop.name}`} title="Drag to reorder" className="h-10 cursor-grab touch-none rounded-lg px-2 text-lg text-slate-500 ring-1 ring-slate-200" onDragStart={event => { setDragId(stop.accountId); event.dataTransfer.setData("text/plain", stop.accountId); event.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragId(null)} onPointerDown={event => { if (pending || event.pointerType === "mouse") return; event.currentTarget.setPointerCapture(event.pointerId); touchTarget.current = null; setDragId(stop.accountId); }} onPointerMove={event => { if (event.pointerType === "mouse" || !event.currentTarget.hasPointerCapture(event.pointerId)) return; touchTarget.current = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-route-stop]")?.dataset.routeStop ?? null; }} onPointerUp={event => { if (event.pointerType === "mouse") return; if (touchTarget.current) reorder(stop.accountId, touchTarget.current); touchTarget.current = null; setDragId(null); }} onPointerCancel={() => { touchTarget.current = null; setDragId(null); }}>⠿</button>
                  <button type="button" className="h-8 rounded-lg px-2 text-xs font-medium ring-1 ring-slate-200 disabled:opacity-40" onClick={() => move(index, -1)} disabled={pending || index === 0}>Up</button>
                  <button type="button" className="h-8 rounded-lg px-2 text-xs font-medium ring-1 ring-slate-200 disabled:opacity-40" onClick={() => move(index, 1)} disabled={pending || index === stops.length - 1}>Down</button>
                  <button type="button" className="h-8 rounded-lg px-2 text-xs font-medium text-[#D94B4B] ring-1 ring-slate-200" disabled={pending} onClick={() => { clearDrive(); setStops((current) => current.filter((item) => item.accountId !== stop.accountId)); }}>Remove</button>
                </div>
              </div>
              <Link className="mt-2 inline-flex h-9 items-center text-sm font-medium text-[#10263E]" href={`/accounts/${stop.accountId}`}>Open account</Link>
            </li>
          ))}
        </ol></section>
      ) : <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Add offices or suggest stops to build today’s route.</p>}
      </div>
      {stops.length > 0 ? (
        <div className="sticky bottom-0 z-10 grid gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur sm:grid-cols-2 xl:static xl:shadow-none">
          {message && <p role="status" className="text-sm font-medium text-[#10263E] sm:col-span-2">{message}</p>}
          <button className="h-12 rounded-xl bg-[#783BE8] text-sm font-semibold text-white disabled:opacity-50" type="button" disabled={pending || startMode === "first" || stops.length < (finishMode === "last" ? 3 : 2)} onClick={() => checkDrive(true)}>
            Optimize Route
          </button>
          <p className="text-xs text-slate-500 sm:col-span-2">Optimization requires a current or custom starting location and at least two offices with a separate finish, or three with the last practice fixed. Upcoming lunch bookings retain their order.</p>
          <button className="h-12 rounded-xl bg-white text-sm font-medium ring-1 ring-slate-200" type="button" disabled={pending} onClick={() => checkDrive()}>
            {pending ? "Working…" : "Calculate Driving Route"}
          </button>
          {navigation && drive && locatedCount === stops.length ? (
            <a className="grid h-12 place-items-center rounded-xl bg-[#10263E] text-sm font-medium text-white" href={navigation} target="_blank" rel="noreferrer">
              Start Route · Google Maps
            </a>
          ) : (
            <p className="grid h-12 place-items-center rounded-xl bg-slate-100 px-3 text-center text-xs text-[#66758B]">Calculate the driving route before opening navigation.</p>
          )}
          <button className="h-12 rounded-xl bg-[#19B78A] font-semibold text-[#06281f]" type="button" disabled={pending} onClick={save}>
            {pending ? "Working…" : "Save Route"}
          </button>
          <button type="button" disabled={pending} className="h-12 rounded-xl bg-white text-sm font-medium ring-1 ring-slate-200" onClick={() => { clearDrive(); setStops([]); setNote(""); setMessage(""); }}>Clear Route</button>
        </div>
      ) : null}
      </div>
      {tab === "saved" && (savedRoutes.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold">Recent saved routes</h2>
          <div className="mt-3 space-y-3">
            {savedRoutes.map(route => <article key={route.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="font-semibold text-[#10263E]">{new Date(route.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p><p className="text-xs text-slate-500">{route.stops.length} stops{route.settings ? " · Settings saved" : " · Legacy route"}</p></div>
                <button type="button" disabled={pending} onClick={() => restoreRoute(route)} className="rounded-xl bg-[#10263E] px-4 py-3 text-sm font-semibold text-white">Load Route</button>
              </div>
              <p className="mt-2 text-sm text-slate-600">{route.stops.map(stop => stop.name).join(" → ")}</p>
            </article>)}
          </div>
        </section>
      ) : <p className="rounded-xl bg-white p-4 text-sm text-slate-500">No saved route yet.</p>)}
    </div>
  );

  function restoreRoute(route: typeof savedRoutes[number]) {
    if (pending) return;
    clearDrive();
    const restored = route.stops.flatMap(stop => {
      const office = offices.find(item => item.id === stop.accountId);
      return office ? [{ accountId: office.id, name: office.name, lat: office.lat, lng: office.lng, reasons: [stop.reason], straightLineMiles: null }] : [];
    });
    setStops(restored);
    const settings = route.settings;
    setWorkStart(settings?.workStart ?? "08:00");
    setWorkEnd(settings?.workEnd ?? "17:00");
    setDefaultMinutes(settings?.defaultMinutes ?? 15);
    setVisitMinutes(settings?.visitMinutes ?? {});
    setStartMode(settings?.startMode ?? "current");
    setFinishMode(settings?.finishMode ?? "last");
    setStartAddress(settings?.startAddress ?? "");
    setFinishAddress(settings?.finishAddress ?? "");
    setSelectedId(null);
    setNote("");
    setMessage(restored.length === route.stops.length ? "Route restored. Calculate again for current driving estimates." : "Route restored with inactive or unavailable offices omitted. Recalculate before navigation.");
    setTab("current");
  }

  function reorder(fromId: string, toId: string) {
    if (pending || fromId === toId) return;
    clearDrive();
    setStops(current => {
      const from = current.findIndex(stop => stop.accountId === fromId);
      const to = current.findIndex(stop => stop.accountId === toId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      const [item] = next.splice(from, 1);
      if (!item) return current;
      next.splice(to, 0, item);
      return next;
    });
    setMessage("Stop order updated. Calculate the route again to refresh mileage and arrival estimates.");
  }

  function move(index: number, direction: -1 | 1) {
    clearDrive();
    setStops((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      if (!item) return current;
      next.splice(target, 0, item);
      return next;
    });
  }
}

function currentLocation() {
  return new Promise<{ lat: number; lng: number } | null>((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    const deadline = window.setTimeout(() => resolve(null), 6000);
    navigator.geolocation.getCurrentPosition(
      (position) => { window.clearTimeout(deadline); resolve({ lat: position.coords.latitude, lng: position.coords.longitude }); },
      () => { window.clearTimeout(deadline); resolve(null); },
      { enableHighAccuracy: false, timeout: 4000 },
    );
  });
}
