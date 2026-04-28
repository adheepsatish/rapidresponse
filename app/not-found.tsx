"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { Zap, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] rounded-full opacity-10"
          style={{ background: "radial-gradient(ellipse, #FF6B35 0%, transparent 70%)" }} />
      </div>
      <motion.div className="text-center z-10"
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="w-20 h-20 rounded-2xl bg-ember/15 border border-ember/25 flex items-center justify-center mx-auto mb-6">
          <Zap size={36} className="text-ember" />
        </div>
        <div className="text-7xl font-extrabold mb-4 text-white/10">404</div>
        <h1 className="text-2xl font-extrabold mb-3">Page not found</h1>
        <p className="text-hint text-sm mb-8 max-w-xs mx-auto">
          This page doesn&apos;t exist. In an emergency, every second counts — don&apos;t waste them here.
        </p>
        <Link href="/">
          <motion.button
            className="flex items-center gap-2 mx-auto px-6 py-3 rounded-xl font-bold text-sm"
            style={{ background: "#FF6B35" }}
            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <ArrowLeft size={16} /> Go Home
          </motion.button>
        </Link>
      </motion.div>
    </main>
  );
}
