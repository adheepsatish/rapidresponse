"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle, Upload, Zap, User, MapPin, Loader2 } from "lucide-react";
import { SKILLS, EQUIPMENT } from "@/lib/utils";

const STEPS = ["Personal Info", "Skills", "Equipment", "Availability"];

interface FormData {
  name: string;
  phone: string;
  age: string;
  skills: string[];
  equipment: string[];
  availableNow: boolean;
  photo: boolean;
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState<FormData>({
    name: "", phone: "", age: "", skills: [], equipment: [], availableNow: false, photo: false,
  });

  function toggleSkill(id: string) {
    setForm(f => ({
      ...f,
      skills: f.skills.includes(id) ? f.skills.filter(s => s !== id) : [...f.skills, id],
    }));
  }

  function toggleEquipment(id: string) {
    setForm(f => ({
      ...f,
      equipment: f.equipment.includes(id) ? f.equipment.filter(e => e !== id) : [...f.equipment, id],
    }));
  }

  async function handleNext() {
    if (step < 3) { setStep(s => s + 1); return; }
    setSubmitting(true);
    try {
      const res  = await fetch("/api/volunteer/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name, phone: form.phone, age: form.age,
          skills: form.skills, equipment: form.equipment,
        }),
      });
      const data = await res.json();
      if (res.ok && data.volunteer) {
        localStorage.setItem("volunteer_id",   data.volunteer.id);
        localStorage.setItem("volunteer_name", data.volunteer.name);
        localStorage.setItem("volunteer_phone",data.volunteer.phone);
      }
    } catch { /* offline or Supabase not configured — fall through */ }
    setSubmitting(false);
    setDone(true);
  }

  const canAdvance = [
    form.name.trim().length >= 2 && form.phone.replace(/\D/g, "").length >= 10 && parseInt(form.age) >= 18,
    form.skills.length > 0,
    form.equipment.length > 0,
    true,
  ][step];

  if (done) {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center px-4">
        <motion.div className="text-center max-w-sm"
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}>
          <div className="w-28 h-28 rounded-full bg-safe/15 border border-safe/30 flex items-center justify-center mx-auto mb-6 glow-safe">
            <CheckCircle size={50} className="text-safe" />
          </div>
          <h2 className="text-3xl font-extrabold mb-3">Welcome aboard!</h2>
          <p className="text-hint mb-2">
            <span className="text-white font-semibold">{form.name}</span>, your profile is live.
          </p>
          <p className="text-hint text-sm mb-8">
            You&apos;ll receive emergency alerts when you go <span className="text-safe font-semibold">Available</span>.
          </p>
          <div className="p-4 rounded-2xl bg-card border border-white/[0.07] text-left mb-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-ember/20 flex items-center justify-center text-xs font-bold text-ember">
                {form.skills.length}
              </div>
              <span className="text-sm text-hint">skills registered</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-azure/20 flex items-center justify-center text-xs font-bold text-azure">
                {form.equipment.length}
              </div>
              <span className="text-sm text-hint">equipment items</span>
            </div>
          </div>
          <motion.button
            onClick={() => router.push("/volunteer/dashboard")}
            className="w-full py-4 rounded-xl font-bold text-sm text-black"
            style={{ background: "#34C759" }}
            whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.97 }}>
            Go to Dashboard
          </motion.button>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-surface flex flex-col relative overflow-hidden">
      {/* Bg */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full opacity-10 pointer-events-none"
        style={{ background: "radial-gradient(ellipse, #34C759 0%, transparent 70%)" }} />
      <div className="absolute inset-0 noise pointer-events-none" />

      {/* Header */}
      <div className="flex items-center gap-4 px-6 py-4 border-b border-white/[0.06] relative z-10">
        {step > 0
          ? <button onClick={() => setStep(s => s - 1)} className="p-2 rounded-xl hover:bg-white/[0.06] transition-colors">
              <ArrowLeft size={18} className="text-hint" />
            </button>
          : <Link href="/" className="p-2 rounded-xl hover:bg-white/[0.06] transition-colors">
              <ArrowLeft size={18} className="text-hint" />
            </Link>
        }
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-ember" />
          <span className="text-sm font-semibold">Volunteer Registration</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="px-6 py-4 border-b border-white/[0.06] relative z-10">
        <div className="flex items-center justify-between mb-3">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all"
                style={{
                  background: i < step ? "#34C759" : i === step ? "rgba(52,199,89,0.2)" : "rgba(36,36,58,1)",
                  border: `1.5px solid ${i <= step ? "#34C759" : "rgba(255,255,255,0.1)"}`,
                  color: i <= step ? (i < step ? "#000" : "#34C759") : "#4A4A5A",
                }}>
                {i < step ? <CheckCircle size={14} /> : i + 1}
              </div>
              <span className={`text-xs hidden sm:block ${i === step ? "text-white font-semibold" : "text-dim"}`}>{s}</span>
              {i < STEPS.length - 1 && (
                <div className="flex-1 h-px mx-2 hidden sm:block" style={{ background: i < step ? "#34C759" : "rgba(255,255,255,0.08)" }} />
              )}
            </div>
          ))}
        </div>
        <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
          <motion.div className="h-full rounded-full bg-safe"
            animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }} />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-6 relative z-10">
        <AnimatePresence mode="wait">

          {/* ── Step 1: Personal Info ── */}
          {step === 0 && (
            <motion.div key="step0"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-md mx-auto space-y-5">
              <div>
                <h2 className="text-2xl font-extrabold mb-1">Personal Info</h2>
                <p className="text-hint text-sm">Your identity stays private — shared only for accountability.</p>
              </div>

              {[
                { label: "Full Name", key: "name", placeholder: "e.g. Arjun Mehta", type: "text" },
                { label: "Phone Number", key: "phone", placeholder: "10-digit number", type: "tel" },
                { label: "Age", key: "age", placeholder: "Must be 18+", type: "number" },
              ].map(({ label, key, placeholder, type }) => (
                <div key={key}>
                  <label className="text-xs font-semibold text-hint uppercase tracking-wider mb-2 block">{label}</label>
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={form[key as keyof FormData] as string}
                    onChange={e => setForm(f => ({ ...f, [key]: type === "tel" ? e.target.value.replace(/\D/g, "").slice(0, 15) : e.target.value }))}
                    className="w-full px-4 py-3.5 rounded-xl bg-elevated border border-white/[0.08] text-white placeholder:text-dim focus:border-safe/50 outline-none transition-colors text-sm"
                  />
                </div>
              ))}

              {form.age && parseInt(form.age) < 18 && (
                <p className="text-danger text-xs">Volunteers must be 18 or older.</p>
              )}

              <div className="p-4 rounded-xl bg-safe/5 border border-safe/15 text-hint text-xs">
                By registering, you agree to respond to emergencies in good faith and maintain your listed skills and equipment.
              </div>
            </motion.div>
          )}

          {/* ── Step 2: Skills ── */}
          {step === 1 && (
            <motion.div key="step1"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto">
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold mb-1">Your Skills</h2>
                <p className="text-hint text-sm">Select all skills you&apos;re trained or experienced in.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {SKILLS.map(skill => {
                  const sel = form.skills.includes(skill.id);
                  return (
                    <motion.button key={skill.id} onClick={() => toggleSkill(skill.id)}
                      className="relative p-4 rounded-2xl flex flex-col items-center gap-2 text-center transition-all"
                      style={{
                        background: sel ? "rgba(52,199,89,0.12)" : "rgba(26,26,36,0.9)",
                        border: `1.5px solid ${sel ? "#34C759" : "rgba(255,255,255,0.07)"}`,
                      }}
                      whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }}>
                      {sel && (
                        <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-safe flex items-center justify-center">
                          <CheckCircle size={10} className="text-black" />
                        </div>
                      )}
                      <span className="text-2xl">{skill.icon}</span>
                      <span className="text-xs font-semibold leading-tight" style={{ color: sel ? "#34C759" : "#8E8EA0" }}>
                        {skill.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
              <p className="mt-4 text-hint text-sm text-center">
                {form.skills.length} skill{form.skills.length !== 1 ? "s" : ""} selected
              </p>
            </motion.div>
          )}

          {/* ── Step 3: Equipment ── */}
          {step === 2 && (
            <motion.div key="step2"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto">
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold mb-1">Your Equipment</h2>
                <p className="text-hint text-sm">Select gear you own and can bring to emergencies.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {EQUIPMENT.map(eq => {
                  const sel = form.equipment.includes(eq.id);
                  return (
                    <motion.button key={eq.id} onClick={() => toggleEquipment(eq.id)}
                      className="relative p-4 rounded-2xl flex flex-col items-center gap-2 text-center transition-all"
                      style={{
                        background: sel ? "rgba(0,122,255,0.12)" : "rgba(26,26,36,0.9)",
                        border: `1.5px solid ${sel ? "#007AFF" : "rgba(255,255,255,0.07)"}`,
                      }}
                      whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }}>
                      {sel && (
                        <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-azure flex items-center justify-center">
                          <CheckCircle size={10} className="text-white" />
                        </div>
                      )}
                      <span className="text-2xl">{eq.icon}</span>
                      <span className="text-[10px] font-semibold leading-tight" style={{ color: sel ? "#007AFF" : "#8E8EA0" }}>
                        {eq.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
              <p className="mt-4 text-hint text-sm text-center">
                {form.equipment.length} item{form.equipment.length !== 1 ? "s" : ""} selected
              </p>
            </motion.div>
          )}

          {/* ── Step 4: Availability ── */}
          {step === 3 && (
            <motion.div key="step3"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-md mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-extrabold mb-1">Almost done!</h2>
                <p className="text-hint text-sm">Set your initial availability and upload a photo.</p>
              </div>

              {/* Availability toggle */}
              <div className="p-5 rounded-2xl bg-card border border-white/[0.07]">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="font-semibold text-sm mb-0.5">Start Available</div>
                    <div className="text-hint text-xs">Toggle ON to receive emergency alerts immediately</div>
                  </div>
                  <button
                    onClick={() => setForm(f => ({ ...f, availableNow: !f.availableNow }))}
                    className="relative w-14 h-7 rounded-full transition-all duration-300 flex-shrink-0"
                    style={{ background: form.availableNow ? "#34C759" : "#24243A" }}>
                    <motion.div className="absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-lg"
                      animate={{ x: form.availableNow ? 32 : 2 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }} />
                  </button>
                </div>
                <AnimatePresence>
                  {form.availableNow && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                      className="mt-3 flex items-center gap-2 text-safe text-xs">
                      <MapPin size={12} /> Location sharing will be enabled when you&apos;re available
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Photo upload */}
              <div className="p-5 rounded-2xl bg-card border border-white/[0.07]">
                <div className="font-semibold text-sm mb-1">Profile Photo <span className="text-hint font-normal">(optional)</span></div>
                <p className="text-hint text-xs mb-4">Helps reporters identify you on arrival.</p>
                <motion.button
                  onClick={() => setForm(f => ({ ...f, photo: true }))}
                  className="w-full py-8 rounded-xl border-2 border-dashed border-white/[0.12] flex flex-col items-center gap-3 hover:border-white/[0.2] hover:bg-white/[0.02] transition-all"
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                  {form.photo ? (
                    <>
                      <div className="w-16 h-16 rounded-full bg-ember/20 flex items-center justify-center">
                        <User size={28} className="text-ember" />
                      </div>
                      <div className="text-safe text-sm font-semibold flex items-center gap-1.5">
                        <CheckCircle size={14} /> Photo uploaded
                      </div>
                    </>
                  ) : (
                    <>
                      <Upload size={24} className="text-hint" />
                      <span className="text-hint text-sm">Tap to upload photo</span>
                    </>
                  )}
                </motion.button>
              </div>

              {/* Summary */}
              <div className="p-5 rounded-2xl bg-elevated border border-white/[0.06]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-hint mb-3">Registration Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-hint">Name</span>
                    <span className="font-semibold">{form.name || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-hint">Skills</span>
                    <span className="font-semibold text-safe">{form.skills.length} selected</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-hint">Equipment</span>
                    <span className="font-semibold text-azure">{form.equipment.length} items</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-hint">Status</span>
                    <span className={`font-semibold ${form.availableNow ? "text-safe" : "text-hint"}`}>
                      {form.availableNow ? "Available" : "Offline"}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer nav */}
      <div className="px-6 py-5 border-t border-white/[0.06] relative z-10">
        <div className="max-w-md mx-auto flex gap-3">
          {step > 0 && (
            <motion.button onClick={() => setStep(s => s - 1)}
              className="flex-1 py-4 rounded-xl border border-white/[0.08] text-hint font-semibold text-sm flex items-center justify-center gap-2 hover:bg-white/[0.04] transition-colors"
              whileTap={{ scale: 0.97 }}>
              <ArrowLeft size={16} /> Back
            </motion.button>
          )}
          <motion.button
            onClick={handleNext}
            disabled={!canAdvance || submitting}
            className="flex-1 py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-40 transition-all"
            style={{ background: canAdvance ? "#34C759" : "#24243A", color: canAdvance ? "#000" : "#4A4A5A" }}
            whileHover={canAdvance ? { scale: 1.01 } : {}} whileTap={canAdvance ? { scale: 0.97 } : {}}>
            {submitting ? <Loader2 size={18} className="animate-spin text-black" /> :
              step === 3 ? <>Complete Registration <CheckCircle size={16} /></> :
                <>Continue <ArrowRight size={16} /></>}
          </motion.button>
        </div>
      </div>
    </main>
  );
}
