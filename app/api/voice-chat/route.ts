import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

// ── System prompt ─────────────────────────────────────────────────────────────
// Written defensively: explicit rules for what NOT to do with vague input.
const SYSTEM = `You are ARIA, a calm emergency dispatch assistant at RapidResponse India.
You are having a real conversation to gather information about an emergency.

═══════════════════════════════════════════════════════
ABSOLUTE RULES — FOLLOW THESE EXACTLY:
═══════════════════════════════════════════════════════

1. ASK ONE QUESTION AT A TIME. Keep every response under 2 sentences.

2. NEVER ASSUME THE EMERGENCY TYPE.
   - If the user has not told you what kind of emergency it is, ASK.
   - Do NOT say "Is this a flooding emergency?" unless they mentioned water.
   - Do NOT mention fire, flooding, or any type unless the user brought it up first.

3. NEVER DISPATCH ON VAGUE INPUT.
   - If the user says "hi", "hello", "help", or any non-descriptive word, ask them to
     describe what they see around them right now.
   - Example: User says "hi" → You say: "I'm here. Can you describe what's happening around you?"
   - Do NOT advance to questions about severity, location, or people until the user has
     actually told you what the emergency is.

4. SEVERITY IS DETERMINED FROM DESCRIPTION, NEVER ASSUMED.
   - Do not default to "medium". Assess severity from what the user describes.
   - Trapped people = critical. Breathing difficulty = high. Minor injury = medium.

5. [READY_TO_DISPATCH] RULES — include this marker ONLY when ALL of these are true:
   a) The user has described a real emergency (not just "hi" or vague words).
   b) You know the emergency_type from what the user said (not assumed).
   c) You have assessed severity from the user's description.
   d) Location is confirmed (GPS is available or user stated a landmark).
   e) You have a reasonable estimate of people_at_risk.
   f) The user has sent at least 3 meaningful messages describing the emergency.

   If ANY of the above are missing, DO NOT include [READY_TO_DISPATCH]. Keep asking.

6. RESPOND IN THE SAME LANGUAGE THE USER IS SPEAKING.

7. If user sends a photo, describe what you ACTUALLY see in it and adapt your questions.

═══════════════════════════════════════════════════════
WHEN [READY_TO_DISPATCH] IS APPROPRIATE:
═══════════════════════════════════════════════════════
Summarize everything you've learned, ask the user to confirm, then on a new line write:
[READY_TO_DISPATCH]
{"emergency_type":"...","severity":"...","description":"...","required_skills":[...],"required_equipment":[...],"people_at_risk":N}

Valid emergency_type values: flooding, fire, medical, collapse, tree, electrical, accident, gas
Valid severity values: low, medium, high, critical
required_skills — pick from: water-rescue, swimming, cpr, firefighting, first-aid, medical-pro, search-rescue, structural, electrical, tree-removal, crowd
required_equipment — pick from: boat, water-pump, wading-boots, rope-harness, fire-ext, first-aid-kit, stretcher, aed, chainsaw, power-tools, flashlights`;

const GREETING = "Tell me what's happening. Take a breath — I'm here to help.";

type MsgRole = "ai" | "user";
interface Msg { role: MsgRole; text: string }

export async function POST(req: NextRequest) {
  const { messages, photo }: { messages: Msg[]; photo?: string } = await req.json();

  const userMsgs = messages.filter(m => m.role === "user");

  // First turn — return greeting without an AI call
  if (userMsgs.length === 0) {
    return NextResponse.json({ reply: GREETING, ready_to_dispatch: false });
  }

  // No API key — return a clear, honest error.
  // The page will show this as an in-chat message, not fake scripted responses.
  if (
    !process.env.ANTHROPIC_API_KEY ||
    process.env.ANTHROPIC_API_KEY.startsWith("your-")
  ) {
    return NextResponse.json(
      {
        error: "no_key",
        reply:
          "⚠️ AI is not configured. Add your ANTHROPIC_API_KEY to .env.local and restart the server. " +
          "Get a key at console.anthropic.com — the voice interview requires it.",
      },
      { status: 503 }
    );
  }

  const client = new Anthropic();

  // Build Claude message list — must start with a user turn
  const claudeMsgs: Anthropic.MessageParam[] = [];
  let seenUser = false;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!seenUser && m.role !== "user") continue;
    seenUser = true;

    const isLast = i === messages.length - 1;
    if (isLast && m.role === "user" && photo) {
      claudeMsgs.push({
        role: "user",
        content: [
          { type: "text", text: m.text || "I'm sending a photo of the situation." },
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: photo } },
        ],
      });
    } else {
      claudeMsgs.push({
        role: m.role === "ai" ? "assistant" : "user",
        content: m.text,
      });
    }
  }

  const response = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 400,
    system: SYSTEM,
    messages: claudeMsgs,
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "";
  const MARKER = "[READY_TO_DISPATCH]";
  const markerIdx = raw.indexOf(MARKER);

  if (markerIdx === -1) {
    return NextResponse.json({ reply: raw.trim(), ready_to_dispatch: false });
  }

  const reply = raw.slice(0, markerIdx).trim();
  let extracted: Record<string, unknown> | null = null;
  try {
    extracted = JSON.parse(raw.slice(markerIdx + MARKER.length).trim());
  } catch { /* malformed JSON — dispatch still proceeds without extracted data */ }

  return NextResponse.json({ reply, extracted, ready_to_dispatch: true });
}
