"use client";

import { useState, useEffect, Suspense, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowLeft, Clock, CheckCircle, AlertTriangle, Navigation, Zap, Phone, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Emergency, Dispatch } from "@/lib/types";

const EmergencyStatusMap = dynamic(
  () => import("@/components/maps/EmergencyStatusMap"),
  { ssr: false, loading: () => <div className="flex-1 skeleton rounded-2xl" /> }
);

const STATUS_STEPS = [
  { key:"reported",    label:"Reported",      desc:"Emergency received" },
  { key:"verified",    label:"Verified",       desc:"Location & type confirmed" },
  { key:"dispatching", label:"Dispatching",    desc:"Finding volunteers" },
  { key:"en_route",    label:"En Route",       desc:"Volunteers heading to you" },
  { key:"in_progress", label:"In Progress",    desc:"Team on site" },
  { key:"resolved",    label:"Resolved",       desc:"Emergency handled" },
];
const STATUS_IDX: Record<string, number> = {
  reported:0, verified:1, dispatching:2, en_route:3, in_progress:4, resolved:5,
  no_volunteers_found:2,
};
const VOL_COLOR: Record<string, string> = {
  accepted:"#34C759", en_route:"#007AFF", arrived:"#34C759", notified:"#FFAA00",
};

function StatusContent() {
  const params = useSearchParams();
  const urlId  = params.get("id") ?? "";
  const [emergencyId, setEmergencyId] = useState(urlId);

  // Read localStorage only on the client (avoids SSR error)
  useEffect(() => {
    if (urlId) return;
    const timer = window.setTimeout(() => {
      setEmergencyId(localStorage.getItem("emergency_id") ?? "");
    }, 0);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [emergency, setEmergency] = useState<Emergency | null>(null);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading]    = useState(true);

  // Load emergency + dispatches
  const load = useCallback(async () => {
    if (!emergencyId) { setLoading(false); return; }
    const res = await fetch(`/api/emergency/${emergencyId}`);
    if (!res.ok) { setLoading(false); return; }
    const data = await res.json();
    setEmergency(data.emergency);
    setDispatches(data.dispatches ?? []);
    setLoading(false);
  }, [emergencyId]);

  useEffect(() => {
    const timer = window.setTimeout(() => load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Realtime dispatch updates
  useEffect(() => {
    if (!emergencyId) return;
    const channel = supabase.channel(`emergency-${emergencyId}`)
      .on("postgres_changes", { event:"*", schema:"public", table:"dispatches",
        filter:`emergency_id=eq.${emergencyId}` },
        () => load())
      .on("postgres_changes", { event:"UPDATE", schema:"public", table:"emergencies",
        filter:`id=eq.${emergencyId}` },
        (payload) => setEmergency(payload.new as Emergency))
      .subscribe();
    return () => { channel.unsubscribe(); };
  }, [emergencyId, load]);

  const curIdx = STATUS_IDX[emergency?.status ?? "reported"] ?? 0;

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 size={28} className="text-ember animate-spin" /></div>
  );

  if (!emergency) return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
      <div className="text-4xl mb-4">🔍</div>
      <h2 className="text-xl font-bold mb-2">No active emergency found</h2>
      <p className="text-hint text-sm mb-6">Report an emergency first, or check the ID in the URL.</p>
      <Link href="/reporter/report" className="px-5 py-3 rounded-xl font-bold text-sm"
        style={{ background:"#FF3B30" }}>Report Emergency</Link>
    </div>
  );

  const activeDispatches = dispatches.filter(d => d.status !== "declined");

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative z-10">
      {/* Map */}
      <div className="flex-1 relative min-h-64">
        <EmergencyStatusMap emergency={emergency} dispatches={activeDispatches} />
      </div>

      {/* Right panel */}
      <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-white/[0.06] flex flex-col overflow-y-auto">
        {/* Emergency card */}
        <div className="p-5 border-b border-white/[0.06]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{emergency.emergency_type === "flooding" ? "🌊" : "🆘"}</span>
              <div>
                <div className="font-bold text-sm capitalize">{emergency.emergency_type}</div>
                <div className="text-hint text-xs">{emergency.address ?? "Location confirmed"}</div>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full"
              style={{ background:"rgba(255,59,48,0.15)", color:"#FF3B30", border:"1px solid rgba(255,59,48,0.25)" }}>
              {emergency.severity?.toUpperCase()}
            </span>
          </div>

          {/* Status timeline */}
          <div className="space-y-1 mt-4">
            {STATUS_STEPS.map((s,i) => (
              <div key={s.key} className="flex items-center gap-3">
                <div className="flex flex-col items-center">
                  <motion.div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: i<curIdx?"#34C759":i===curIdx?"#FF6B35":"rgba(36,36,58,1)",
                      border:`1.5px solid ${i<=curIdx?(i<curIdx?"#34C759":"#FF6B35"):"rgba(255,255,255,0.1)"}` }}
                    animate={i===curIdx?{ scale:[1,1.15,1] }:{}}
                    transition={{ duration:1, repeat:Infinity }}>
                    {i<curIdx ? <CheckCircle size={12} className="text-white" /> :
                     i===curIdx ? <div className="w-2 h-2 rounded-full bg-white" /> :
                     <div className="w-2 h-2 rounded-full bg-dim" />}
                  </motion.div>
                  {i<STATUS_STEPS.length-1 && (
                    <div className="w-px my-0.5" style={{ height:10, background:i<curIdx?"#34C759":"rgba(255,255,255,0.08)" }} />
                  )}
                </div>
                <div className="pb-1">
                  <div className={`text-xs font-semibold ${i<=curIdx?"text-white":"text-dim"}`}>{s.label}</div>
                  {i===curIdx && <div className="text-[10px] text-hint">{s.desc}</div>}
                </div>
              </div>
            ))}
          </div>

          {/* No volunteers found state */}
          {emergency.status === "no_volunteers_found" && (
            <div className="mt-4 p-3 rounded-xl bg-danger/10 border border-danger/20">
              <div className="flex items-start gap-2">
                <AlertTriangle size={14} className="text-danger flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-danger text-xs font-bold mb-1">No volunteers currently available</div>
                  <div className="text-hint text-xs">No trained volunteers are online in your area right now. Please call emergency services immediately.</div>
                </div>
              </div>
              <a href="tel:112" className="mt-3 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl font-bold text-sm"
                style={{ background:"#FF3B30" }}>
                <Phone size={14} /> Call 112 — Emergency Services
              </a>
            </div>
          )}
        </div>

        {/* Volunteers */}
        <div className="p-5 flex-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-hint mb-4">
            {activeDispatches.length > 0 ? `${activeDispatches.length} Volunteer${activeDispatches.length!==1?"s":""} Dispatched` : "Searching for Volunteers..."}
          </h3>

          {activeDispatches.length === 0 && emergency.status !== "no_volunteers_found" ? (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="w-12 h-12 rounded-full bg-ember/10 border border-ember/20 flex items-center justify-center mb-3">
                <Loader2 size={20} className="text-ember animate-spin" />
              </div>
              <p className="text-hint text-sm">Expanding search radius...</p>
              <p className="text-dim text-xs mt-1">Checking volunteers up to 10km away</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeDispatches.map((d,i) => {
                const vol = d.volunteers;
                const color = VOL_COLOR[d.status] ?? "#8E8EA0";
                return (
                  <motion.div key={d.id}
                    className="flex items-center gap-3 p-3 rounded-xl bg-card border border-white/[0.06]"
                    initial={{ opacity:0,x:10 }} animate={{ opacity:1,x:0 }}
                    transition={{ delay:i*0.1 }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                      style={{ background:`${color}20`, border:`1.5px solid ${color}40`, color }}>
                      {(vol?.name ?? "?").charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold">{vol?.name ?? "Volunteer"}</div>
                      <div className="text-hint text-xs flex items-center gap-1">
                        <Navigation size={9} />
                        {d.distance_km ? `${d.distance_km.toFixed(1)}km` : "en route"}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-xs font-bold capitalize" style={{ color }}>{d.status.replace("_"," ")}</div>
                      <div className="text-[10px] text-hint">Score {d.match_score?.toFixed(0)}</div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Actions */}
          <div className="mt-5 space-y-2">
            <a href="tel:112"
              className="w-full py-3 rounded-xl border border-white/[0.08] text-hint text-sm flex items-center justify-center gap-2 hover:bg-white/[0.04] transition-colors">
              <Phone size={14} /> Call 112 — Emergency Services
            </a>
            <button className="w-full py-3 rounded-xl border border-danger/20 text-danger text-sm flex items-center justify-center gap-2 hover:bg-danger/[0.06] transition-colors">
              <AlertTriangle size={14} /> Mark as false alarm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StatusPage() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => { const t = setInterval(()=>setElapsed(e=>e+1),1000); return ()=>clearInterval(t); }, []);
  const formatTime = (s:number) => `${Math.floor(s/60)}:${(s%60).toString().padStart(2,"0")}`;

  return (
    <main className="min-h-screen bg-surface flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[300px] rounded-full opacity-8 pointer-events-none"
        style={{ background:"radial-gradient(ellipse, #007AFF 0%, transparent 70%)" }} />
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] relative z-10">
        <Link href="/reporter/report" className="flex items-center gap-2 text-hint text-sm hover:text-white transition-colors">
          <ArrowLeft size={16} /> Back</Link>
        <div className="flex items-center gap-2"><Zap size={14} className="text-ember" /><span className="text-sm font-semibold">Emergency Status</span></div>
        <div className="flex items-center gap-1.5 text-sm font-mono text-hint">
          <Clock size={14} />{formatTime(elapsed)}
        </div>
      </div>
      <Suspense fallback={<div className="flex-1 flex items-center justify-center"><Loader2 size={24} className="animate-spin text-ember" /></div>}>
        <StatusContent />
      </Suspense>
    </main>
  );
}
