"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Shield, Zap, Users, MapPin, Clock,
  Activity, AlertTriangle, Star, Phone, ArrowRight, ChevronRight
} from "lucide-react";

const stats = [
  { label: "Emergencies Handled", value: "12,847", icon: Activity },
  { label: "Active Volunteers",   value: "3,412",  icon: Users },
  { label: "Avg Response Time",   value: "4.2 min",icon: Clock },
  { label: "Cities Covered",      value: "8",      icon: MapPin },
];

const recentAlerts = [
  { type: "Flooding",    location: "Velachery, Chennai", severity: "critical", time: "2m ago",  color: "#007AFF", emoji: "🌊" },
  { type: "Medical",     location: "Anna Nagar, Chennai",severity: "high",     time: "8m ago",  color: "#FF6B35", emoji: "🏥" },
  { type: "Downed Tree", location: "Adyar, Chennai",     severity: "medium",   time: "15m ago", color: "#34C759", emoji: "🌳" },
];

export default function LandingPage() {
  const [hoveredRole, setHoveredRole] = useState<"reporter" | "volunteer" | null>(null);

  return (
    <main className="min-h-screen bg-surface relative overflow-hidden">
      {/* Radial gradients */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full opacity-20"
          style={{ background: "radial-gradient(ellipse, #FF6B35 0%, transparent 70%)" }} />
        <div className="absolute bottom-0 left-0 w-[600px] h-[400px] rounded-full opacity-10"
          style={{ background: "radial-gradient(ellipse, #007AFF 0%, transparent 70%)" }} />
        <div className="absolute bottom-0 right-0 w-[500px] h-[350px] rounded-full opacity-10"
          style={{ background: "radial-gradient(ellipse, #FF3B30 0%, transparent 70%)" }} />
      </div>
      <div className="absolute inset-0 noise pointer-events-none" />

      {/* Navbar */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-white/[0.05]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-ember/20 border border-ember/30 flex items-center justify-center">
            <Zap size={18} className="text-ember" />
          </div>
          <span className="font-bold text-lg tracking-tight">RapidResponse</span>
        </div>
        <div className="flex items-center gap-6">
          <Link href="/admin" className="text-hint text-sm hover:text-white transition-colors">Admin Portal</Link>
          <Link href="/volunteer/register"
            className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.08] text-sm font-medium hover:bg-white/10 transition-all">
            Join as Volunteer
          </Link>
        </div>
      </nav>

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-16 pb-12">

        {/* Hero */}
        <motion.div className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}>
          <motion.div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-danger/10 border border-danger/20 text-danger text-xs font-semibold mb-6"
            animate={{ opacity: [1, 0.6, 1] }} transition={{ duration: 2, repeat: Infinity }}>
            <span className="w-1.5 h-1.5 rounded-full bg-danger inline-block" />
            LIVE — 3 active emergencies in Chennai
          </motion.div>
          <h1 className="text-[clamp(2.2rem,6vw,4.2rem)] font-extrabold leading-[1.05] tracking-tight mb-5">
            The right help,{" "}
            <span className="animated-gradient" style={{
              backgroundImage: "linear-gradient(135deg,#FF6B35 0%,#FFAA00 50%,#FF3B30 100%)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text",
            }}>
              in the right place.
            </span>
          </h1>
          <p className="text-hint text-lg max-w-xl mx-auto leading-relaxed">
            AI-powered emergency dispatch connecting civilians with skill-matched volunteers
            before it&apos;s too late. Every second counts.
          </p>
        </motion.div>

        {/* Role Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto mb-16">

          {/* Reporter */}
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            onHoverStart={() => setHoveredRole("reporter")} onHoverEnd={() => setHoveredRole(null)}>
            <Link href="/reporter/login">
              <motion.div
                className="relative rounded-2xl p-8 cursor-pointer overflow-hidden border transition-colors"
                style={{
                  background: hoveredRole === "reporter" ? "rgba(255,59,48,0.10)" : "rgba(26,26,36,0.9)",
                  borderColor: hoveredRole === "reporter" ? "rgba(255,59,48,0.35)" : "rgba(255,255,255,0.07)",
                }}
                whileHover={{ scale: 1.02, y: -4 }} whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.2 }}>
                <div className="absolute top-8 right-8">
                  <div className="relative w-14 h-14">
                    <div className="pulse-ring absolute inset-0 rounded-full bg-danger/20" />
                    <div className="pulse-ring-2 absolute inset-0 rounded-full bg-danger/15" />
                    <div className="relative w-14 h-14 rounded-full bg-danger/20 border border-danger/40 flex items-center justify-center">
                      <AlertTriangle size={22} className="text-danger" />
                    </div>
                  </div>
                </div>
                <div className="mb-6 mt-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-danger/80 mb-3 block">Emergency Reporter</span>
                  <h2 className="text-3xl font-extrabold mb-2">I Need Help</h2>
                  <p className="text-hint text-sm leading-relaxed">
                    Report an emergency in under 60 seconds via AI voice chat.
                    Get matched with trained volunteers instantly.
                  </p>
                </div>
                <div className="space-y-2 mb-6">
                  {["Phone login — no password", "AI voice interview", "Live volunteer tracking"].map((f) => (
                    <div key={f} className="flex items-center gap-2 text-sm text-hint">
                      <div className="w-4 h-4 rounded-full bg-danger/20 flex items-center justify-center flex-shrink-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-danger" />
                      </div>
                      {f}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm"
                  style={{ background: "#FF3B30" }}>
                  <Phone size={16} /> Report Emergency Now <ArrowRight size={14} />
                </div>
              </motion.div>
            </Link>
          </motion.div>

          {/* Volunteer */}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            onHoverStart={() => setHoveredRole("volunteer")} onHoverEnd={() => setHoveredRole(null)}>
            <motion.div
              className="relative rounded-2xl p-8 cursor-pointer overflow-hidden border transition-colors"
              style={{
                background: hoveredRole === "volunteer" ? "rgba(52,199,89,0.08)" : "rgba(26,26,36,0.9)",
                borderColor: hoveredRole === "volunteer" ? "rgba(52,199,89,0.35)" : "rgba(255,255,255,0.07)",
              }}
              whileHover={{ scale: 1.02, y: -4 }} whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.2 }}>
              <div className="absolute top-8 right-8">
                <div className="w-14 h-14 rounded-full bg-safe/15 border border-safe/30 flex items-center justify-center">
                  <Shield size={22} className="text-safe" />
                </div>
              </div>
              <div className="mb-6 mt-2">
                <span className="text-xs font-bold uppercase tracking-widest text-safe/80 mb-3 block">Emergency Volunteer</span>
                <h2 className="text-3xl font-extrabold mb-2">I Want to Help</h2>
                <p className="text-hint text-sm leading-relaxed">
                  Register your skills and equipment. Get matched to emergencies
                  near you when you go available.
                </p>
              </div>
              <div className="space-y-2 mb-6">
                {["Skill & equipment matching", "Location-based dispatch", "Gamified reliability score"].map((f) => (
                  <div key={f} className="flex items-center gap-2 text-sm text-hint">
                    <div className="w-4 h-4 rounded-full bg-safe/20 flex items-center justify-center flex-shrink-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-safe" />
                    </div>
                    {f}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Link href="/volunteer/register"
                  className="flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm text-black"
                  style={{ background: "#34C759" }}>
                  Register
                </Link>
                <Link href="/volunteer/dashboard"
                  className="flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm border border-safe/30 text-safe hover:bg-safe/10 transition-all">
                  Sign In
                </Link>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Stats */}
        <motion.div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}>
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-2xl p-5 border border-white/[0.06] bg-card text-center">
              <Icon size={20} className="text-ember mx-auto mb-2" />
              <div className="text-2xl font-extrabold mb-1">{value}</div>
              <div className="text-hint text-xs">{label}</div>
            </div>
          ))}
        </motion.div>

        {/* Live Feed + Map */}
        <motion.div className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}>
          {/* Feed */}
          <div className="rounded-2xl bg-card border border-white/[0.06] p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-base">Live Emergency Feed</h3>
              <motion.span className="text-xs px-2 py-1 rounded-full bg-danger/10 text-danger font-semibold"
                animate={{ opacity: [1, 0.5, 1] }} transition={{ duration: 1.5, repeat: Infinity }}>
                ● LIVE
              </motion.span>
            </div>
            <div className="space-y-3">
              {recentAlerts.map((alert, i) => (
                <motion.div key={i} className="flex items-start gap-4 p-4 rounded-xl bg-elevated border border-white/[0.04]"
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.1 }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-lg"
                    style={{ background: `${alert.color}20`, border: `1px solid ${alert.color}30` }}>
                    {alert.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold text-sm">{alert.type}</span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                        style={{ color: alert.color, background: `${alert.color}20` }}>
                        {alert.severity}
                      </span>
                    </div>
                    <div className="text-hint text-xs">{alert.location}</div>
                  </div>
                  <span className="text-dim text-xs flex-shrink-0">{alert.time}</span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Map preview */}
          <div className="rounded-2xl bg-card border border-white/[0.06] p-6 relative overflow-hidden">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-base">Volunteer Coverage</h3>
              <span className="text-hint text-xs">Chennai, Tamil Nadu</span>
            </div>
            <div className="relative rounded-xl overflow-hidden" style={{ height: 220, background: "#111118" }}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={`h${i}`} className="absolute w-full border-t border-white/[0.04]" style={{ top: `${(i + 1) * 12.5}%` }} />
              ))}
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={`v${i}`} className="absolute h-full border-l border-white/[0.04]" style={{ left: `${(i + 1) * 12.5}%` }} />
              ))}
              {[{ x:48,y:46,c:"#FF3B30",p:true},{x:22,y:30,c:"#FF6B35",p:false},{x:70,y:62,c:"#FF6B35",p:false},{x:35,y:75,c:"#FFAA00",p:false}].map((e,i)=>(
                <div key={i} className="absolute" style={{left:`${e.x}%`,top:`${e.y}%`,transform:"translate(-50%,-50%)"}}>
                  {e.p && <div className="absolute inset-0 rounded-full bg-danger/30 pulse-ring" style={{transform:"scale(2)"}} />}
                  <div className="w-3 h-3 rounded-full border-2 border-white/30" style={{background:e.c}} />
                </div>
              ))}
              {[{x:55,y:35,c:"#34C759"},{x:30,y:60,c:"#34C759"},{x:65,y:50,c:"#007AFF"},{x:20,y:45,c:"#007AFF"},{x:72,y:25,c:"#8E8EA0"},{x:42,y:70,c:"#34C759"}].map((v,i)=>(
                <div key={i} className="absolute w-2 h-2 rounded-full" style={{left:`${v.x}%`,top:`${v.y}%`,transform:"translate(-50%,-50%)",background:v.c}} />
              ))}
              <div className="absolute bottom-3 left-3 flex gap-3">
                {[{c:"#FF3B30",l:"Emergency"},{c:"#34C759",l:"Available"},{c:"#007AFF",l:"Dispatched"}].map(l=>(
                  <div key={l.l} className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full" style={{background:l.c}} />
                    <span className="text-hint text-[10px]">{l.l}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-safe" />
                <span className="text-hint text-sm">247 volunteers available now</span>
              </div>
              <Link href="/volunteer/dashboard" className="flex items-center gap-1 text-ember text-sm font-medium hover:gap-2 transition-all">
                View map <ChevronRight size={14} />
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Feature cards */}
        <motion.div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
          {[
            { icon:"🎙️", title:"AI Voice Dispatch",   color:"#FF6B35", desc:"Speak naturally — our AI extracts location, severity, and needs automatically." },
            { icon:"🧠", title:"Smart Matching",       color:"#007AFF", desc:"Skill + equipment + proximity scoring finds the perfect volunteer team in seconds." },
            { icon:"⚡", title:"Real-Time Response",   color:"#FFAA00", desc:"Live volunteer tracking, ETA updates, and crowdsourced road hazard avoidance." },
          ].map(f=>(
            <div key={f.title} className="rounded-2xl p-6 bg-card border border-white/[0.06]">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl mb-4"
                style={{background:`${f.color}15`,border:`1px solid ${f.color}25`}}>{f.icon}</div>
              <h3 className="font-bold text-base mb-2">{f.title}</h3>
              <p className="text-hint text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </motion.div>

        {/* Trust bar */}
        <motion.div className="mt-10 flex flex-wrap items-center justify-center gap-8"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          {[{icon:"🏆",label:"Trusted by NGOs"},{icon:"🔒",label:"Encrypted & Private"},{icon:"🌐",label:"8 Cities Active"},{icon:"⭐",label:"4.9★ Volunteer Rating"}].map(t=>(
            <div key={t.label} className="flex items-center gap-2 text-hint text-sm">
              <span>{t.icon}</span><span>{t.label}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.05] py-6 text-center">
        <div className="flex items-center justify-center gap-6 text-hint text-xs flex-wrap">
          <span>© 2025 RapidResponse</span>
          <span className="text-dim">·</span>
          <span>Privacy Policy</span>
          <span className="text-dim">·</span>
          <Link href="/admin" className="text-ember hover:underline">Admin Access</Link>
          <span className="text-dim">·</span>
          <div className="flex items-center gap-0.5">
            {Array.from({length:5}).map((_,i)=>(
              <Star key={i} size={10} className="text-gold fill-gold" />
            ))}
          </div>
        </div>
      </footer>
    </main>
  );
}
