import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

// Called once when the chat AI says [READY].
// Extracts structured fields from the full conversation transcript.
export async function POST(req: NextRequest) {
  if (
    !process.env.ANTHROPIC_API_KEY ||
    process.env.ANTHROPIC_API_KEY.startsWith("your-")
  ) {
    return NextResponse.json({ emergency_type: null, severity: null, people_at_risk: 0, required_skills: [], required_equipment: [] });
  }

  const { transcript }: { transcript: string } = await req.json();

  const client = new Anthropic();

  const response = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 500,
    system: `Extract structured emergency data from a dispatch conversation transcript.
Return ONLY valid JSON — no markdown, no backticks, no explanation.
If a field was NOT discussed or is unclear, use null — NEVER guess or assume defaults.

emergency_type: one of: flooding, fire, medical, collapse, tree, electrical, accident, gas — or null
severity: one of: low, medium, high, critical — based ONLY on what was described — or null
people_at_risk: number, or 0 if unknown
required_skills: array from [water-rescue, swimming, cpr, firefighting, first-aid, medical-pro, search-rescue, structural, electrical, tree-removal, crowd] — inferred from emergency type and description
required_equipment: array from [boat, water-pump, wading-boots, rope-harness, fire-ext, first-aid-kit, stretcher, aed, chainsaw, power-tools, flashlights]`,
    messages: [
      {
        role: "user",
        content: `Extract from this transcript:\n\n${transcript}\n\nReturn JSON with: emergency_type, severity, description, location_description, people_at_risk, required_skills, required_equipment`,
      },
    ],
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "{}";

  try {
    const cleaned = raw.replace(/```json|```/g, "").trim();
    return NextResponse.json(JSON.parse(cleaned));
  } catch {
    return NextResponse.json({
      emergency_type: null,
      severity: null,
      description: null,
      location_description: null,
      people_at_risk: 0,
      required_skills: [],
      required_equipment: [],
    });
  }
}
