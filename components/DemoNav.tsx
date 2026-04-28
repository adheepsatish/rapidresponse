"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Zap, X } from "lucide-react";

const FLOWS = [
  {
    label: "Reporter Flow",
    color: "#FF3B30",
    routes: [
      { label: "1. OTP Login",     path: "/reporter/login"  },
      { label: "2. Voice Report",  path: "/reporter/report" },
      { label: "3. Live Status",   path: "/reporter/status" },
    ],
  },
  {
    label: "Volunteer Flow",
    color: "#34C759",
    routes: [
      { label: "1. Register",      path: "/volunteer/register"  },
      { label: "2. Login",         path: "/volunteer/login"     },
      { label: "3. Dashboard",     path: "/volunteer/dashboard" },
      { label: "4. Navigate",      path: "/volunteer/navigate"  },
    ],
  },
  {
    label: "Admin",
    color: "#FF6B35",
    routes: [
      { label: "Admin Dashboard",  path: "/admin" },
    ],
  },
];

export default function DemoNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (pathname === "/") return null;

  return (
    <>
      {/* Toggle button */}
      <div className="fixed bottom-6 right-6 z-50">
        <motion.button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-sm shadow-2xl"
          style={{ background: "#FF6B35", boxShadow: "0 8px 32px rgba(255,107,53,0.4)" }}
          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          {open ? <X size={16} /> : <><Zap size={16} /> Demo Nav</>}
        </motion.button>
      </div>

      {/* Dropdown panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed bottom-20 right-6 z-50 w-64 rounded-2xl overflow-hidden shadow-2xl"
            style={{ background: "#1A1A24", border: "1px solid rgba(255,255,255,0.1)" }}
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}>
            <div className="px-4 py-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2">
                <Zap size={13} className="text-ember" />
                <span className="text-xs font-bold text-hint uppercase tracking-wider">Demo Navigator</span>
              </div>
            </div>
            <div className="py-2 max-h-80 overflow-y-auto">
              {FLOWS.map(flow => (
                <div key={flow.label} className="mb-1">
                  <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: flow.color }}>
                    {flow.label}
                  </div>
                  {flow.routes.map(r => (
                    <Link key={r.path} href={r.path} onClick={() => setOpen(false)}>
                      <div
                        className="flex items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-white/[0.05] cursor-pointer"
                        style={{ color: pathname === r.path ? flow.color : "#8E8EA0" }}>
                        {pathname === r.path && (
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: flow.color }} />
                        )}
                        {pathname !== r.path && <div className="w-1.5 h-1.5 flex-shrink-0" />}
                        {r.label}
                      </div>
                    </Link>
                  ))}
                </div>
              ))}
              <div className="px-4 pt-2 pb-3 border-t border-white/[0.07] mt-1">
                <Link href="/" onClick={() => setOpen(false)}>
                  <div className="text-xs text-hint hover:text-white transition-colors py-1">← Back to Landing Page</div>
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
