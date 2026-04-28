import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatETA(minutes: number): string {
  if (minutes < 1) return "< 1 min";
  return `${Math.round(minutes)} min`;
}

export type Severity = "low" | "medium" | "high" | "critical";

export const severityConfig: Record<
  Severity,
  { label: string; color: string; bg: string; glow: string }
> = {
  low:      { label: "LOW",      color: "#34C759", bg: "rgba(52,199,89,0.15)",   glow: "glow-safe"   },
  medium:   { label: "MEDIUM",   color: "#FFAA00", bg: "rgba(255,170,0,0.15)",   glow: "glow-gold"   },
  high:     { label: "HIGH",     color: "#FF6B35", bg: "rgba(255,107,53,0.15)",  glow: "glow-ember"  },
  critical: { label: "CRITICAL", color: "#FF3B30", bg: "rgba(255,59,48,0.15)",   glow: "glow-danger" },
};

export type EmergencyType =
  | "flooding"
  | "fire"
  | "medical"
  | "collapse"
  | "tree"
  | "electrical"
  | "accident"
  | "gas";

export const emergencyConfig: Record<
  EmergencyType,
  { label: string; icon: string; color: string }
> = {
  flooding:   { label: "Flooding",             icon: "🌊", color: "#007AFF" },
  fire:       { label: "Fire",                 icon: "🔥", color: "#FF3B30" },
  medical:    { label: "Medical Emergency",    icon: "🏥", color: "#FF6B35" },
  collapse:   { label: "Structural Collapse",  icon: "🏚", color: "#FFAA00" },
  tree:       { label: "Downed Tree",          icon: "🌳", color: "#34C759" },
  electrical: { label: "Electrical Hazard",    icon: "⚡", color: "#FFAA00" },
  accident:   { label: "Road Accident",        icon: "🚗", color: "#FF6B35" },
  gas:        { label: "Gas Leak",             icon: "💨", color: "#8E8EA0" },
};

export const SKILLS = [
  { id: "first-aid",       label: "First Aid",              icon: "❤️" },
  { id: "cpr",             label: "CPR",                    icon: "💗" },
  { id: "firefighting",    label: "Firefighting",           icon: "🔥" },
  { id: "water-rescue",    label: "Water Rescue",           icon: "🌊" },
  { id: "tree-removal",    label: "Tree Removal",           icon: "🌳" },
  { id: "electrical",      label: "Electrical Safety",      icon: "⚡" },
  { id: "medical-pro",     label: "Medical Professional",   icon: "🏥" },
  { id: "search-rescue",   label: "Search & Rescue",        icon: "🔍" },
  { id: "structural",      label: "Structural Assessment",  icon: "🏗" },
  { id: "crowd",           label: "Crowd Management",       icon: "👥" },
  { id: "psych-aid",       label: "Psychological Aid",      icon: "🧠" },
  { id: "swimming",        label: "Swimming",               icon: "🏊" },
];

export const EQUIPMENT = [
  { id: "chainsaw",       label: "Chainsaw",             icon: "🔪" },
  { id: "boat",           label: "Motor Boat",           icon: "⛵" },
  { id: "rope-harness",   label: "Rope & Harness",       icon: "🧗" },
  { id: "fire-ext",       label: "Fire Extinguisher",    icon: "🧯" },
  { id: "generator",      label: "Generator",            icon: "⚡" },
  { id: "water-pump",     label: "Portable Water Pump",  icon: "💧" },
  { id: "first-aid-kit",  label: "First Aid Kit",        icon: "🎒" },
  { id: "stretcher",      label: "Stretcher",            icon: "🛏" },
  { id: "wading-boots",   label: "Wading Boots",         icon: "👢" },
  { id: "sandbags",       label: "Sandbags",             icon: "🏖" },
  { id: "flashlights",    label: "Flashlights",          icon: "🔦" },
  { id: "ladder",         label: "Ladder",               icon: "🪜" },
  { id: "power-tools",    label: "Power Tools",          icon: "🔧" },
  { id: "walkie-talkie",  label: "Walkie-Talkies",       icon: "📻" },
  { id: "aed",            label: "AED Defibrillator",    icon: "💊" },
];

export const MOCK_VOLUNTEERS = [
  { id: "v1", name: "Arjun M.",    distance: 0.6,  eta: 4,  skills: ["water-rescue","cpr"], status: "accepted",  x: 42, y: 28, score: 91 },
  { id: "v2", name: "Priya K.",    distance: 1.2,  eta: 8,  skills: ["first-aid","medical-pro"], status: "accepted", x: 68, y: 55, score: 87 },
  { id: "v3", name: "Rajesh S.",   distance: 0.9,  eta: 6,  skills: ["water-rescue","swimming"], status: "en_route", x: 25, y: 64, score: 83 },
  { id: "v4", name: "Meena D.",    distance: 2.1,  eta: 12, skills: ["crowd","psych-aid"], status: "notified",  x: 78, y: 18, score: 76 },
  { id: "v5", name: "Kiran R.",    distance: 1.5,  eta: 9,  skills: ["search-rescue","structural"], status: "notified", x: 15, y: 42, score: 79 },
];

export const MOCK_EMERGENCIES = [
  { id: "e1", type: "flooding" as EmergencyType,   severity: "critical" as Severity, address: "Velachery Main Rd, Chennai",   time: "2 min ago",  volunteers: 3, x: 48, y: 46 },
  { id: "e2", type: "fire"     as EmergencyType,   severity: "high"     as Severity, address: "Anna Nagar, Chennai",          time: "8 min ago",  volunteers: 2, x: 22, y: 30 },
  { id: "e3", type: "medical"  as EmergencyType,   severity: "high"     as Severity, address: "T Nagar, Chennai",             time: "15 min ago", volunteers: 1, x: 70, y: 62 },
  { id: "e4", type: "tree"     as EmergencyType,   severity: "medium"   as Severity, address: "Adyar Bridge, Chennai",        time: "22 min ago", volunteers: 1, x: 35, y: 75 },
  { id: "e5", type: "accident" as EmergencyType,   severity: "medium"   as Severity, address: "Mount Road, Chennai",          time: "30 min ago", volunteers: 0, x: 62, y: 22 },
];
