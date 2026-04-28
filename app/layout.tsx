import type { Metadata } from "next";
import "./globals.css";
import DemoNav from "@/components/DemoNav";

export const metadata: Metadata = {
  title: "RapidResponse — The right help, in the right place",
  description: "Intelligent emergency dispatch connecting reporters with skill-matched volunteers in real time.",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-surface text-white antialiased">
        {children}
        <DemoNav />
      </body>
    </html>
  );
}
