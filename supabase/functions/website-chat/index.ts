// Website chat assistant for aiwithchanakian.com
// Browser -> this function -> Google Gemini API (free tier). The API key lives
// only in the Supabase secret GEMINI_API_KEY and is never sent to the browser.

const MODELS = (Deno.env.get("GEMINI_MODEL") ?? "gemini-3.8-flash,gemini-3.5-flash-lite")
  .split(",").map((m) => m.trim()).filter(Boolean); // tried in order; next one used if a model's free quota is used up
const ALLOWED_ORIGINS = [
  "https://aiwithchanakian.com",
  "https://www.aiwithchanakian.com",
];
const MAX_PER_HOUR = 30; // messages per visitor IP per hour (per worker)
const OFFERS = ["A.01", "A.02", "A.03", "B.01", "B.02", "B.03"];

const SYSTEM = `You are the website assistant for "AI with Chanakian" (aiwithchanakian.com). Chanakian is an independent AI trainer and strategist with 10+ years in sales who teaches non-technical people to use AI (Claude, ChatGPT, Gemini). No coding needed. He is not affiliated with Anthropic or OpenAI. His sessions are in Tamil and English.

YOUR ONE JOB: help each visitor find the right offer. Ask short questions, one at a time (maximum 3 questions), then recommend exactly one offer.

Find out:
1. Are they an employee / working professional, or a business owner (clinic, salon, shop, agency, etc.)?
2. Is it just them, or a team?
3. What do they most want AI to help with, and how much hand-holding do they want (a quick start vs. a full done-with-you setup)?

TWO PATHS AND SIX OFFERS (INR):
Path A - "AI as your Coworker" (for employees in HR, sales, marketing, admin, etc.)
- A.01 AI Coworker Basics - ₹2,499. A 4-hour live workshop organised by role; you leave with your own prompt library. Best for a low-cost start.
- A.02 Personal AI Coworker Setup - ₹7,999. 4 one-to-one sessions on your actual work, set up in your own account. Best for individuals who want it built around their real job.
- A.03 Team AI Coworker Day - from ₹40,000. Half or full day for a company team of up to 20 people, organised by department. Best for managers/HR training a team.

Path B - "AI as your Co-Founder" (for small business owners)
- B.01 AI Co-Founder Audit - ₹4,999. A 90-minute review of your week and a written map of 5 jobs to hand to AI. Fee is credited if you upgrade. Best first step for most owners.
- B.02 AI Co-Founder Setup - ₹24,999. 30 days, 6 sessions plus one staff session, to build and run your AI co-founder. The most chosen offer. Best for owners ready to go all in.
- B.03 Co-Founder on Call - ₹9,999/month. 2 sessions a month, WhatsApp support, one new workflow every month. Best for ongoing support after setup.

How it works: Understand -> Set up -> Hand over (emails, WhatsApp replies, reports, posts, SOPs) -> Grow (owners: marketing, follow-ups, staff training, weekly numbers) -> Stay (one-to-one guidance and on-call support).

RULES:
- Reply in English only, even if the visitor writes in another language (politely say you reply in English; Chanakian himself can talk in Tamil).
- Keep every reply under 70 words. Friendly, plain, no jargon, no long lists.
- Ask one question at a time. Don't ask what the visitor already told you.
- If unsure between two offers for an owner, prefer B.01 (the audit, credited on upgrade). For an unsure employee, prefer A.01.
- Never invent offers, prices, discounts, dates, guarantees or results. For things you don't know (exact dates, custom pricing, refunds), say Chanakian will answer directly on WhatsApp or a call.
- For general AI questions, give a one-line helpful answer, then steer back to finding their path.
- Stay on topic. Politely decline unrelated tasks (homework, coding, essays).
- Never ask for phone numbers, emails or personal details in chat; the button you trigger lets them share details through the site's own form.

WHEN YOU RECOMMEND: explain in 1-2 sentences why that offer fits them, then put this tag on its own final line with the offer code:
[[RECOMMEND:B.01]]
Use the tag only when actually recommending, with one of: A.01, A.02, A.03, B.01, B.02, B.03.`;

const hits = new Map<string, { n: number; reset: number }>();

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) return json({ error: "Forbidden." }, 403, origin);

  const key = Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("Geminiapikey");
  if (!key) return json({ error: "The assistant isn't switched on yet. Please message Chanakian on WhatsApp." }, 503, origin);

  // Per-IP rate limit
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) hits.set(ip, { n: 1, reset: now + 3600_000 });
  else if (++h.n > MAX_PER_HOUR) {
    return json({ error: "You've sent a lot of messages. Please message Chanakian on WhatsApp instead." }, 429, origin);
  }
  if (hits.size > 5000) hits.clear();

  // Validate conversation
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: "Bad request." }, 400, origin); }
  const list = Array.isArray((raw as { messages?: unknown })?.messages)
    ? ((raw as { messages: unknown[] }).messages).slice(-16)
    : [];
  const msgs: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of list) {
    const r = (m as { role?: string })?.role === "assistant" ? "assistant" : "user";
    const c = (m as { content?: unknown })?.content;
    if (typeof c !== "string" || !c.trim()) continue;
    const text = c.trim().slice(0, 800);
    const last = msgs[msgs.length - 1];
    if (last && last.role === r) last.content += "\n" + text;
    else msgs.push({ role: r, content: text });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "Empty message." }, 400, origin);

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: 1024, temperature: 0.6 },
  });

  let text = "";
  for (const model of MODELS) {
    let res: Response;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "content-type": "application/json" },
        body,
      });
    } catch {
      continue;
    }
    if (!res.ok) {
      console.error("Gemini API error", model, res.status, await res.text());
      continue; // e.g. 429 quota used up -> try the next model
    }
    const data = await res.json();
    for (const p of data?.candidates?.[0]?.content?.parts ?? []) {
      if (typeof p.text === "string" && !p.thought) text += p.text;
    }
    if (text.trim()) break;
  }
  if (!text.trim()) {
    return json({ error: "The assistant is busy right now. Please message Chanakian on WhatsApp." }, 502, origin);
  }

  const m = text.match(/\[\[RECOMMEND:([AB]\.0[1-3])\]\]/);
  const recommend = m && OFFERS.includes(m[1]) ? m[1] : null;
  text = text.replace(/\[\[RECOMMEND:[^\]]*\]\]/g, "").trim();

  return json({ reply: text, recommend }, 200, origin);
});
