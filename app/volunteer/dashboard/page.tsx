"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Bell, Zap, Clock, Star, Award, ChevronRight,
  Activity, Wifi, WifiOff, Navigation, Shield,
  AlertTriangle, Loader2, MapPin, Phone
} from "lucide-react";
import { isConfigured } from "@/lib/supabase";
import type { Emergency, Volunteer, Dispatch } from "@/lib/types";

const VolunteerDashboardMap = dynamic(
  () => import("@/components/maps/VolunteerDashboardMap"),
  { ssr: false, loading: () => <div className="h-44 skeleton rounded-xl" /> }
);

const SEV_COLORS: Record<string, string> = {
  critical: "#FF3B30", high: "#FF6B35", medium: "#FFAA00", low: "#34C759",
};
const TYPE_EMOJI: Record<string, string> = {
  flooding: "🌊", fire: "🔥", medical: "🏥", collapse: "🏚",
  tree: "🌳", electrical: "⚡", accident: "🚗", gas: "💨",
};
const BADGES = [
  { icon: "🏅", label: "First Responder", color: "#FFAA00", threshold: 1 },
  { icon: "💧", label: "Flood Expert",    color: "#007AFF", threshold: 5 },
  { icon: "⚡", label: "Quick Response",  color: "#FF6B35", threshold: 10 },
  { icon: "🌟", label: "Community Hero",  color: "#34C759", threshold: 25 },
  { icon: "🔥", label: "Fire Ready",      color: "#FF3B30", threshold: 50 },
  { icon: "🏆", label: "Elite Volunteer", color: "#FFAA00", threshold: 100 },
];

// Chennai fallback when GPS not yet available
const DEFAULT_LAT = 13.0827;
const DEFAULT_LNG = 80.2707;

export default function VolunteerDashboard() {
  const [volunteer, setVolunteer]     = useState<Volunteer | null>(null);
  const [available, setAvailable]     = useState(false);
  const [toggling, setToggling]       = useState(false);
  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [activeDispatch, setActiveDispatch] = useState<(Dispatch & { emergency?: Emergency }) | null>(null);
  const [dispatchTimer, setDispatchTimer]   = useState(15);
  const [myLat, setMyLat] = useState(DEFAULT_LAT);
  const [myLng, setMyLng] = useState(DEFAULT_LNG);
  const [gpsReady, setGpsReady]   = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [weather, setWeather]     = useState(true);
  const watchIdRef   = useRef<number | null>(null);
  const locationPoll = useRef<ReturnType<typeof setInterval> | null>(null);
  const notConfiguredMode = !isConfigured;

  // Load volunteer from localStorage
  useEffect(() => {
    const id = localStorage.getItem("volunteer_id");
    if (!id || notConfiguredMode) {
      const timer = window.setTimeout(() => setLoadingData(false), 0);
      return () => window.clearTimeout(timer);
    }
    fetch(`/api/volunteer/profile?id=${id}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.volunteer) {
          setVolunteer(d.volunteer);
          setAvailable(
            d.volunteer.availability_status !== "offline" ||
            d.volunteer.is_location_active === true
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoadingData(false));
  }, [notConfiguredMode]);

  // Load nearby emergencies
  const loadEmergencies = useCallback(async () => {
    if (notConfiguredMode) { setLoadingData(false); return; }
    try {
      const res = await fetch("/api/emergency?status=active");
      if (res.ok) {
        const d = await res.json();
        setEmergencies(d.emergencies ?? []);
      }
    } catch { /* network error */ }
    setLoadingData(false);
  }, [notConfiguredMode]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadEmergencies(), 0);
    return () => window.clearTimeout(timer);
  }, [loadEmergencies]);

  // GPS — start watching when available
  const startGPS = useCallback((volunteerId: string) => {
    if (!navigator.geolocation) return;

    const success = (pos: GeolocationPosition) => {
      setMyLat(pos.coords.latitude);
      setMyLng(pos.coords.longitude);
      setGpsReady(true);
    };

    // Get initial fix
    navigator.geolocation.getCurrentPosition(success, () => {}, { enableHighAccuracy: true });

    // Continuous watch
    watchIdRef.current = navigator.geolocation.watchPosition(success, () => {}, {
      enableHighAccuracy: true, maximumAge: 5000,
    });

    // Send location to server every 10 s
    locationPoll.current = setInterval(async () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(async (p) => {
        await fetch("/api/volunteer/location", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ volunteer_id: volunteerId, lat: p.coords.latitude, lng: p.coords.longitude }),
        }).catch(() => {});
      }, () => {});
    }, 10_000);
  }, []);

  const stopGPS = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (locationPoll.current) {
      clearInterval(locationPoll.current);
      locationPoll.current = null;
    }
  }, []);

  // Toggle availability
  const handleToggle = useCallback(async () => {
    if (toggling || notConfiguredMode) return;
    const volunteerId = volunteer?.id ?? localStorage.getItem("volunteer_id");
    if (!volunteerId) return;

    setToggling(true);
    const next = !available;

    try {
      const body: Record<string, unknown> = { volunteer_id: volunteerId, active: next };
      if (next && gpsReady) { body.lat = myLat; body.lng = myLng; }

      const res = await fetch("/api/volunteer/toggle", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.volunteer) {
        setVolunteer(data.volunteer);
        setAvailable(
          data.volunteer.availability_status !== "offline" ||
          data.volunteer.is_location_active === true
        );
        if (next) startGPS(volunteerId);
        else       stopGPS();
      }
    } catch { /* offline */ }
    setToggling(false);
  }, [available, gpsReady, myLat, myLng, notConfiguredMode, startGPS, stopGPS, toggling, volunteer]);

  // Poll for dispatches when available
  useEffect(() => {
    if (!available || notConfiguredMode) return;
    const volunteerId = volunteer?.id ?? localStorage.getItem("volunteer_id");
    if (!volunteerId) return;

    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/volunteer/dispatches?volunteer_id=${volunteerId}`);
        if (res.ok) {
          const d = await res.json();
          if (d.pending?.length > 0) setActiveDispatch(d.pending[0]);
        }
      } catch { /* offline */ }
    }, 5_000);

    return () => clearInterval(poll);
  }, [available, notConfiguredMode, volunteer]);

  useEffect(() => {
    if (!available || notConfiguredMode || watchIdRef.current !== null) return;
    const volunteerId = volunteer?.id ?? localStorage.getItem("volunteer_id");
    if (volunteerId) startGPS(volunteerId);
  }, [available, notConfiguredMode, startGPS, volunteer]);

  // Dispatch countdown
  useEffect(() => {
    if (!activeDispatch) {
      const timer = window.setTimeout(() => setDispatchTimer(15), 0);
      return () => window.clearTimeout(timer);
    }
    const t = setInterval(() => {
      setDispatchTimer(n => {
        if (n <= 1) { setActiveDispatch(null); return 15; }
        return n - 1;
      });
    }, 1_000);
    return () => clearInterval(t);
  }, [activeDispatch]);

  // Cleanup GPS on unmount
  useEffect(() => () => stopGPS(), [stopGPS]);

  const totalResponses = volunteer?.total_responses ?? 0;
  const earnedBadges   = BADGES.filter(b => totalResponses >= b.threshold);

  // Nearby = within ~10 km (simple lat/lng distance check)
  const nearbyEmergencies = emergencies.filter(e => {
    const dlat = (e.lat - myLat) * 111;
    const dlng = (e.lng - myLng) * 111 * Math.cos(myLat * Math.PI / 180);
    return Math.sqrt(dlat * dlat + dlng * dlng) <= 10;
  });

  return (
    <main className="min-h-screen bg-surface flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-[500px] h-[300px] rounded-full opacity-10"
          style={{ background: "radial-gradient(ellipse, #34C759 0%, transparent 70%)" }} />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-ember/20 border border-ember/25 flex items-center justify-center font-bold text-ember text-sm">
            {volunteer?.name?.charAt(0) ?? "V"}
          </div>
          <div>
            <div className="text-sm font-bold">{volunteer?.name ?? "Volunteer"}</div>
            <div className="text-hint text-xs flex items-center gap-1">
              <Star size={10} className="text-gold fill-gold" />
              {volunteer?.performance_score?.toFixed(1) ?? "5.0"} · {totalResponses} responses
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="relative p-2 rounded-xl hover:bg-white/[0.06] transition-colors">
            <Bell size={18} className="text-hint" />
            {activeDispatch && <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger" />}
          </button>
          <Link href="/" className="p-2 rounded-xl hover:bg-white/[0.06] transition-colors">
            <Zap size={18} className="text-ember" />
          </Link>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto relative z-10">
        <div className="max-w-6xl mx-auto px-5 py-5 space-y-5">

          {/* No Supabase banner */}
          {notConfiguredMode && (
            <div className="rounded-2xl p-4 border border-gold/25 bg-gold/5">
              <div className="flex items-start gap-3">
                <AlertTriangle size={16} className="text-gold flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-sm text-gold mb-1">Backend not configured</div>
                  <div className="text-hint text-xs leading-relaxed">
                    Copy <code className="text-white bg-elevated px-1 rounded">.env.local.example</code> → <code className="text-white bg-elevated px-1 rounded">.env.local</code>,
                    add your Supabase credentials, and restart the server.
                    Until then the UI is shown in demo mode with no live data.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Availability toggle */}
          <motion.div
            className="rounded-2xl p-6 border transition-all duration-500"
            style={{
              background: available ? "rgba(52,199,89,0.08)" : "rgba(26,26,36,0.9)",
              borderColor: available ? "rgba(52,199,89,0.3)" : "rgba(255,255,255,0.07)",
            }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {available && (
                    <>
                      <div className="pulse-ring absolute inset-0 rounded-full bg-safe/20 w-14 h-14" />
                      <div className="pulse-ring-2 absolute inset-0 rounded-full bg-safe/10 w-14 h-14" />
                    </>
                  )}
                  <div className="relative w-14 h-14 rounded-full flex items-center justify-center"
                    style={{
                      background: available ? "rgba(52,199,89,0.2)" : "rgba(36,36,58,1)",
                      border: `2px solid ${available ? "#34C759" : "rgba(255,255,255,0.1)"}`,
                    }}>
                    {toggling
                      ? <Loader2 size={22} className="text-safe animate-spin" />
                      : available
                        ? <Wifi size={22} className="text-safe" />
                        : <WifiOff size={22} className="text-dim" />}
                  </div>
                </div>
                <div>
                  <div className="text-xl font-extrabold mb-0.5">
                    {available ? "You're Available" : "You're Offline"}
                  </div>
                  <div className="text-hint text-sm">
                    {available
                      ? gpsReady
                        ? "Location active · Receiving emergency alerts"
                        : "Getting GPS…"
                      : "Toggle on to receive emergency dispatches"}
                  </div>
                </div>
              </div>
              <button
                onClick={handleToggle}
                disabled={toggling}
                className="relative w-16 h-8 rounded-full transition-all duration-300 flex-shrink-0 disabled:opacity-60"
                style={{ background: available ? "#34C759" : "#24243A" }}>
                <motion.div
                  className="absolute top-1 w-6 h-6 rounded-full shadow-lg"
                  style={{ background: available ? "#fff" : "#4A4A5A" }}
                  animate={{ x: available ? 36 : 2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }} />
              </button>
            </div>

            <AnimatePresence>
              {available && gpsReady && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }} className="mt-4 pt-4 border-t border-safe/15">
                  <div className="flex items-center gap-2 text-safe text-sm">
                    <MapPin size={14} />
                    <span>GPS: {myLat.toFixed(4)}, {myLng.toFixed(4)} · Broadcasting every 10s</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Weather alert */}
          <AnimatePresence>
            {weather && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                className="rounded-2xl p-4 border border-gold/25 flex items-start gap-4"
                style={{ background: "rgba(255,170,0,0.08)" }}>
                <div className="w-10 h-10 rounded-xl bg-gold/20 flex items-center justify-center flex-shrink-0 text-xl">⛈️</div>
                <div className="flex-1">
                  <div className="font-bold text-sm text-gold mb-0.5">⚠️ Weather Alert — Heavy Rainfall</div>
                  <div className="text-hint text-xs leading-relaxed">
                    Heavy flooding predicted in Velachery zone starting ~6:00 PM today. Pre-stage equipment if possible.
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button className="px-3 py-1.5 rounded-lg bg-gold text-black text-xs font-bold">I&apos;m Ready</button>
                    <button onClick={() => setWeather(false)} className="px-3 py-1.5 rounded-lg bg-elevated text-hint text-xs">Dismiss</button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Activity, label: "Responses",      value: String(totalResponses),                            color: "#FF6B35" },
              { icon: Clock,    label: "Avg Response",   value: "—",                                               color: "#007AFF" },
              { icon: Shield,   label: "Reliability",    value: `${Math.min(98, 95 + totalResponses)}%`,           color: "#34C759" },
              { icon: Star,     label: "Rating",         value: (volunteer?.performance_score ?? 5.0).toFixed(1),  color: "#FFAA00" },
            ].map(({ icon: Icon, label, value, color }) => (
              <div key={label} className="rounded-2xl p-4 bg-card border border-white/[0.06]">
                <Icon size={18} className="mb-2" style={{ color }} />
                <div className="text-xl font-extrabold mb-0.5">{value}</div>
                <div className="text-hint text-xs">{label}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Nearby emergencies */}
            <div className="rounded-2xl bg-card border border-white/[0.06] p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm">Nearby Emergencies</h3>
                {loadingData && <Loader2 size={14} className="text-hint animate-spin" />}
              </div>

              {!available ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="text-4xl mb-3">🌤️</div>
                  <div className="text-hint text-sm">Your community is safe right now.</div>
                  <div className="text-dim text-xs mt-1">Toggle available to see alerts</div>
                </div>
              ) : nearbyEmergencies.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="text-4xl mb-3">✅</div>
                  <div className="text-hint text-sm">No active emergencies nearby.</div>
                  {notConfiguredMode && <div className="text-dim text-xs mt-1">(No Supabase data)</div>}
                </div>
              ) : (
                <div className="space-y-3">
                  {nearbyEmergencies.slice(0, 4).map((e, i) => {
                    const color = SEV_COLORS[e.severity];
                    return (
                      <motion.div key={e.id}
                        className="flex items-start gap-3 p-3 rounded-xl border cursor-pointer hover:opacity-90 transition-opacity"
                        style={{ background: `${color}10`, borderColor: `${color}25` }}
                        initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.07 }}
                        whileHover={{ scale: 1.01 }}>
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-lg"
                          style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                          {TYPE_EMOJI[e.emergency_type] ?? "🆘"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-semibold text-sm capitalize">{e.emergency_type}</span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                              style={{ color, background: `${color}20` }}>{e.severity}</span>
                          </div>
                          <div className="text-hint text-xs truncate">{e.address}</div>
                        </div>
                        <ChevronRight size={14} className="text-dim flex-shrink-0 mt-1" />
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Badges + mini map */}
            <div className="space-y-4">
              {/* Badges */}
              <div className="rounded-2xl bg-card border border-white/[0.06] p-5">
                <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                  <Award size={16} className="text-gold" /> Achievements
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {BADGES.map(b => {
                    const earned = totalResponses >= b.threshold;
                    return (
                      <div key={b.label}
                        className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center"
                        style={{
                          background: earned ? `${b.color}12` : "rgba(26,26,36,0.5)",
                          border: `1px solid ${earned ? `${b.color}30` : "rgba(255,255,255,0.05)"}`,
                          opacity: earned ? 1 : 0.35,
                        }}>
                        <span className={`text-xl ${!earned ? "grayscale" : ""}`}>{b.icon}</span>
                        <span className="text-[9px] font-semibold leading-tight"
                          style={{ color: earned ? b.color : "#4A4A5A" }}>{b.label}</span>
                      </div>
                    );
                  })}
                </div>
                {earnedBadges.length === 0 && (
                  <p className="text-center text-hint text-xs mt-3">Complete your first response to earn badges.</p>
                )}
              </div>

              {/* Map */}
              {available && (
                <div className="rounded-2xl bg-card border border-white/[0.06] p-4">
                  <h3 className="font-bold text-sm mb-3 flex items-center justify-between">
                    Coverage Zone <span className="text-hint text-xs font-normal">10km radius</span>
                  </h3>
                  <div style={{ height: 140 }}>
                    <VolunteerDashboardMap
                      volunteerLat={myLat}
                      volunteerLng={myLng}
                      emergencies={nearbyEmergencies}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quick links */}
          <div className="flex gap-3">
            <Link href="/volunteer/register"
              className="flex-1 py-3 rounded-xl border border-white/[0.08] text-hint text-sm flex items-center justify-center gap-2 hover:bg-white/[0.04] transition-colors">
              <Shield size={14} /> Update Profile
            </Link>
            <a href="tel:112"
              className="flex-1 py-3 rounded-xl border border-danger/20 text-danger text-sm flex items-center justify-center gap-2 hover:bg-danger/[0.06] transition-colors">
              <Phone size={14} /> Call 112
            </a>
          </div>
        </div>
      </div>

      {/* Dispatch alert overlay */}
      <AnimatePresence>
        {activeDispatch && (
          <motion.div className="fixed inset-0 bg-surface/70 backdrop-blur-md z-50 flex items-end justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="w-full max-w-sm"
              initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}>
              <div className="rounded-3xl bg-elevated border border-danger/25 p-6 glow-danger">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-danger text-xs font-bold uppercase mb-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-danger animate-pulse" />
                      Emergency Dispatch
                    </div>
                    <h3 className="text-xl font-extrabold capitalize">
                      {activeDispatch.emergency?.emergency_type ?? "Emergency"}
                    </h3>
                  </div>
                  {/* Countdown ring */}
                  <div className="relative w-14 h-14 flex-shrink-0">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
                      <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,59,48,0.15)" strokeWidth="3" />
                      <circle cx="24" cy="24" r="20" fill="none" stroke="#FF3B30" strokeWidth="3"
                        strokeDasharray="125.7"
                        strokeDashoffset={125.7 * (1 - dispatchTimer / 15)}
                        style={{ transition: "stroke-dashoffset 1s linear" }} />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center text-danger font-bold text-sm">
                      {dispatchTimer}s
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-danger/8 border border-danger/15 mb-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin size={13} className="text-danger" />
                    <span>{activeDispatch.emergency?.address ?? "Location on map"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Navigation size={13} className="text-hint" />
                    <span className="text-hint">{activeDispatch.distance_km?.toFixed(1)} km away</span>
                    <span className="ml-auto text-xs font-bold px-2 py-0.5 rounded-full bg-safe/15 text-safe">
                      {activeDispatch.match_score?.toFixed(0)}% match
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold uppercase mb-4"
                  style={{ color: SEV_COLORS[activeDispatch.emergency?.severity ?? "high"] }}>
                  <div className="w-2 h-2 rounded-full" style={{ background: SEV_COLORS[activeDispatch.emergency?.severity ?? "high"] }} />
                  {activeDispatch.emergency?.severity ?? "high"} severity
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <motion.button
                    onClick={() => setActiveDispatch(null)}
                    className="py-4 rounded-2xl font-bold text-sm border border-white/[0.1] text-hint hover:bg-white/[0.04] transition-colors"
                    whileTap={{ scale: 0.96 }}>
                    Decline
                  </motion.button>
                  <Link href={`/volunteer/navigate?emergency=${activeDispatch.emergency_id}&dispatch=${activeDispatch.id}`}>
                    <motion.button
                      className="w-full py-4 rounded-2xl font-bold text-sm text-black glow-safe"
                      style={{ background: "#34C759" }}
                      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                      Accept →
                    </motion.button>
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
