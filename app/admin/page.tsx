"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Activity, AlertTriangle, Users, MapPin, Shield,
  CheckCircle, Eye, Ban, Bell, BarChart3, Map,
  FileWarning, Settings, Zap, RefreshCw, Loader2,
  Download, Wifi, WifiOff,
} from "lucide-react";
import {
  BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { emergencyConfig, severityConfig } from "@/lib/utils";
import type { Emergency, Volunteer } from "@/lib/types";

// ── Types ─────────────────────────────────────────────────────────────────────
interface AdminStats {
  active_emergencies:  number;
  resolved_today:      number;
  volunteers_online:   number;
  total_volunteers:    number;
}
interface AdminData {
  stats:        AdminStats;
  emergencies:  Emergency[];
  volunteers:   Volunteer[];
  falseReports: Emergency[];
}

// ── Constants ─────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { icon: Map,         label: "Live Map",       id: "map"       },
  { icon: Activity,    label: "Emergencies",    id: "emergency" },
  { icon: Users,       label: "Volunteers",     id: "volunteers"},
  { icon: FileWarning, label: "False Reports",  id: "false"     },
  { icon: BarChart3,   label: "Analytics",      id: "analytics" },
  { icon: Settings,    label: "Settings",       id: "settings"  },
];

const STATUS_COLOR: Record<string, string> = {
  available: "#34C759", en_route: "#007AFF", on_call: "#FFAA00",
  dispatched: "#FF6B35", offline: "#4A4A5A",
};
const SEV_COLOR: Record<string, string> = {
  critical: "#FF3B30", high: "#FF6B35", medium: "#FFAA00", low: "#34C759",
};
const TYPE_EMOJI: Record<string, string> = {
  flooding:"🌊", fire:"🔥", medical:"🏥", collapse:"🏚",
  tree:"🌳", electrical:"⚡", accident:"🚗", gas:"💨",
};

// Chennai approximate bounding box for the decorative map
const MAP_BOUNDS = { latMin: 12.85, latMax: 13.30, lngMin: 80.05, lngMax: 80.35 };
function toMapPos(lat: number, lng: number) {
  const x = ((lng - MAP_BOUNDS.lngMin) / (MAP_BOUNDS.lngMax - MAP_BOUNDS.lngMin)) * 100;
  const y = (1 - (lat - MAP_BOUNDS.latMin) / (MAP_BOUNDS.latMax - MAP_BOUNDS.latMin)) * 100;
  return { x: Math.min(95, Math.max(3, x)), y: Math.min(95, Math.max(3, y)) };
}

// ── Tooltip ───────────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }: {
  active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-elevated border border-white/10 rounded-xl p-3 text-xs shadow-xl">
      <div className="text-hint mb-1.5 font-semibold">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-white font-bold">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AdminPage() {
  const [activeNav, setActiveNav] = useState("map");
  const [liveTime, setLiveTime]   = useState(new Date());
  const [data, setData]           = useState<AdminData | null>(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [aiConfigured, setAiConfigured]   = useState<boolean | null>(null);

  // Clock
  useEffect(() => {
    const t = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── Data fetch ──────────────────────────────────────────────────────────────
  const load = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    try {
      const res  = await fetch("/api/admin");
      const json = await res.json();
      if (json.error) { setNotConfigured(true); return; }
      setData(json as AdminData);
      setNotConfigured(false);
    } catch { /* network error — keep stale data */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => load(), 0);
    const interval = setInterval(() => load(), 30000);
    return () => {
      window.clearTimeout(loadTimer);
      clearInterval(interval);
    };
  }, [load]);

  // Check AI (voice-chat) API key on settings tab open
  const checkAiHealth = useCallback(async () => {
    if (aiConfigured !== null) return; // already checked
    try {
      const res = await fetch("/api/voice-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [] }),
      });
      setAiConfigured(res.ok || res.status !== 503);
    } catch {
      setAiConfigured(false);
    }
  }, [aiConfigured]);

  // Export audit log as JSON download
  const handleExport = useCallback(async () => {
    setExportLoading(true);
    try {
      const [emergRes, adminRes] = await Promise.all([
        fetch("/api/emergency"),
        fetch("/api/admin"),
      ]);
      const emergJson  = emergRes.ok  ? await emergRes.json()  : {};
      const adminJson  = adminRes.ok  ? await adminRes.json()  : {};

      const payload = {
        exported_at: new Date().toISOString(),
        stats:       adminJson.stats       ?? {},
        emergencies: emergJson.emergencies ?? adminJson.emergencies ?? [],
        volunteers:  adminJson.volunteers  ?? [],
        false_reports: adminJson.falseReports ?? [],
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url  = URL.createObjectURL(blob);
      const a    = Object.assign(document.createElement("a"), {
        href:     url,
        download: `rapidresponse-audit-${new Date().toISOString().slice(0, 10)}.json`,
      });
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Export failed: " + (e instanceof Error ? e.message : "Unknown error"));
    } finally {
      setExportLoading(false);
    }
  }, []);

  // ── Derived data ────────────────────────────────────────────────────────────
  const stats        = data?.stats;
  const emergencies  = useMemo(() => data?.emergencies  ?? [], [data?.emergencies]);
  const volunteers   = data?.volunteers   ?? [];
  const falseReports = data?.falseReports ?? [];

  // Emergency-type distribution for analytics chart
  const typeChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    emergencies.forEach(e => {
      const t = e.emergency_type || "unknown";
      counts[t] = (counts[t] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([type, count]) => ({
        type: type.charAt(0).toUpperCase() + type.slice(1),
        count,
        fill: (emergencyConfig as Record<string, { color: string }>)[type]?.color ?? "#8E8EA0",
      }))
      .sort((a, b) => b.count - a.count);
  }, [emergencies]);

  const resolvedCount    = emergencies.filter(e => e.status === "resolved").length;
  const resolutionRate   = emergencies.length > 0 ? Math.round((resolvedCount / emergencies.length) * 100) : 0;
  const falseReportRate  = emergencies.length > 0
    ? ((falseReports.length / emergencies.length) * 100).toFixed(1)
    : "0.0";

  // ── Shared loading / error states ───────────────────────────────────────────
  if (loading) {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-hint">
          <Loader2 size={32} className="animate-spin text-ember" />
          <p className="text-sm">Loading from database...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-surface flex relative overflow-hidden">

      {/* ── Sidebar ── */}
      <aside className="w-60 flex-shrink-0 border-r border-white/[0.06] flex flex-col relative z-10">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-white/[0.06]">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-ember/20 border border-ember/30 flex items-center justify-center">
              <Zap size={16} className="text-ember" />
            </div>
            <div>
              <div className="font-bold text-sm">RapidResponse</div>
              <div className="text-dim text-[10px]">Admin Console</div>
            </div>
          </Link>
        </div>

        {/* Live clock */}
        <div className="px-5 py-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <motion.div className="w-2 h-2 rounded-full bg-safe"
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }} />
            <span className="text-hint text-xs font-mono">
              {liveTime.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-1">
          {NAV_ITEMS.map(({ icon: Icon, label, id }) => (
            <button key={id} onClick={() => setActiveNav(id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{
                background: activeNav === id ? "rgba(255,107,53,0.12)" : "transparent",
                color:      activeNav === id ? "#FF6B35"                : "#8E8EA0",
                border:     activeNav === id ? "1px solid rgba(255,107,53,0.2)" : "1px solid transparent",
              }}>
              <Icon size={16} />
              {label}
              {id === "false" && falseReports.length > 0 && (
                <span className="ml-auto w-5 h-5 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center">
                  {falseReports.length > 9 ? "9+" : falseReports.length}
                </span>
              )}
              {id === "map" && (
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-safe/15 text-safe font-bold">LIVE</span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 mx-3 mb-4 rounded-2xl bg-card border border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-ember/20 border border-ember/25 flex items-center justify-center font-bold text-ember text-xs">A</div>
            <div>
              <div className="text-xs font-semibold">Admin User</div>
              <div className="text-dim text-[10px]">Super Admin</div>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] flex-shrink-0">
          <div>
            <h1 className="text-lg font-bold capitalize">
              {NAV_ITEMS.find(n => n.id === activeNav)?.label || "Dashboard"}
            </h1>
            <p className="text-hint text-xs">
              {notConfigured ? "⚠️ Backend not configured — add Supabase credentials to .env.local" : "Live data from database · Auto-refreshes every 30s"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <motion.button
              onClick={() => load(true)}
              className="p-2 rounded-xl hover:bg-white/[0.06] transition-colors"
              whileTap={{ rotate: 180 }}
              transition={{ duration: 0.4 }}>
              <RefreshCw size={16} className={refreshing ? "text-ember animate-spin" : "text-hint"} />
            </motion.button>
            <button className="relative p-2 rounded-xl hover:bg-white/[0.06] transition-colors">
              <Bell size={16} className="text-hint" />
              {(stats?.active_emergencies ?? 0) > 0 && (
                <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger" />
              )}
            </button>
          </div>
        </div>

        {/* Backend not configured banner */}
        {notConfigured && (
          <div className="mx-6 mt-4 p-4 rounded-xl bg-gold/10 border border-gold/25 text-gold text-sm flex items-start gap-3">
            <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-0.5">Backend not configured</p>
              <p className="text-xs text-gold/80">Add your Supabase credentials to <code className="font-mono bg-gold/10 px-1 rounded">.env.local</code> and restart the dev server to see real data.</p>
            </div>
          </div>
        )}

        {/* Empty-database banner */}
        {!notConfigured && data && (stats?.total_volunteers ?? 0) === 0 && (stats?.active_emergencies ?? 0) === 0 && (
          <div className="mx-6 mt-4 p-4 rounded-xl bg-azure/10 border border-azure/25 text-azure text-sm flex items-start gap-3">
            <Shield size={16} className="flex-shrink-0 mt-0.5" />
            <p>Database is connected but empty. Register volunteers and report an emergency to see real data here.</p>
          </div>
        )}

        {/* ── Content area ── */}
        <div className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">

            {/* ════ LIVE MAP ════ */}
            {activeNav === "map" && (
              <motion.div key="map" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-5">

                {/* Real stat cards */}
                <div className="grid grid-cols-4 gap-4">
                  {[
                    { label: "Active Emergencies", value: stats?.active_emergencies ?? 0, color: "#FF3B30", icon: AlertTriangle },
                    { label: "Volunteers Online",  value: stats?.volunteers_online ?? 0,  color: "#34C759", icon: Users         },
                    { label: "Resolved Today",     value: stats?.resolved_today ?? 0,     color: "#FFAA00", icon: CheckCircle   },
                    { label: "Total Volunteers",   value: stats?.total_volunteers ?? 0,   color: "#007AFF", icon: Shield        },
                  ].map(({ label, value, color, icon: Icon }) => (
                    <div key={label} className="rounded-2xl p-4 bg-card border border-white/[0.06]">
                      <div className="flex items-center justify-between mb-3">
                        <Icon size={16} style={{ color }} />
                        <div className="w-2 h-2 rounded-full" style={{ background: color, opacity: value > 0 ? 1 : 0.3 }} />
                      </div>
                      <div className="text-2xl font-extrabold mb-0.5">{value}</div>
                      <div className="text-hint text-xs">{label}</div>
                    </div>
                  ))}
                </div>

                {/* Map panel */}
                <div className="rounded-2xl bg-card border border-white/[0.06] overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                    <h3 className="font-bold text-sm">Emergency Positions</h3>
                    <div className="flex items-center gap-3">
                      {[
                        { c: "#FF3B30", l: "Critical" }, { c: "#FF6B35", l: "High" },
                        { c: "#FFAA00", l: "Medium"   }, { c: "#34C759", l: "Low"  },
                      ].map(l => (
                        <div key={l.l} className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full" style={{ background: l.c }} />
                          <span className="text-hint text-xs">{l.l}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="relative" style={{ height: 420, background: "#090910" }}>
                    {/* Grid lines */}
                    {Array.from({ length: 14 }).map((_, i) => (
                      <div key={`h${i}`} className="absolute w-full border-t border-white/[0.025]" style={{ top: `${(i + 1) * 6.7}%` }} />
                    ))}
                    {Array.from({ length: 14 }).map((_, i) => (
                      <div key={`v${i}`} className="absolute h-full border-l border-white/[0.025]" style={{ left: `${(i + 1) * 6.7}%` }} />
                    ))}
                    {/* Major roads */}
                    {[20, 40, 60, 80].map(p => (
                      <div key={`hr${p}`} className="absolute w-full border-t border-white/[0.055]" style={{ top: `${p}%` }} />
                    ))}
                    {[25, 50, 75].map(p => (
                      <div key={`vr${p}`} className="absolute h-full border-l border-white/[0.055]" style={{ left: `${p}%` }} />
                    ))}

                    {/* Real emergency markers */}
                    {emergencies.filter(e => e.lat && e.lng).map((e, i) => {
                      const color = SEV_COLOR[e.severity] ?? "#8E8EA0";
                      const { x, y } = toMapPos(e.lat, e.lng);
                      return (
                        <motion.div key={e.id}
                          className="absolute"
                          style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%,-50%)" }}
                          initial={{ opacity: 0, scale: 0 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.05 }}>
                          <div className="pulse-ring absolute rounded-full w-8 h-8" style={{ background: `${color}25` }} />
                          <div
                            className="relative w-8 h-8 rounded-full border-2 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform"
                            style={{ background: `${color}20`, borderColor: color }}
                            title={`${e.emergency_type} · ${e.severity} · ${e.address ?? ""}`}>
                            <span className="text-xs">{TYPE_EMOJI[e.emergency_type] ?? "🆘"}</span>
                          </div>
                        </motion.div>
                      );
                    })}

                    {/* Empty state overlay */}
                    {emergencies.filter(e => e.lat && e.lng).length === 0 && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <p className="text-dim text-sm">No active emergencies with GPS coordinates</p>
                      </div>
                    )}

                    <div className="absolute top-3 left-3 px-2.5 py-1.5 rounded-xl bg-black/60 backdrop-blur-sm text-hint text-xs font-semibold">
                      Greater Chennai · Live
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ════ EMERGENCIES ════ */}
            {activeNav === "emergency" && (
              <motion.div key="emergency" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">All Emergencies ({emergencies.length})</h2>
                  <span className="text-hint text-xs">Showing last 20 · ordered by newest</span>
                </div>

                {emergencies.length === 0 ? (
                  <div className="rounded-2xl bg-card border border-white/[0.06] p-12 flex flex-col items-center text-center">
                    <div className="text-4xl mb-4">📭</div>
                    <h3 className="font-bold mb-1">No emergencies yet</h3>
                    <p className="text-hint text-sm">Emergencies reported through the reporter flow will appear here.</p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-card border border-white/[0.06] overflow-hidden">
                    <div className="grid grid-cols-6 gap-4 px-5 py-3 border-b border-white/[0.06] text-xs font-bold uppercase tracking-wider text-hint">
                      <div className="col-span-2">Emergency</div>
                      <div>Severity</div>
                      <div>Status</div>
                      <div>People</div>
                      <div>Reported</div>
                    </div>
                    {emergencies.map((e, i) => {
                      const sev = severityConfig[e.severity as keyof typeof severityConfig];
                      return (
                        <motion.div key={e.id}
                          className="grid grid-cols-6 gap-4 px-5 py-4 border-b border-white/[0.04] items-center hover:bg-elevated/40 transition-colors"
                          initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04 }}>
                          <div className="col-span-2 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                              style={{ background: `${sev?.color ?? "#8E8EA0"}15`, border: `1px solid ${sev?.color ?? "#8E8EA0"}25` }}>
                              {TYPE_EMOJI[e.emergency_type] ?? "🆘"}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold capitalize">{e.emergency_type}</div>
                              <div className="text-hint text-xs flex items-center gap-1 truncate">
                                <MapPin size={9} className="flex-shrink-0" />
                                <span className="truncate">{e.address ?? `${e.lat?.toFixed(4)}, ${e.lng?.toFixed(4)}`}</span>
                              </div>
                            </div>
                          </div>
                          <div>
                            <span className="text-xs font-bold uppercase px-2 py-1 rounded-full"
                              style={{ color: sev?.color, background: `${sev?.color}18`, border: `1px solid ${sev?.color}25` }}>
                              {e.severity}
                            </span>
                          </div>
                          <div>
                            <span className="text-xs font-semibold px-2 py-1 rounded-lg capitalize"
                              style={{
                                background: e.status === "resolved" ? "rgba(52,199,89,0.1)"
                                  : e.status === "dispatching" || e.status === "en_route" ? "rgba(0,122,255,0.1)"
                                  : "rgba(255,107,53,0.1)",
                                color: e.status === "resolved" ? "#34C759"
                                  : e.status === "dispatching" || e.status === "en_route" ? "#007AFF"
                                  : "#FF6B35",
                                border: `1px solid ${e.status === "resolved" ? "rgba(52,199,89,0.2)" : e.status === "dispatching" || e.status === "en_route" ? "rgba(0,122,255,0.2)" : "rgba(255,107,53,0.2)"}`,
                              }}>
                              {e.status?.replace("_", " ")}
                            </span>
                          </div>
                          <div className="text-sm font-semibold">{e.people_at_risk ?? 0}</div>
                          <div className="text-hint text-xs">
                            {new Date(e.created_at).toLocaleString("en-IN", {
                              day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                            })}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* ════ VOLUNTEERS ════ */}
            {activeNav === "volunteers" && (
              <motion.div key="volunteers" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">Volunteer Registry ({stats?.total_volunteers ?? 0} total)</h2>
                  {(stats?.volunteers_online ?? 0) > 0 && (
                    <div className="px-3 py-1.5 rounded-xl bg-safe/10 border border-safe/20 text-safe text-xs font-semibold flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-safe animate-pulse" />
                      {stats?.volunteers_online} sharing location
                    </div>
                  )}
                </div>

                {volunteers.length === 0 ? (
                  <div className="rounded-2xl bg-card border border-white/[0.06] p-12 flex flex-col items-center text-center">
                    <div className="text-4xl mb-4">👥</div>
                    <h3 className="font-bold mb-1">No volunteers registered yet</h3>
                    <p className="text-hint text-sm">Volunteers who complete registration appear here.</p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-card border border-white/[0.06] overflow-hidden">
                    <div className="grid grid-cols-7 gap-3 px-5 py-3 border-b border-white/[0.06] text-xs font-bold uppercase tracking-wider text-hint">
                      <div className="col-span-2">Volunteer</div>
                      <div>Status</div>
                      <div>Skills</div>
                      <div>Equipment</div>
                      <div>Responses</div>
                      <div>Score</div>
                    </div>
                    {volunteers.map((v, i) => {
                      const color = STATUS_COLOR[v.availability_status] ?? "#8E8EA0";
                      return (
                        <motion.div key={v.id}
                          className="grid grid-cols-7 gap-3 px-5 py-4 border-b border-white/[0.04] items-center hover:bg-elevated/40 transition-colors"
                          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.05 }}>
                          <div className="col-span-2 flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                              style={{ background: `${color}20`, border: `1.5px solid ${color}40`, color }}>
                              {(v.name ?? "?").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{v.name}</div>
                              <div className="text-hint text-xs">{v.phone}</div>
                            </div>
                          </div>
                          <div>
                            <span className="text-xs font-bold px-2 py-1 rounded-full capitalize"
                              style={{ color, background: `${color}15`, border: `1px solid ${color}25` }}>
                              {v.availability_status?.replace("_", " ")}
                            </span>
                          </div>
                          <div className="text-sm font-semibold">{v.skills?.length ?? 0}</div>
                          <div className="text-sm font-semibold">{v.equipment?.length ?? 0}</div>
                          <div className="text-sm font-semibold">{v.total_responses ?? 0}</div>
                          <div>
                            <div className="text-sm font-bold"
                              style={{ color: (v.performance_score ?? 0) >= 4 ? "#34C759" : "#FFAA00" }}>
                              {v.performance_score?.toFixed(1) ?? "—"}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* ════ FALSE REPORTS ════ */}
            {activeNav === "false" && (
              <motion.div key="false" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">False Report Queue</h2>
                  <span className={`text-sm font-semibold ${falseReports.length > 0 ? "text-danger" : "text-safe"}`}>
                    {falseReports.length} {falseReports.length === 1 ? "report" : "reports"}
                  </span>
                </div>

                {falseReports.length === 0 ? (
                  <div className="rounded-2xl bg-card border border-white/[0.06] p-12 flex flex-col items-center text-center">
                    <div className="text-4xl mb-4">✅</div>
                    <h3 className="font-bold mb-1">No false reports flagged</h3>
                    <p className="text-hint text-sm">Emergencies flagged by volunteers (2+ votes) appear here for review.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {falseReports.map((r, i) => (
                      <motion.div key={r.id}
                        className="rounded-2xl bg-card border border-white/[0.06] p-5"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.08 }}>
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-bold font-mono text-hint">
                                {r.id.slice(0, 8).toUpperCase()}
                              </span>
                              <span className="text-xs font-bold uppercase px-2 py-0.5 rounded-full"
                                style={{
                                  color:       r.is_false_report ? "#FF3B30" : "#FFAA00",
                                  background:  r.is_false_report ? "rgba(255,59,48,0.15)" : "rgba(255,170,0,0.15)",
                                }}>
                                {r.is_false_report ? "Confirmed False" : "Flagged — Under Review"}
                              </span>
                            </div>
                            <div className="font-bold text-base capitalize">
                              {TYPE_EMOJI[r.emergency_type] ?? "🆘"} {r.emergency_type}
                            </div>
                            <div className="text-hint text-sm flex items-center gap-2 mt-1">
                              <MapPin size={12} />
                              {r.address ?? `${r.lat?.toFixed(4)}, ${r.lng?.toFixed(4)}`} ·{" "}
                              {new Date(r.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0 ml-4">
                            <div className="text-2xl font-extrabold text-danger">{r.false_report_votes ?? 0}</div>
                            <div className="text-hint text-xs">volunteer flags</div>
                          </div>
                        </div>

                        {r.description && (
                          <div className="mb-4 p-3 rounded-xl bg-elevated border border-white/[0.05] text-xs text-hint leading-relaxed line-clamp-3">
                            {r.description}
                          </div>
                        )}

                        {r.voice_transcript && (
                          <div className="mb-4 p-3 rounded-xl bg-elevated border border-white/[0.05]">
                            <div className="text-[10px] uppercase tracking-wider text-hint mb-1.5">Voice Transcript (excerpt)</div>
                            <pre className="text-xs text-hint whitespace-pre-wrap leading-relaxed line-clamp-4 font-sans">
                              {r.voice_transcript.slice(0, 400)}{r.voice_transcript.length > 400 ? "…" : ""}
                            </pre>
                          </div>
                        )}

                        <div className="flex gap-3">
                          <button className="flex-1 py-2.5 rounded-xl border border-white/[0.08] text-hint text-sm font-semibold flex items-center justify-center gap-2 hover:bg-white/[0.04] transition-colors">
                            <Eye size={14} /> View Details
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Mark emergency ${r.id.slice(0, 8)} as false and dismiss?`)) {
                                fetch("/api/admin", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emergency_id: r.id, action: "dismiss" }) });
                              }
                            }}
                            className="flex-1 py-2.5 rounded-xl border border-white/[0.08] text-hint text-sm font-semibold flex items-center justify-center gap-2 hover:bg-white/[0.04] transition-colors">
                            <Shield size={14} /> Dismiss
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Confirm as false report and blacklist reporter?`)) {
                                fetch("/api/admin", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emergency_id: r.id, reporter_id: r.reporter_id, action: "blacklist" }) })
                                  .then(() => load());
                              }
                            }}
                            className="flex-1 py-2.5 rounded-xl text-black text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                            style={{ background: "#FF3B30" }}>
                            <Ban size={14} /> Blacklist Reporter
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ════ ANALYTICS ════ */}
            {activeNav === "analytics" && (
              <motion.div key="analytics" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-5">
                <h2 className="font-bold text-base">Analytics — last 20 emergencies</h2>

                {emergencies.length === 0 ? (
                  <div className="rounded-2xl bg-card border border-white/[0.06] p-12 flex flex-col items-center text-center">
                    <div className="text-4xl mb-4">📊</div>
                    <h3 className="font-bold mb-1">No data yet</h3>
                    <p className="text-hint text-sm">Charts populate as emergencies are reported.</p>
                  </div>
                ) : (
                  <>
                    {/* KPI cards */}
                    <div className="grid grid-cols-4 gap-4">
                      {[
                        { label: "Emergencies (sample)", value: emergencies.length,         color: "#FF6B35" },
                        { label: "Resolution Rate",       value: `${resolutionRate}%`,       color: "#34C759" },
                        { label: "False Report Rate",     value: `${falseReportRate}%`,      color: "#FFAA00" },
                        { label: "Total Volunteers",      value: stats?.total_volunteers ?? 0, color: "#007AFF" },
                      ].map(({ label, value, color }) => (
                        <div key={label} className="rounded-2xl bg-card border border-white/[0.06] p-4">
                          <div className="text-2xl font-extrabold mb-1" style={{ color }}>{value}</div>
                          <div className="text-sm font-semibold mb-0.5">{label}</div>
                        </div>
                      ))}
                    </div>

                    {/* Emergency types chart */}
                    {typeChartData.length > 0 && (
                      <div className="rounded-2xl bg-card border border-white/[0.06] p-5">
                        <h3 className="font-bold text-sm mb-5">Emergency Types Distribution</h3>
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={typeChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" horizontal={false} />
                            <XAxis dataKey="type" tick={{ fill: "#8E8EA0", fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis allowDecimals={false} tick={{ fill: "#8E8EA0", fontSize: 10 }} axisLine={false} tickLine={false} />
                            <Tooltip content={<ChartTooltip />} />
                            <Bar dataKey="count" name="Count" radius={[6, 6, 0, 0]}>
                              {typeChartData.map((entry, i) => (
                                <Cell key={i} fill={entry.fill} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Severity breakdown */}
                    <div className="rounded-2xl bg-card border border-white/[0.06] p-5">
                      <h3 className="font-bold text-sm mb-4">Severity Breakdown</h3>
                      <div className="grid grid-cols-4 gap-3">
                        {(["critical", "high", "medium", "low"] as const).map(sev => {
                          const count = emergencies.filter(e => e.severity === sev).length;
                          const pct   = emergencies.length > 0 ? Math.round((count / emergencies.length) * 100) : 0;
                          const color = SEV_COLOR[sev];
                          return (
                            <div key={sev} className="p-3 rounded-xl bg-elevated border border-white/[0.06]">
                              <div className="text-xl font-extrabold mb-1" style={{ color }}>{count}</div>
                              <div className="text-xs font-semibold uppercase text-hint mb-2">{sev}</div>
                              <div className="h-1.5 rounded-full bg-dim overflow-hidden">
                                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {/* ════ SETTINGS ════ */}
            {activeNav === "settings" && (
              <motion.div key="settings"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-5 max-w-2xl"
                onAnimationStart={() => checkAiHealth()}>

                <h2 className="font-bold text-base">System Settings</h2>

                {/* ── System health ── */}
                <div className="rounded-2xl bg-card border border-white/[0.06] p-5">
                  <h3 className="font-bold text-sm mb-4">System Health</h3>
                  <div className="space-y-3">
                    {/* Supabase */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold">Supabase Database</div>
                        <div className="text-hint text-xs">
                          {notConfigured
                            ? "Add NEXT_PUBLIC_SUPABASE_URL + ANON_KEY to .env.local"
                            : "Connected — volunteers, emergencies, dispatches"}
                        </div>
                      </div>
                      <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                        notConfigured
                          ? "bg-danger/15 text-danger border border-danger/25"
                          : "bg-safe/15 text-safe border border-safe/25"
                      }`}>
                        {notConfigured ? <WifiOff size={12} /> : <Wifi size={12} />}
                        {notConfigured ? "Not configured" : "Connected"}
                      </div>
                    </div>

                    {/* AI / Anthropic */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold">AI Voice Chat (Anthropic)</div>
                        <div className="text-hint text-xs">
                          {aiConfigured === null
                            ? "Checking…"
                            : aiConfigured
                              ? "Claude Haiku — voice interview and emergency extraction"
                              : "Add ANTHROPIC_API_KEY to .env.local"}
                        </div>
                      </div>
                      <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                        aiConfigured === null
                          ? "bg-elevated text-hint border border-white/10"
                          : aiConfigured
                            ? "bg-safe/15 text-safe border border-safe/25"
                            : "bg-danger/15 text-danger border border-danger/25"
                      }`}>
                        {aiConfigured === null ? <Loader2 size={12} className="animate-spin" /> :
                          aiConfigured ? <Wifi size={12} /> : <WifiOff size={12} />}
                        {aiConfigured === null ? "Checking" : aiConfigured ? "Connected" : "Not configured"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── Config reference ── */}
                <div className="rounded-2xl bg-card border border-white/[0.06] overflow-hidden">
                  <div className="px-5 py-3 border-b border-white/[0.06]">
                    <h3 className="font-bold text-sm">Active Configuration</h3>
                    <p className="text-hint text-xs mt-0.5">Read-only — values defined in codebase</p>
                  </div>
                  {[
                    { label: "Search Radius Phases",        desc: "Expanding search: 500m → 2km → 5km → 10km → 25km",   value: "5 phases" },
                    { label: "Auto-Escalation",             desc: "Critical severity triggers immediate dispatch",         value: "Critical" },
                    { label: "False Report Threshold",      desc: "Volunteer flags needed to queue for admin review",      value: "2 flags"  },
                    { label: "Realtime Updates",            desc: "Emergency + dispatch changes via Supabase Realtime",   value: "Enabled"  },
                    { label: "GPS Reverse-geocoding",       desc: "Nominatim OpenStreetMap (no API key required)",        value: "OSM"      },
                    { label: "AI Model",                    desc: "Used for voice interview and emergency extraction",     value: "Haiku 4.5"},
                  ].map(s => (
                    <div key={s.label}
                      className="flex items-center justify-between px-5 py-4 border-b border-white/[0.04] last:border-0">
                      <div>
                        <div className="font-semibold text-sm mb-0.5">{s.label}</div>
                        <div className="text-hint text-xs">{s.desc}</div>
                      </div>
                      <span className="text-ember text-sm font-mono font-semibold flex-shrink-0 ml-4">{s.value}</span>
                    </div>
                  ))}
                </div>

                {/* ── Data export ── */}
                <div className="rounded-2xl bg-card border border-white/[0.06] p-5">
                  <h3 className="font-bold text-sm mb-1">Data Export</h3>
                  <p className="text-hint text-xs mb-4">
                    Downloads a JSON snapshot of all emergencies, volunteers, false reports, and current stats.
                  </p>
                  <button
                    onClick={handleExport}
                    disabled={exportLoading || notConfigured}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-colors disabled:opacity-50"
                    style={{ background: "rgba(255,107,53,0.15)", border: "1px solid rgba(255,107,53,0.3)", color: "#FF6B35" }}>
                    {exportLoading
                      ? <><Loader2 size={14} className="animate-spin" /> Exporting…</>
                      : <><Download size={14} /> Export Audit Log (.json)</>}
                  </button>
                  {notConfigured && (
                    <p className="text-hint text-xs mt-2">Configure Supabase first to export real data.</p>
                  )}
                </div>

                {/* ── Danger zone ── */}
                <div className="p-5 rounded-2xl bg-danger/8 border border-danger/20">
                  <h3 className="font-bold text-sm text-danger mb-2">Danger Zone</h3>
                  <p className="text-hint text-xs mb-4">These actions are irreversible.</p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        if (confirm("Clear ALL emergencies from the database? This cannot be undone.")) {
                          alert("Not implemented — run DELETE FROM emergencies directly in Supabase.");
                        }
                      }}
                      className="px-4 py-2 rounded-xl border border-danger/30 text-danger text-xs font-bold hover:bg-danger/10 transition-colors">
                      Clear All Emergencies
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
