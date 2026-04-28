"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Phone, Zap, CheckCircle, Loader2, Shield } from "lucide-react";

export default function VolunteerLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp" | "verified">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [demoOtp, setDemoOtp] = useState("");

  async function handleSendOtp() {
    if (phone.length < 10) { setError("Enter a valid 10-digit number"); return; }
    setError(""); setLoading(true);
    try {
      const res  = await fetch("/api/auth/send-otp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed to send OTP"); setLoading(false); return; }
      setDemoOtp(data.demo_otp ?? "");
      setStep("otp");
    } catch { setError("Network error — is Supabase configured?"); }
    setLoading(false);
  }

  async function handleOtpChange(idx: number, val: string) {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp]; next[idx] = val; setOtp(next);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
    if (!val && idx > 0) otpRefs.current[idx - 1]?.focus();
    if (next.join("").length === 6) {
      setLoading(true);
      try {
        const res  = await fetch("/api/auth/verify-otp", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, code: next.join(""), role: "volunteer" }),
        });
        const data = await res.json();
        if (!res.ok) { setError(data.error ?? "Invalid OTP"); setLoading(false); return; }
        localStorage.setItem("volunteer_id",   data.user.id);
        localStorage.setItem("volunteer_name", data.user.name);
        setStep("verified");
        setTimeout(() => router.push("/volunteer/dashboard"), 900);
      } catch { setError("Network error"); setLoading(false); }
    }
  }

  useEffect(() => {
    if (step === "otp") setTimeout(() => otpRefs.current[0]?.focus(), 300);
  }, [step]);

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full opacity-12"
          style={{ background: "radial-gradient(ellipse, #34C759 0%, transparent 70%)" }} />
      </div>

      <Link href="/" className="absolute top-6 left-6 flex items-center gap-2 text-hint text-sm hover:text-white transition-colors z-10">
        <ArrowLeft size={16} /> Back
      </Link>
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10">
        <div className="w-7 h-7 rounded-lg bg-ember/20 border border-ember/30 flex items-center justify-center">
          <Zap size={14} className="text-ember" /></div>
        <span className="font-bold text-sm">RapidResponse</span>
      </div>

      <motion.div className="w-full max-w-sm z-10"
        initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
        <AnimatePresence mode="wait">

          {step === "phone" && (
            <motion.div key="phone" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <div className="flex justify-center mb-8">
                <div className="w-20 h-20 rounded-full bg-safe/15 border border-safe/30 flex items-center justify-center">
                  <Shield size={30} className="text-safe" />
                </div>
              </div>
              <div className="text-center mb-8">
                <h1 className="text-2xl font-extrabold mb-2">Volunteer Sign In</h1>
                <p className="text-hint text-sm">Enter your registered phone number to access your dashboard.</p>
              </div>
              <div className="rounded-2xl bg-card border border-white/[0.07] p-6 space-y-5">
                <div>
                  <label className="text-xs font-semibold text-hint uppercase tracking-wider mb-2 block">Phone Number</label>
                  <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-elevated px-4 py-3.5 focus-within:border-safe/50 transition-colors">
                    <span className="text-hint text-sm font-medium flex items-center gap-1.5"><span>🇮🇳</span> +91</span>
                    <div className="w-px h-5 bg-white/10" />
                    <input type="tel" inputMode="numeric" placeholder="98765 43210" value={phone}
                      onChange={e => { setPhone(e.target.value.replace(/\D/g,"").slice(0,10)); setError(""); }}
                      onKeyDown={e => e.key==="Enter" && handleSendOtp()}
                      className="flex-1 bg-transparent text-white text-base outline-none placeholder:text-dim font-medium tracking-wider" />
                  </div>
                  {error && <p className="text-danger text-xs mt-2">{error}</p>}
                </div>
                <motion.button onClick={handleSendOtp} disabled={loading||phone.length<10}
                  className="w-full py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-40 text-black"
                  style={{ background: "#34C759" }}
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.97 }}>
                  {loading ? <Loader2 size={18} className="animate-spin text-black" /> : <><Phone size={16} /> Send OTP</>}
                </motion.button>
                <p className="text-center text-hint text-xs">
                  New volunteer? <Link href="/volunteer/register" className="text-safe hover:underline">Register here</Link>
                </p>
              </div>
            </motion.div>
          )}

          {step === "otp" && (
            <motion.div key="otp" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              <div className="flex justify-center mb-8">
                <div className="w-20 h-20 rounded-full bg-gold/10 border border-gold/25 flex items-center justify-center">
                  <span className="text-3xl">💬</span></div>
              </div>
              <div className="text-center mb-8">
                <h1 className="text-2xl font-extrabold mb-2">Enter OTP</h1>
                <p className="text-hint text-sm">Sent to <span className="text-white font-semibold">+91 {phone}</span></p>
              </div>
              <div className="rounded-2xl bg-card border border-white/[0.07] p-6">
                <div className="flex gap-3 justify-center mb-5">
                  {otp.map((d, i) => (
                    <input key={i} ref={el => { otpRefs.current[i] = el; }}
                      type="text" inputMode="numeric" maxLength={1} value={d}
                      onChange={e => handleOtpChange(i, e.target.value)}
                      onKeyDown={e => { if(e.key==="Backspace"&&!otp[i]&&i>0) otpRefs.current[i-1]?.focus(); }}
                      className="w-12 h-14 rounded-xl text-center text-xl font-bold outline-none transition-all"
                      style={{ background:d?"rgba(52,199,89,0.12)":"rgba(36,36,58,1)", border:`1.5px solid ${d?"rgba(52,199,89,0.4)":"rgba(255,255,255,0.08)"}`, color:"#fff" }} />
                  ))}
                </div>
                {loading && <div className="flex justify-center"><Loader2 size={20} className="animate-spin text-safe" /></div>}
                <button onClick={() => setStep("phone")} className="w-full mt-4 py-2 text-hint text-xs hover:text-white transition-colors">
                  ← Change number
                </button>
                {demoOtp ? (
                  <div className="mt-3 p-3 rounded-xl bg-gold/10 border border-gold/20 text-center">
                    <p className="text-gold text-xs font-semibold">Demo OTP: <span className="font-mono text-white">{demoOtp}</span></p>
                  </div>
                ) : (
                  <div className="mt-3 p-3 rounded-xl bg-elevated border border-white/[0.05] text-center">
                    <p className="text-hint text-xs">Check server console for OTP (demo mode)</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === "verified" && (
            <motion.div key="verified" className="text-center"
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
              <motion.div className="flex justify-center mb-6" initial={{ scale: 0 }} animate={{ scale: 1 }}
                transition={{ type:"spring", stiffness:300, damping:20 }}>
                <div className="w-24 h-24 rounded-full bg-safe/15 border border-safe/30 flex items-center justify-center glow-safe">
                  <CheckCircle size={44} className="text-safe" /></div>
              </motion.div>
              <h2 className="text-2xl font-extrabold mb-2">Welcome back!</h2>
              <p className="text-hint text-sm">Loading your dashboard...</p>
              <div className="mt-6 flex items-center justify-center">
                <Loader2 size={20} className="text-safe animate-spin" /></div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}
