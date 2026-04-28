"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  ArrowLeft, Navigation, AlertTriangle,
  CheckCircle, Phone, ChevronRight, Loader2
} from "lucide-react";
import { getRoute, formatETA, formatDistance } from "@/lib/osrm";
import { getSupabase, isConfigured } from "@/lib/supabase";
import type { RouteData, Emergency, RoadReport } from "@/lib/types";
import type { RealtimeChannel } from "@supabase/supabase-js";

const NavigationMap = dynamic(
  () => import("@/components/maps/NavigationMap"),
  { ssr: false, loading: () => <div className="flex-1 skeleton" /> }
);

type NavStatus = "navigating" | "arrived" | "resolved";

const DEFAULT_LAT = 13.0827;
const DEFAULT_LNG = 80.2707;

function NavigateContent() {
  const params       = useSearchParams();
  const emergencyId  = params.get("emergency") ?? "";
  const dispatchId   = params.get("dispatch")  ?? "";

  const [emergency, setEmergency]   = useState<Emergency | null>(null);
  const [routeData, setRouteData]   = useState<RouteData | null>(null);
  const [roadReports] = useState<RoadReport[]>([]);
  const [navStatus, setNavStatus]   = useState<NavStatus>("navigating");
  const [myLat, setMyLat]           = useState(DEFAULT_LAT);
  const [myLng, setMyLng]           = useState(DEFAULT_LNG);
  const [gpsReady, setGpsReady]     = useState(false);
  const [loadingRoute, setLoadingRoute] = useState(true);
  const [stepIdx, setStepIdx]       = useState(0);
  const [resolveNote, setResolveNote]   = useState("");
  const [showResolve, setShowResolve]   = useState(false);
  const [showHazard,  setShowHazard]    = useState(false);
  const [submitting, setSubmitting]     = useState(false);
  const watchRef  = useRef<number | null>(null);
  const broadcastRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notConfiguredMode = !isConfigured;

  // Load emergency + dispatch
  useEffect(() => {
    if (!emergencyId || notConfiguredMode) {
      const timer = window.setTimeout(() => setLoadingRoute(false), 0);
      return () => window.clearTimeout(timer);
    }
    Promise.all([
      fetch(`/api/emergency/${emergencyId}`).then(r => r.ok ? r.json() : null),
    ]).then(([ed]) => {
      if (ed?.emergency) setEmergency(ed.emergency);
    }).catch(() => {}).finally(() => {});
  }, [emergencyId, notConfiguredMode]);

  // Start GPS watch
  useEffect(() => {
    if (!navigator.geolocation) return;
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setMyLat(pos.coords.latitude);
        setMyLng(pos.coords.longitude);
        setGpsReady(true);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
    return () => { if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current); };
  }, []);

  // Calculate route when we have GPS + emergency location
  const calcRoute = useCallback(async () => {
    if (!emergency || !gpsReady) return;
    const data = await getRoute(myLat, myLng, emergency.lat, emergency.lng);
    setRouteData(data);
    setLoadingRoute(false);
  }, [emergency, gpsReady, myLat, myLng]);

  useEffect(() => {
    const timer = window.setTimeout(() => calcRoute(), 0);
    return () => window.clearTimeout(timer);
  }, [calcRoute]);

  // Recalculate route every 30 s as position changes
  useEffect(() => {
    const t = setInterval(calcRoute, 30_000);
    return () => clearInterval(t);
  }, [calcRoute]);

  // Broadcast location to Supabase channel every 8 s
  useEffect(() => {
    if (notConfiguredMode || !dispatchId) return;
    let channel: RealtimeChannel | null = null;
    try {
      const sb = getSupabase();
      channel = sb.channel(`vol-loc-${dispatchId}`);
      channel.subscribe();
    } catch { return; }

    broadcastRef.current = setInterval(() => {
      channel?.send({
        type: "broadcast", event: "position",
        payload: { volunteer_id: localStorage.getItem("volunteer_id"), lat: myLat, lng: myLng, ts: Date.now() },
      });
    }, 8_000);

    return () => {
      clearInterval(broadcastRef.current ?? undefined);
      channel?.unsubscribe();
    };
  }, [dispatchId, myLat, myLng, notConfiguredMode]);

  // Advance turn steps as distance decreases
  useEffect(() => {
    if (!routeData?.steps?.length) return;
    const steps = routeData.steps;
    const elapsed = steps.slice(0, stepIdx).reduce((s, st) => s + st.distance_m, 0);
    const totalDone = routeData.distance_m - (routeData.distance_m * 0.95); // rough progress
    if (elapsed < totalDone && stepIdx < steps.length - 1) {
      const timer = window.setTimeout(() => setStepIdx(i => i + 1), 0);
      return () => window.clearTimeout(timer);
    }
  }, [routeData, stepIdx]);

  async function handleArrived() {
    setNavStatus("arrived");
    if (!dispatchId || notConfiguredMode) return;
    await fetch("/api/dispatch/arrived", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dispatch_id: dispatchId, volunteer_id: localStorage.getItem("volunteer_id") }),
    }).catch(() => {});
  }

  async function handleResolve() {
    setSubmitting(true);
    if (!dispatchId || notConfiguredMode) {
      setNavStatus("resolved");
      setSubmitting(false);
      return;
    }
    await fetch("/api/dispatch/resolve", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dispatch_id: dispatchId,
        volunteer_id: localStorage.getItem("volunteer_id"),
        resolution_note: resolveNote,
      }),
    }).catch(() => {});
    setShowResolve(false);
    setNavStatus("resolved");
    setSubmitting(false);
  }

  const toLat = emergency?.lat ?? 13.095;
  const toLng = emergency?.lng ?? 80.270;
  const etaText = routeData ? formatETA(routeData.duration_s) : "Calculating…";
  const distText = routeData ? formatDistance(routeData.distance_m) : "…";
  const currentStep = routeData?.steps?.[stepIdx];

  if (navStatus === "resolved") {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center p-6">
        <motion.div className="text-center max-w-sm"
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}>
          <div className="w-28 h-28 rounded-full bg-safe/15 border border-safe/30 flex items-center justify-center mx-auto mb-6 glow-safe">
            <CheckCircle size={50} className="text-safe" />
          </div>
          <h2 className="text-3xl font-extrabold mb-3">Emergency Resolved!</h2>
          <p className="text-hint text-sm mb-8">Thank you for responding. You made a difference today.</p>
          <div className="p-4 rounded-2xl bg-card border border-white/[0.07] text-left mb-6 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-hint">Emergency type</span>
              <span className="font-bold capitalize">{emergency?.emergency_type ?? "—"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-hint">Resolution</span>
              <span className="font-bold text-safe">Resolved ✓</span>
            </div>
          </div>
          <Link href="/volunteer/dashboard">
            <motion.button className="w-full py-4 rounded-xl font-bold text-sm text-black"
              style={{ background: "#34C759" }}
              whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.97 }}>
              Back to Dashboard
            </motion.button>
          </Link>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-surface flex flex-col relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] relative z-10 bg-surface/80 backdrop-blur-sm">
        <Link href="/volunteer/dashboard" className="flex items-center gap-2 text-hint text-sm hover:text-white transition-colors">
          <ArrowLeft size={16} /> Dashboard
        </Link>
        <div className="flex items-center gap-2">
          <Navigation size={14} className="text-azure" />
          <span className="text-sm font-semibold">En Route</span>
        </div>
        <button onClick={() => setShowHazard(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold/10 border border-gold/25 text-gold text-xs font-semibold hover:bg-gold/15 transition-colors">
          <AlertTriangle size={12} /> Report Hazard
        </button>
      </div>

      {/* Map */}
      <div className="flex-1 relative min-h-[300px]">
        {loadingRoute && !gpsReady ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <Loader2 size={28} className="text-ember animate-spin" />
            <p className="text-hint text-sm">Getting GPS location…</p>
          </div>
        ) : (
          <NavigationMap
            fromLat={myLat} fromLng={myLng}
            toLat={toLat}   toLng={toLng}
            routeData={routeData}
            roadReports={roadReports}
          />
        )}
      </div>

      {/* Bottom panel */}
      <div className="relative z-10 bg-card border-t border-white/[0.07] p-5">
        {/* ETA strip */}
        <div className="flex items-center justify-center gap-6 mb-4 p-3 rounded-xl bg-elevated border border-white/[0.06]">
          <div className="text-center">
            <div className="text-xl font-extrabold font-mono">{etaText}</div>
            <div className="text-hint text-xs">ETA</div>
          </div>
          <div className="w-px h-8 bg-white/10" />
          <div className="text-center">
            <div className="text-xl font-extrabold">{distText}</div>
            <div className="text-hint text-xs">remaining</div>
          </div>
          {!gpsReady && (
            <>
              <div className="w-px h-8 bg-white/10" />
              <div className="text-center">
                <Loader2 size={16} className="text-hint animate-spin mx-auto" />
                <div className="text-hint text-xs">GPS</div>
              </div>
            </>
          )}
        </div>

        {/* Turn instruction */}
        {currentStep && (
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-azure/15 border border-azure/25 flex items-center justify-center flex-shrink-0">
              <ChevronRight size={22} className="text-azure" />
            </div>
            <div className="flex-1">
              <div className="font-bold text-sm">{currentStep.instruction}</div>
              <div className="text-hint text-xs mt-0.5">in {formatDistance(currentStep.distance_m)}</div>
            </div>
          </div>
        )}

        {/* Emergency info */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-elevated border border-white/[0.06] mb-4">
          <span className="text-xl">{emergency ? (
            emergency.emergency_type === "flooding" ? "🌊" :
            emergency.emergency_type === "fire"     ? "🔥" :
            emergency.emergency_type === "medical"  ? "🏥" : "🆘"
          ) : "🆘"}</span>
          <div className="flex-1">
            <div className="text-sm font-semibold capitalize">{emergency?.emergency_type ?? "Emergency"}</div>
            <div className="text-hint text-xs truncate">{emergency?.address ?? "Location confirmed"}</div>
          </div>
          <a href="tel:112" className="p-2 rounded-xl bg-azure/10 border border-azure/20">
            <Phone size={14} className="text-azure" />
          </a>
        </div>

        {/* Action buttons */}
        {navStatus === "navigating" && (
          <motion.button onClick={handleArrived}
            className="w-full py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
            style={{ background: "#007AFF" }}
            whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.97 }}>
            <CheckCircle size={16} /> I&apos;ve Arrived
          </motion.button>
        )}

        {navStatus === "arrived" && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-safe/10 border border-safe/20 text-center">
              <div className="text-safe font-bold text-sm">✅ Arrived at scene</div>
              <div className="text-hint text-xs mt-0.5">Mark complete when emergency is handled</div>
            </div>
            <button onClick={() => setShowResolve(true)}
              className="w-full py-4 rounded-2xl font-bold text-sm text-black"
              style={{ background: "#34C759" }}>
              Mark as Resolved
            </button>
          </div>
        )}
      </div>

      {/* Hazard modal */}
      <AnimatePresence>
        {showHazard && (
          <motion.div className="fixed inset-0 bg-surface/80 backdrop-blur-sm z-50 flex items-end justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="w-full max-w-sm rounded-3xl bg-elevated border border-white/[0.1] p-6"
              initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }}>
              <h3 className="font-bold text-lg mb-4">Report Road Hazard</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                {["Road Flooded", "Road Blocked", "Debris / Tree", "Power Lines", "Bridge Closed", "Other"].map(type => (
                  <button key={type}
                    className="py-3 rounded-xl border border-white/[0.08] text-hint text-sm hover:border-gold/30 hover:text-gold hover:bg-gold/5 transition-all">
                    {type}
                  </button>
                ))}
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowHazard(false)}
                  className="flex-1 py-3 rounded-xl border border-white/[0.08] text-hint text-sm">Cancel</button>
                <button onClick={() => setShowHazard(false)}
                  className="flex-1 py-3 rounded-xl text-black font-bold text-sm" style={{ background: "#FFAA00" }}>
                  Report
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resolve modal */}
      <AnimatePresence>
        {showResolve && (
          <motion.div className="fixed inset-0 bg-surface/80 backdrop-blur-sm z-50 flex items-end justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="w-full max-w-sm rounded-3xl bg-elevated border border-white/[0.1] p-6"
              initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }}>
              <h3 className="font-bold text-lg mb-2">Mark as Resolved</h3>
              <p className="text-hint text-sm mb-4">Add a brief note about how the emergency was handled.</p>
              <textarea value={resolveNote} onChange={e => setResolveNote(e.target.value)}
                placeholder="e.g. Flood water pumped, resident evacuated safely…"
                className="w-full h-24 px-4 py-3 rounded-xl bg-surface border border-white/[0.08] text-white text-sm placeholder:text-dim outline-none resize-none focus:border-safe/40 transition-colors" />
              <div className="flex gap-3 mt-4">
                <button onClick={() => setShowResolve(false)}
                  className="flex-1 py-3 rounded-xl border border-white/[0.08] text-hint text-sm">Cancel</button>
                <button onClick={handleResolve} disabled={submitting}
                  className="flex-1 py-3 rounded-xl text-black font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{ background: "#34C759" }}>
                  {submitting ? <Loader2 size={16} className="animate-spin text-black" /> : "Confirm Resolved"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default function NavigatePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader2 size={28} className="text-ember animate-spin" />
      </div>
    }>
      <NavigateContent />
    </Suspense>
  );
}
