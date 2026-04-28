import { NextRequest, NextResponse } from "next/server";
import { getDb, notConfigured } from "@/lib/apiGuard";

// GET /api/admin  — aggregated stats for admin dashboard
export async function GET() {
  const db = getDb(); if (!db) return notConfigured();

  const [
    { count: activeCount },
    { count: resolvedTodayCount },
    { count: volunteersOnlineCount },
    { count: totalVolunteersCount },
    { data: emergencies },
    { data: volunteers },
    { data: falseReports },
  ] = await Promise.all([
    // Active (not terminal) emergencies
    db.from("emergencies").select("*", { count: "exact", head: true })
      .not("status", "in", '("resolved","archived","no_volunteers_found")'),

    // Resolved today
    db.from("emergencies").select("*", { count: "exact", head: true })
      .eq("status", "resolved")
      .gte("resolved_at", new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),

    // Volunteers currently sharing location
    db.from("volunteers").select("*", { count: "exact", head: true })
      .eq("is_location_active", true),

    // Total registered volunteers
    db.from("volunteers").select("*", { count: "exact", head: true }),

    // 20 most recent emergencies
    db.from("emergencies").select("*").order("created_at", { ascending: false }).limit(20),

    // 20 top-scoring volunteers
    db.from("volunteers").select("*").order("performance_score", { ascending: false }).limit(20),

    // Confirmed false reports + flagged (votes >= 2) pending review
    db.from("emergencies").select("*")
      .or("is_false_report.eq.true,false_report_votes.gte.2")
      .order("false_report_votes", { ascending: false })
      .limit(20),
  ]);

  return NextResponse.json({
    stats: {
      active_emergencies:   activeCount         ?? 0,
      resolved_today:       resolvedTodayCount  ?? 0,
      volunteers_online:    volunteersOnlineCount ?? 0,
      total_volunteers:     totalVolunteersCount ?? 0,
    },
    emergencies:  emergencies  ?? [],
    volunteers:   volunteers   ?? [],
    falseReports: falseReports ?? [],
  });
}

// DELETE /api/admin  — blacklist reporter or dismiss false report
export async function DELETE(req: NextRequest) {
  const db = getDb(); if (!db) return notConfigured();
  const { emergency_id, reporter_id, action } = await req.json();

  if (action === "blacklist" && reporter_id) {
    await db.from("reporters").update({ is_blacklisted: true }).eq("id", reporter_id);
    await db.from("emergencies")
      .update({ is_false_report: true, status: "archived" })
      .eq("id", emergency_id);
  } else if (action === "dismiss") {
    await db.from("emergencies")
      .update({ is_false_report: false, false_report_votes: 0 })
      .eq("id", emergency_id);
  }

  return NextResponse.json({ success: true });
}
