"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic, MicOff, Camera, X, ChevronRight, MapPin, Zap,
  AlertTriangle, Loader2, Send, Volume2, VolumeX,
} from "lucide-react";
import type { EmergencyType, Severity } from "@/lib/types";

// ── Types ─────────────────────────────────────────────────────────────────────
interface ChatMsg {
  id: string;
  role: "ai" | "user";
  text: string;
  image?: string; // data-URL preview for uploaded photos
  isError?: boolean;
}
// Full conversation history sent to the AI on every turn
interface ConvMsg { role: "user" | "assistant"; content: string }
interface ExtractedData {
  emergency_type?: EmergencyType | null;
  severity?: Severity | null;
  description?: string | null;
  location_description?: string | null;
  people_at_risk?: number | null;
  required_skills?: string[];
  required_equipment?: string[];
}

const LANGS = [
  { code: "en-IN", label: "EN" },
  { code: "ta-IN", label: "TA" },
  { code: "hi-IN", label: "HI" },
  { code: "mr-IN", label: "MR" },
];
const SEV_COLOR: Record<string, string> = {
  low: "#34C759", medium: "#FFAA00", high: "#FF6B35", critical: "#FF3B30",
};
const SEV_PCT: Record<string, number> = { low: 20, medium: 45, high: 72, critical: 100 };

const GREETING = "Tell me what's happening. I'm here to help — describe what you see.";

// ── Component ─────────────────────────────────────────────────────────────────
export default function ReportPage() {
  const router = useRouter();

  // ── Chat ─────────────────────────────────────────────────────────────────────
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: "init", role: "ai", text: GREETING },
  ]);
  // Full conversation for the AI — includes every turn
  const conversationRef = useRef<ConvMsg[]>([
    { role: "assistant", content: GREETING },
  ]);

  // ── Voice ─────────────────────────────────────────────────────────────────────
  const [isListening, setIsListening]   = useState(false);
  const [isSpeaking, setIsSpeaking]     = useState(false);
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [interimText, setInterimText]   = useState("");
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [muted, setMuted]               = useState(false);
  const [lang, setLang]                 = useState("en-IN");

  // ── Emergency data ────────────────────────────────────────────────────────────
  const [extractedData, setExtractedData]   = useState<ExtractedData | null>(null);
  const [isReportReady, setIsReportReady]   = useState(false);
  const [photoPreview, setPhotoPreview]     = useState<string | null>(null);
  // Manual fallback when AI is unavailable
  const [manualType, setManualType]         = useState<EmergencyType | "">("");
  const [manualSeverity, setManualSeverity] = useState<Severity | "">("");

  // ── Location ──────────────────────────────────────────────────────────────────
  const [location, setLocation]           = useState<{lat:number;lng:number;address:string}|null>(null);
  const [geoError, setGeoError]           = useState("");
  const [manualAddress, setManualAddress] = useState("");

  // ── UI ────────────────────────────────────────────────────────────────────────
  const [textInput, setTextInput]   = useState("");
  const [error, setError]           = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localMode, setLocalMode]   = useState(false);

  // ── Refs (closures always read current value synchronously) ───────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef    = useRef<any>(null);
  const shouldListenRef   = useRef(false);   // controls auto-restart after recognition ends
  const isAIThinkingRef   = useRef(false);
  const isReportReadyRef  = useRef(false);
  const mutedRef          = useRef(false);
  const langRef           = useRef("en-IN");
  const voiceSupportedRef = useRef(false);   // ref copy so processUserInput closure never goes stale
  const ttsUnlockedRef    = useRef(false);
  const pendingSpeechRef  = useRef<string | null>(GREETING);
  const textInputRef      = useRef<HTMLInputElement | null>(null);
  const bottomRef         = useRef<HTMLDivElement>(null);

  // Keep refs in sync
  useEffect(() => { isAIThinkingRef.current  = isAIThinking;  }, [isAIThinking]);
  useEffect(() => { isReportReadyRef.current = isReportReady; }, [isReportReady]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { langRef.current  = lang;  }, [lang]);
  useEffect(() => { voiceSupportedRef.current = voiceSupported; }, [voiceSupported]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimText, isAIThinking]);

  // ── Geolocation ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!navigator.geolocation) {
      const timer = window.setTimeout(() => {
        setGeoError("Geolocation unavailable — enter address.");
      }, 0);
      return () => window.clearTimeout(timer);
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords: { latitude: lat, longitude: lng } }) => {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { "Accept-Language": "en" } }
          );
          const d = await r.json();
          setLocation({ lat, lng, address: d.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
        } catch {
          setLocation({ lat, lng, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
        }
      },
      () => setGeoError("GPS denied — enter address below."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  // ── TTS with browser-autoplay unlock + timeout fallback ───────────────────────
  function canUseTTS() {
    return typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      "SpeechSynthesisUtterance" in window;
  }

  function selectVoice() {
    if (!canUseTTS()) return undefined;
    const voices = window.speechSynthesis.getVoices();
    const langPrefix = langRef.current.split("-")[0];
    return (
      voices.find(v => v.lang === langRef.current) ??
      voices.find(v => v.lang.startsWith(langPrefix)) ??
      voices.find(v => v.lang.startsWith("en")) ??
      voices[0]
    );
  }

  function unlockTTS() {
    if (!canUseTTS() || ttsUnlockedRef.current) return;
    ttsUnlockedRef.current = true;

    // A muted utterance started from a real click/key press satisfies browsers
    // that require user activation before later speech can play.
    const unlockUtterance = new window.SpeechSynthesisUtterance(" ");
    unlockUtterance.volume = 0;
    window.speechSynthesis.speak(unlockUtterance);

    const queued = pendingSpeechRef.current;
    pendingSpeechRef.current = null;
    if (queued && !mutedRef.current) {
      window.setTimeout(() => { void speak(queued); }, 80);
    }
  }

  function speak(text: string): Promise<void> {
    return new Promise(resolve => {
      if (!canUseTTS() || mutedRef.current) {
        resolve();
        return;
      }

      const cleaned = text.replace(/\[[^\]]+\]/g, "").trim();
      if (!cleaned) {
        resolve();
        return;
      }

      if (!ttsUnlockedRef.current) {
        pendingSpeechRef.current = cleaned;
        resolve();
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new window.SpeechSynthesisUtterance(cleaned);
      utterance.lang = langRef.current;
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.voice = selectVoice() ?? null;

      setIsSpeaking(true);

      let finished = false;
      let keepAlive: ReturnType<typeof setInterval> | null = null;

      const done = () => {
        if (!finished) {
          finished = true;
          if (keepAlive) clearInterval(keepAlive);
          setIsSpeaking(false);
          resolve();
        }
      };

      const timeout = setTimeout(done, Math.max(4000, cleaned.length * 90));

      utterance.onend = () => {
        clearTimeout(timeout);
        done();
      };

      utterance.onerror = () => {
        clearTimeout(timeout);
        done();
      };

      // Chrome can pause long utterances when the tab is busy; resume defensively.
      keepAlive = setInterval(() => {
        if (synth.paused) synth.resume();
      }, 1000);

      window.setTimeout(() => {
        synth.speak(utterance);
        synth.resume();
      }, 50);
    });
  }

  // ── SpeechRecognition setup ───────────────────────────────────────────────────
  function setupRecognition() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new SR() as any;
    rec.continuous     = true;
    rec.interimResults = true;
    rec.lang           = langRef.current;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      let interim = "";
      let final   = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      if (interim) setInterimText(interim);
      if (final.trim()) {
        setInterimText("");
        processUserInput(final.trim());
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        shouldListenRef.current = false;
        setVoiceSupported(false);
        setIsListening(false);
        return;
      }
      // no-speech / network → auto-restart
      if (shouldListenRef.current) {
        setTimeout(() => { try { rec.start(); } catch { /* already running */ } }, 500);
      }
    };

    rec.onend = () => {
      setIsListening(false);
      if (shouldListenRef.current) {
        setTimeout(() => {
          try { rec.start(); setIsListening(true); } catch { /* ignore */ }
        }, 200);
      }
    };

    recognitionRef.current = rec;
    setVoiceSupported(true);
  }

  // ── Mount ─────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    const recognitionTimer = window.setTimeout(() => setupRecognition(), 0);
    const handleActivation = () => unlockTTS();
    window.addEventListener("pointerdown", handleActivation, { once: true });
    window.addEventListener("keydown", handleActivation, { once: true });
    if (canUseTTS()) {
      window.speechSynthesis.onvoiceschanged = () => {
        if (ttsUnlockedRef.current && pendingSpeechRef.current) unlockTTS();
      };
    }
    return () => {
      shouldListenRef.current = false;
      window.clearTimeout(recognitionTimer);
      window.removeEventListener("pointerdown", handleActivation);
      window.removeEventListener("keydown", handleActivation);
      try { recognitionRef.current?.abort(); } catch { /* ignore */ }
      window.speechSynthesis?.cancel();
      if (canUseTTS()) window.speechSynthesis.onvoiceschanged = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update recognition language when lang changes
  useEffect(() => {
    if (recognitionRef.current) recognitionRef.current.lang = lang;
  }, [lang]);

  // ── Start / Stop listening ────────────────────────────────────────────────────
  function startListening() {
    if (!recognitionRef.current || isAIThinkingRef.current || isReportReadyRef.current) return;
    shouldListenRef.current = true;
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch { /* already started */ }
  }

  function stopListening() {
    shouldListenRef.current = false;
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    setIsListening(false);
    setInterimText("");
  }

  function toggleMic() {
    if (isListening) {
      stopListening();
    } else {
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
          // Release the permission-check stream before SpeechRecognition acquires the mic
          stream.getTracks().forEach(track => track.stop());
          startListening();
        })
        .catch(() => {
          setVoiceSupported(false);
          setError("Microphone access denied — type your message instead.");
        });
    }
  }

  function inferEmergencyType(text: string): EmergencyType | null {
    const t = text.toLowerCase();
    if (/(flood|water|rain|submerged|drown)/.test(t)) return "flooding";
    if (/(fire|smoke|burn|flame)/.test(t)) return "fire";
    if (/(medical|hurt|injur|bleed|unconscious|heart|breath|cpr|ambulance)/.test(t)) return "medical";
    if (/(accident|crash|collision|vehicle|car|bike|road)/.test(t)) return "accident";
    if (/(collapse|building|debris|trapped|wall|roof)/.test(t)) return "collapse";
    if (/(tree|branch)/.test(t)) return "tree";
    if (/(electric|wire|power|shock|transformer)/.test(t)) return "electrical";
    if (/(gas|leak|smell)/.test(t)) return "gas";
    return null;
  }

  function inferSeverity(text: string): Severity | null {
    const t = text.toLowerCase();
    if (/(trapped|unconscious|not breathing|can't breathe|cannot breathe|large fire|many people|critical|life)/.test(t)) return "critical";
    if (/(bleeding|injured|smoke|fire|deep water|blocked|danger|serious)/.test(t)) return "high";
    if (/(minor|small|controlled|one person|tree|road blocked)/.test(t)) return "medium";
    return null;
  }

  function localDispatchReply(userText: string) {
    const userTurns = conversationRef.current.filter(m => m.role === "user").length;
    const transcript = conversationRef.current
      .filter(m => m.role === "user")
      .map(m => m.content)
      .join(" ");
    const combined = `${transcript} ${userText}`;
    const type = inferEmergencyType(combined);
    const severity = inferSeverity(combined);

    if (!type) {
      return "I can still help in offline dispatch mode. What exactly is happening around you right now?";
    }

    if (!severity) {
      return `I understand this may be a ${type.replace("_", " ")} emergency. Is anyone injured, trapped, or in immediate danger?`;
    }

    if (userTurns < 2) {
      return "Got it. How many people are affected, and is the situation getting worse right now?";
    }

    return "I have enough basics to prepare this report. Review the details, add your address if GPS is unavailable, then use the manual dispatch button below.";
  }

  function appendAiMessage(text: string, isError = false) {
    const aiText = text.trim();
    if (!aiText) return;
    conversationRef.current.push({ role: "assistant", content: aiText });
    setMessages(prev => [
      ...prev,
      { id: `a-${Date.now()}`, role: "ai", text: aiText, isError },
    ]);
  }

  async function sendLocalReply(userText: string) {
    setLocalMode(true);
    setError("");
    const reply = localDispatchReply(userText);
    appendAiMessage(reply);
    void speak(reply);
  }

  // ── Core: send message to AI ──────────────────────────────────────────────────
  // This is the ONLY function that adds messages. It sends the FULL conversation
  // history to the API on every call. The AI receives everything the user said.
  const processUserInput = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isAIThinkingRef.current || isReportReadyRef.current) {
      console.warn("Message ignored", {
        hasText: Boolean(trimmed),
        thinking: isAIThinkingRef.current,
        ready: isReportReadyRef.current,
      });
      return;
    }

    // Immediately mark as thinking (synchronous ref update prevents race with rec.onend)
    isAIThinkingRef.current = true;
    setIsAIThinking(true);
    stopListening();
    setError("");

    // Add user message to display
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", text: trimmed };
    setMessages(prev => [...prev, userMsg]);

    // Add to conversation history (this is what the AI sees)
    conversationRef.current.push({ role: "user", content: trimmed });

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10_000);
      const res = await fetch("/api/ai/emergency-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversationRef.current }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);

      const responseText = await res.text();
      if (!responseText.trim()) throw new Error("Empty response from server — check the API route and server logs.");
      let data: { content?: string; error?: string };
      try {
        data = JSON.parse(responseText);
      } catch {
        console.error("Non-JSON response:", responseText.slice(0, 200));
        throw new Error("Server returned invalid JSON. Check the API route for errors.");
      }

      // API key missing — keep the chat usable with a local dispatcher flow.
      if (res.status === 503 || data.error) {
        await sendLocalReply(trimmed);
        return;
      }

      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);

      let aiText: string = (data.content ?? "").trim();
      if (!aiText) throw new Error("Empty AI response");

      // Check for [READY] marker
      const isReady = aiText.includes("[READY]");
      aiText = aiText.replace("[READY]", "").trim();

      appendAiMessage(aiText);

      if (isReady) {
        // Mark as ready and extract structured data
        isReportReadyRef.current = true;
        setIsReportReady(true);
        void speak(aiText);
        extractData();
      } else {
        // Speech should never block the visible chat response.
        void speak(aiText);
        if (voiceSupportedRef.current && !isReportReadyRef.current) {
          startListening();
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Connection error";
      console.warn("AI chat failed, using local dispatcher reply:", msg);
      await sendLocalReply(trimmed);
    } finally {
      isAIThinkingRef.current = false;
      setIsAIThinking(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Extract structured data (called once on [READY]) ──────────────────────────
  async function extractData() {
    const transcript = conversationRef.current
      .map(m => `${m.role === "user" ? "Reporter" : "Dispatcher"}: ${m.content}`)
      .join("\n");
    try {
      const res = await fetch("/api/ai/extract-emergency", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      if (res.ok) setExtractedData(await res.json());
    } catch { /* extraction failing is not critical */ }
  }

  // ── Photo upload ──────────────────────────────────────────────────────────────
  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setPhotoPreview(dataUrl);

      // Show in chat
      const photoMsg: ChatMsg = {
        id: `photo-${Date.now()}`,
        role: "user",
        text: "📷 Photo uploaded",
        image: dataUrl,
      };
      setMessages(prev => [...prev, photoMsg]);

      // Convert to base64 and send to AI for vision analysis
      const base64 = dataUrl.split(",")[1];
      const mediaType = file.type || "image/jpeg";

      try {
        const res = await fetch("/api/ai/emergency-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [
              ...conversationRef.current,
              {
                role: "user",
                content: [
                  { type: "text", text: "I'm sending a photo of the emergency situation." },
                  { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
                ],
              },
            ],
          }),
        });
        const data = await res.json();
        const aiText = (data.content ?? "").trim();
        if (aiText) {
          conversationRef.current.push(
            { role: "user", content: "[Photo of emergency uploaded]" },
            { role: "assistant", content: aiText }
          );
          setMessages(prev => [...prev, { id: `a-photo-${Date.now()}`, role: "ai", text: aiText }]);
          void speak(aiText);
          if (voiceSupported && !isReportReadyRef.current) startListening();
        }
      } catch { /* ignore photo analysis errors */ }
    };
    reader.readAsDataURL(file);
  }

  // ── Submit emergency ──────────────────────────────────────────────────────────
  async function handleSubmit() {
    const lat     = location?.lat ?? 13.0827;
    const lng     = location?.lng ?? 80.2707;
    const address = location?.address ?? manualAddress;
    if (!address && !location) { setError("Please enter your address."); return; }

    const transcript = conversationRef.current
      .map(m => `${m.role === "user" ? "Reporter" : "ARIA"}: ${m.content}`)
      .join("\n");

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/emergency", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporter_id:        localStorage.getItem("reporter_id") ?? undefined,
          emergency_type:     (extractedData?.emergency_type ?? (manualType || "flooding")) as EmergencyType,
          severity:           (extractedData?.severity       ?? (manualSeverity || "medium")) as Severity,
          description:        extractedData?.description ??
            (conversationRef.current.filter(m => m.role === "user").map(m => m.content).join(" — ").slice(0, 500) || "Emergency reported via text"),
          voice_transcript:   transcript,
          lat, lng, address,
          required_skills:    extractedData?.required_skills    ?? [],
          required_equipment: extractedData?.required_equipment ?? [],
          people_at_risk:     extractedData?.people_at_risk     ?? 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem("emergency_id", data.emergency.id);
      router.push(`/reporter/status?id=${data.emergency.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to submit");
      setSubmitting(false);
    }
  }

  // ── Derived ───────────────────────────────────────────────────────────────────
  const sev = extractedData?.severity;
  const col = sev ? (SEV_COLOR[sev] ?? "#FF6B35") : "#FF6B35";
  const canSend = !isAIThinking && !isReportReady;

  function submitTextInput(rawValue?: string) {
    const domValue =
      typeof document === "undefined"
        ? ""
        : document.querySelector<HTMLInputElement>('input[placeholder^="Type what"]')?.value ?? "";
    const nextText = (rawValue ?? textInputRef.current?.value ?? domValue ?? textInput).trim();
    if (!nextText || !canSend) return;
    isAIThinkingRef.current = isAIThinking;
    isReportReadyRef.current = isReportReady;
    console.log("Submitting reporter message", { nextText, canSend, isAIThinking, isReportReady });
    processUserInput(nextText);
    setTextInput("");
    if (textInputRef.current) textInputRef.current.value = "";
  }

  return (
    <main className="min-h-screen bg-surface flex flex-col relative overflow-hidden">
      {/* Background glow — only coloured once severity is known */}
      <div className="absolute inset-0 pointer-events-none opacity-5 transition-all duration-[3000ms]"
        style={{ background: sev ? `radial-gradient(ellipse at 50% 20%, ${col} 0%, transparent 60%)` : "none" }} />

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06] relative z-10 gap-3 flex-wrap">
        <Link href="/reporter/login" className="p-2 rounded-xl hover:bg-white/[0.06] transition-colors flex-shrink-0">
          <X size={18} className="text-hint" />
        </Link>

        <div className="flex items-center gap-2 flex-1 justify-center">
          <div className="flex gap-1">
            {LANGS.map(l => (
              <button key={l.code} onClick={() => setLang(l.code)}
                className={`px-2 py-0.5 rounded text-xs font-bold transition-colors ${
                  lang === l.code ? "bg-ember/20 text-ember border border-ember/30" : "text-dim hover:text-hint"
                }`}>{l.label}</button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <Zap size={14} className="text-ember" />
            <span className="text-sm font-semibold">Emergency Report</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setMuted(m => !m)}
            className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors">
            {muted ? <VolumeX size={16} className="text-dim" /> : <Volume2 size={16} className="text-hint" />}
          </button>
          {/* Severity badge — only shown when AI has determined severity */}
          {sev ? (
            <motion.div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase"
              style={{ color: col, background: `${col}20`, border: `1px solid ${col}35` }}
              key={sev} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: col }} />{sev}
            </motion.div>
          ) : (
            <div className="px-3 py-1 rounded-full text-xs text-dim border border-white/[0.08]">—</div>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative z-10">
        {/* ── Chat area ── */}
        <div className="flex-1 flex flex-col min-w-0">

          {/* Location bar */}
          <div className="px-4 py-2 border-b border-white/[0.06] text-xs flex items-center gap-2 flex-shrink-0">
            <MapPin size={11} className={location ? "text-safe" : "text-hint"} />
            {location
              ? <span className="text-safe font-medium truncate">{location.address}</span>
              : geoError
                ? <span className="text-gold">{geoError}</span>
                : <span className="text-hint">Getting GPS location...</span>}
          </div>
          {geoError && !location && (
            <div className="px-4 py-2 border-b border-white/[0.06] flex-shrink-0">
              <input type="text" placeholder="Enter street address or landmark..."
                value={manualAddress} onChange={e => setManualAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-elevated border border-white/[0.08] text-white text-sm placeholder:text-dim outline-none focus:border-ember/40 transition-colors" />
            </div>
          )}

          {/* Mic status pill */}
          <div className="flex flex-col items-center py-4 border-b border-white/[0.06] flex-shrink-0">
            <AnimatePresence mode="wait">
              {isListening ? (
                <motion.div key="listen" className="flex flex-col items-center gap-2"
                  initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                  <div className="relative w-12 h-12">
                    <div className="pulse-ring absolute inset-0 rounded-full" style={{ background: "rgba(255,59,48,0.25)" }} />
                    <div className="relative w-full h-full rounded-full bg-danger/20 border border-danger/50 flex items-center justify-center">
                      <Mic size={20} className="text-danger" />
                    </div>
                  </div>
                  {/* Show interim (live) transcript */}
                  {interimText ? (
                    <p className="text-xs text-hint italic max-w-48 text-center truncate">{interimText}</p>
                  ) : (
                    <p className="text-xs text-hint">Listening — speak now</p>
                  )}
                </motion.div>
              ) : isSpeaking ? (
                <motion.div key="speak" className="flex flex-col items-center gap-2"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="w-12 h-12 rounded-full bg-azure/10 border border-azure/30 flex items-center justify-center">
                    <Volume2 size={20} className="text-azure" />
                  </div>
                  <p className="text-xs text-hint">ARIA speaking...</p>
                </motion.div>
              ) : isAIThinking ? (
                <motion.div key="think" className="flex flex-col items-center gap-2"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="w-12 h-12 rounded-full bg-ember/10 border border-ember/30 flex items-center justify-center">
                    <Loader2 size={20} className="text-ember animate-spin" />
                  </div>
                  <p className="text-xs text-hint">ARIA is responding...</p>
                </motion.div>
              ) : (
                <motion.div key="idle" className="flex flex-col items-center gap-2"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="w-12 h-12 rounded-full bg-elevated border border-white/10 flex items-center justify-center">
                    {voiceSupported ? <Mic size={20} className="text-dim" /> : <MicOff size={20} className="text-hint" />}
                  </div>
                  <p className="text-xs text-hint">
                    {voiceSupported ? "Tap mic or type below" : "Type your message below"}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Chat transcript ── */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            <AnimatePresence initial={false}>
              {messages.map(m => (
                <motion.div key={m.id}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  {m.role === "ai" && (
                    <div className="w-7 h-7 rounded-full bg-ember/20 border border-ember/30 flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
                      <Zap size={12} className="text-ember" />
                    </div>
                  )}
                  <div className="max-w-[78%]">
                    {m.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.image} alt="Uploaded" className="w-40 h-28 object-cover rounded-xl mb-1.5" />
                    )}
                    <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${m.isError ? "border-l-2 border-danger" : ""}`}
                      style={m.role === "ai"
                        ? { background: "#1A1A24", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "4px 16px 16px 16px" }
                        : { background: "rgba(255,107,53,0.15)", border: "1px solid rgba(255,107,53,0.25)", borderRadius: "16px 4px 16px 16px" }}>
                      {m.text}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Typing indicator */}
            {isAIThinking && (
              <div className="flex justify-start">
                <div className="w-7 h-7 rounded-full bg-ember/20 border border-ember/30 flex items-center justify-center mr-2 flex-shrink-0">
                  <Zap size={12} className="text-ember" />
                </div>
                <div className="px-4 py-3 rounded-2xl inline-flex gap-1 items-center"
                  style={{ background: "#1A1A24", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "4px 16px 16px 16px" }}>
                  {[0, 1, 2].map(d => (
                    <motion.span key={d} className="w-1.5 h-1.5 rounded-full bg-hint inline-block"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 1, delay: d * 0.2, repeat: Infinity }} />
                  ))}
                </div>
              </div>
            )}

            {/* Live interim transcript as a ghost bubble */}
            {interimText && (
              <div className="flex justify-end">
                <div className="max-w-[78%] px-4 py-3 rounded-2xl text-sm leading-relaxed opacity-50 italic"
                  style={{ background: "rgba(255,107,53,0.1)", border: "1px solid rgba(255,107,53,0.15)", borderRadius: "16px 4px 16px 16px" }}>
                  {interimText}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* ── Input bar ── */}
          <div className="p-4 border-t border-white/[0.06] space-y-2 flex-shrink-0">
            {/* Manual bypass — appears after any AI error */}
            {(localMode || messages.some(m => m.isError)) && !isReportReady && (
              <motion.button
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                onClick={() => { isReportReadyRef.current = true; setIsReportReady(true); }}
                className="w-full py-2 rounded-xl text-xs font-semibold border border-ember/30 bg-ember/10 hover:bg-ember/20 text-ember transition-colors flex items-center justify-center gap-1.5">
                <AlertTriangle size={11} /> Continue without AI — submit manually
              </motion.button>
            )}
            {error && (
              <p className="text-danger text-xs flex items-center gap-1">
                <AlertTriangle size={10} />{error}
              </p>
            )}
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submitTextInput();
              }}
            >
              {/* Mic toggle — only shown when voice is available */}
              {voiceSupported && (
                <motion.button
                  type="button"
                  onClick={toggleMic}
                  disabled={isAIThinking || isReportReady}
                  className="flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center transition-all disabled:opacity-40"
                  style={{
                    background:  isListening ? "rgba(255,59,48,0.2)"  : "rgba(26,26,36,0.9)",
                    border:      `1.5px solid ${isListening ? "#FF3B3090" : "rgba(255,255,255,0.1)"}`,
                  }}
                  whileTap={{ scale: 0.9 }}>
                  {isListening ? <MicOff size={18} className="text-danger" /> : <Mic size={18} className="text-hint" />}
                </motion.button>
              )}

              {/* Text input — always visible, always functional */}
              <input
                ref={textInputRef}
                type="text"
                value={textInput}
                onChange={e => setTextInput(e.target.value)}
                placeholder={
                  isReportReady ? "Report complete — confirm below"
                  : isAIThinking ? "ARIA is responding..."
                  : isListening  ? "Speaking... (or type here)"
                  : "Type what's happening..."
                }
                disabled={!canSend}
                className="flex-1 px-4 py-3 rounded-xl bg-card border border-white/[0.07] text-white text-sm placeholder:text-dim outline-none focus:border-ember/40 transition-colors disabled:opacity-50"
              />

              {/* Send */}
              <motion.button
                type="submit"
                aria-label="Send message"
                disabled={!canSend}
                className="flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center disabled:opacity-40 transition-all"
                style={{
                  background: canSend ? "#FF6B35" : "rgba(26,26,36,0.9)",
                  border: canSend ? "none" : "1.5px solid rgba(255,255,255,0.1)",
                }}
                whileTap={{ scale: 0.9 }}>
                <Send size={17} className={canSend ? "text-white" : "text-hint"} />
              </motion.button>

              {/* Camera */}
              <label className="flex-shrink-0 w-11 h-11 rounded-xl border border-white/[0.1] flex items-center justify-center hover:bg-white/[0.06] transition-colors cursor-pointer">
                <Camera size={18} className={photoPreview ? "text-safe" : "text-hint"} />
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
            </form>
          </div>
        </div>

        {/* ── Right panel — Extracted Info ── */}
        <div className="w-52 border-l border-white/[0.06] p-4 flex flex-col gap-3 overflow-y-auto flex-shrink-0">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-hint">Extracted Info</h3>

          {/* TYPE */}
          <div className="p-3 rounded-xl bg-card border border-white/[0.06]">
            <div className="text-[10px] uppercase tracking-wider text-azure mb-1">Type</div>
            {extractedData?.emergency_type
              ? <div className="text-sm font-semibold capitalize">{extractedData.emergency_type}</div>
              : <div className="text-xs text-dim italic">Listening…</div>}
          </div>

          {/* LOCATION */}
          <div className="p-3 rounded-xl bg-card border border-white/[0.06]">
            <div className="text-[10px] uppercase tracking-wider text-gold mb-1">Location</div>
            {extractedData?.location_description
              ? <div className="text-xs font-semibold leading-snug">{extractedData.location_description}</div>
              : location
                ? <>
                    <div className="text-xs font-semibold leading-snug line-clamp-2">{location.address}</div>
                    <div className="text-[9px] text-safe mt-1 flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-safe" /> GPS confirmed
                    </div>
                  </>
                : <div className="text-xs text-dim italic">Detecting GPS…</div>}
          </div>

          {/* SEVERITY */}
          <div className="p-3 rounded-xl bg-card border border-white/[0.06]">
            <div className="text-[10px] uppercase tracking-wider text-danger mb-1">Severity</div>
            {sev
              ? <div className="text-sm font-bold uppercase" style={{ color: col }}>{sev}</div>
              : <div className="text-xs text-dim italic">Awaiting assessment</div>}
          </div>

          {/* PEOPLE AT RISK */}
          <div className="p-3 rounded-xl bg-card border border-white/[0.06]">
            <div className="text-[10px] uppercase tracking-wider text-hint mb-1">People at Risk</div>
            {extractedData?.people_at_risk != null
              ? <div className="text-sm font-semibold">{extractedData.people_at_risk}</div>
              : <div className="text-xs text-dim italic">Unknown</div>}
          </div>

          {/* Severity meter — hidden until known */}
          {sev && (
            <div>
              <div className="h-1.5 rounded-full bg-elevated overflow-hidden mb-1">
                <motion.div className="h-full rounded-full" style={{ background: col }}
                  animate={{ width: `${SEV_PCT[sev] ?? 0}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }} />
              </div>
              <div className="flex justify-between text-[9px] text-dim"><span>Low</span><span>Critical</span></div>
            </div>
          )}

          {/* Skills / equipment (shown after extraction) */}
          {(extractedData?.required_skills ?? []).length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-hint mb-1.5">Skills Needed</div>
              <div className="flex flex-wrap gap-1">
                {extractedData!.required_skills!.map(s => (
                  <span key={s} className="text-[10px] px-2 py-0.5 rounded bg-azure/15 text-azure">{s}</span>
                ))}
              </div>
            </div>
          )}

          {/* Photo preview */}
          {photoPreview && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-hint mb-1.5">Photo</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoPreview} alt="Emergency" className="w-full h-20 object-cover rounded-xl border border-white/[0.07]" />
            </div>
          )}

          {/* Not-ready hint */}
          {!isReportReady && (
            <p className="text-[10px] text-dim leading-relaxed mt-auto">
              Describe your emergency in the chat. Info extracts automatically as you talk.
            </p>
          )}

          <p className="text-[10px] text-dim">
            {voiceSupported ? "🎤 Mic available" : "⌨️ Text mode"}
          </p>
        </div>
      </div>

      {/* ── Ready-to-dispatch overlay ── */}
      <AnimatePresence>
        {isReportReady && (
          <motion.div
            className="absolute inset-0 bg-surface/95 backdrop-blur-sm flex flex-col items-center justify-center z-20 p-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.div className="text-center max-w-sm w-full"
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}>
              <div className="w-20 h-20 rounded-full bg-safe/15 border border-safe/30 flex items-center justify-center mx-auto mb-5 glow-safe text-4xl">✅</div>
              <h2 className="text-2xl font-extrabold mb-2">Ready to dispatch</h2>
              <p className="text-hint text-sm mb-4">
                {extractedData
                  ? "ARIA has gathered all required information. Review and confirm below."
                  : "AI is unavailable. Select the emergency type below and confirm to dispatch responders."}
              </p>

              {/* Manual type+severity form — shown when AI extraction didn't run */}
              {!extractedData && (
                <div className="text-left bg-card border border-white/[0.06] rounded-xl p-4 mb-4 space-y-3">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-azure block mb-1.5">Emergency Type</label>
                    <select value={manualType} onChange={e => setManualType(e.target.value as EmergencyType)}
                      className="w-full px-3 py-2 rounded-xl bg-elevated border border-white/[0.08] text-white text-sm outline-none focus:border-ember/40 transition-colors">
                      <option value="">Select type…</option>
                      <option value="flooding">Flooding / Water</option>
                      <option value="fire">Fire / Smoke</option>
                      <option value="medical">Medical Emergency</option>
                      <option value="accident">Road Accident</option>
                      <option value="collapse">Structural Collapse</option>
                      <option value="tree">Downed Tree</option>
                      <option value="electrical">Electrical Hazard</option>
                      <option value="gas">Gas Leak</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-danger block mb-1.5">Severity</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(["low", "medium", "high", "critical"] as Severity[]).map(s => (
                        <button key={s} type="button" onClick={() => setManualSeverity(s)}
                          className={`py-1.5 rounded-lg text-xs font-bold uppercase transition-colors ${
                            manualSeverity === s
                              ? "bg-ember/30 text-ember border border-ember/50"
                              : "bg-elevated text-dim border border-white/[0.08] hover:text-white"
                          }`}>{s}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {extractedData && (
                <div className="text-left bg-card border border-white/[0.06] rounded-xl p-4 mb-4 text-sm space-y-1.5">
                  {extractedData.emergency_type && (
                    <div><span className="text-hint">Type: </span>
                      <span className="font-semibold capitalize">{extractedData.emergency_type}</span></div>
                  )}
                  {sev && (
                    <div><span className="text-hint">Severity: </span>
                      <span className="font-semibold uppercase" style={{ color: col }}>{sev}</span></div>
                  )}
                  {extractedData.people_at_risk != null && (
                    <div><span className="text-hint">People: </span>
                      <span className="font-semibold">{extractedData.people_at_risk}</span></div>
                  )}
                  {extractedData.description && (
                    <p className="text-hint text-xs mt-1.5 leading-relaxed">{extractedData.description}</p>
                  )}
                </div>
              )}

              {!location && (
                <input type="text" placeholder="Enter your address to dispatch..."
                  value={manualAddress} onChange={e => setManualAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-elevated border border-white/[0.08] text-white text-sm placeholder:text-dim outline-none focus:border-ember/40 transition-colors mb-4" />
              )}

              {error && (
                <p className="text-danger text-xs mb-4 flex items-center gap-1 justify-center">
                  <AlertTriangle size={11} />{error}
                </p>
              )}

              <div className="space-y-3">
                <motion.button onClick={handleSubmit} disabled={submitting}
                  className="w-full py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{ background: "#FF6B35" }}
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.97 }}>
                  {submitting
                    ? <Loader2 size={16} className="animate-spin" />
                    : <><span>Confirm &amp; Send Help</span><ChevronRight size={16} /></>}
                </motion.button>
                <button onClick={() => { isReportReadyRef.current = false; setIsReportReady(false); }}
                  className="w-full py-2.5 text-hint text-sm hover:text-white transition-colors">
                  ← Continue conversation
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
