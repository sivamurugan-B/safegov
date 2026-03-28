// ============================================================
// SafeGov AI – Responsible Grievance Chatbot
// Backend: Express + Groq API (LLaMA3)
// ============================================================

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Groq = require("groq-sdk");

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // serve index.html, style.css, script.js

// ── Groq client ─────────────────────────────────────────────
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ============================================================
// A. Rule-Based Category Classification
// ============================================================
const CATEGORY_RULES = {
  Water: ["water", "pipe", "leak", "tap", "supply", "flood", "drainage", "sewage", "drain", "plumbing"],
  Electricity: ["electricity", "power", "light", "electric", "voltage", "blackout", "outage", "transformer", "wire", "bulb"],
  Roads: ["road", "pothole", "traffic", "street", "highway", "bridge", "footpath", "sidewalk", "signal", "pavement"],
  Sanitation: ["garbage", "waste", "trash", "sanitation", "cleanliness", "dustbin", "sweeping", "hygiene", "toilet", "smell"],
  Safety: ["safety", "crime", "theft", "robbery", "police", "security", "ccty", "cctv", "suspicious", "illegal"],
};

function classifyCategory(text) {
  const lower = text.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_RULES)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return category;
    }
  }
  return "General"; // default fallback
}

// ============================================================
// B. Urgency / Priority Detection
// ============================================================
const HIGH_URGENCY = ["urgent", "emergency", "accident", "danger", "critical", "immediately", "life", "death", "dying", "fire", "collapse"];
const MEDIUM_URGENCY = ["not working", "issue", "problem", "broken", "stopped", "delay", "repair", "fix", "complaint"];

function detectPriority(text) {
  const lower = text.toLowerCase();
  if (HIGH_URGENCY.some((kw) => lower.includes(kw))) return "High";
  if (MEDIUM_URGENCY.some((kw) => lower.includes(kw))) return "Medium";
  return "Low";
}

// ============================================================
// C. Harm / Sensitive Content Detection
// ============================================================
const HARM_KEYWORDS = [
  "harassment", "harass", "violence", "violent", "abuse", "abusive",
  "attack", "threaten", "threat", "kill", "murder", "rape", "assault",
  "hate", "discriminate", "racist", "sexist", "bomb", "weapon", "stab",
];

function detectHarm(text) {
  const lower = text.toLowerCase();
  return HARM_KEYWORDS.some((kw) => lower.includes(kw));
}

// ============================================================
// D. Groq LLM Integration – Safe Response Generation
// ============================================================
async function generateLLMResponse(complaintText) {
  const systemPrompt = `You are a responsible, empathetic government grievance assistant.
Your job is to acknowledge citizen complaints and provide calm, helpful, and constructive responses.
Rules you MUST follow:
- Never use harmful, toxic, abusive, or discriminatory language.
- Keep responses polite, supportive, and solution-oriented.
- Acknowledge the citizen's concern and assure action.
- Keep the response concise (2-4 sentences).`;

  const userPrompt = `A citizen has submitted the following complaint:
"${complaintText}"

Please generate a safe, calm, and helpful official response to this complaint.`;

  const completion = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    max_tokens: 300,
    temperature: 0.6,
  });

  return completion.choices[0]?.message?.content?.trim() || "Thank you for your complaint. We will look into this matter.";
}

// ============================================================
// POST /analyze – Main Endpoint
// ============================================================
app.post("/analyze", async (req, res) => {
  try {
    const { text } = req.body;

    // Validate input
    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return res.status(400).json({ error: "Please provide a valid complaint text." });
    }

    const complaint = text.trim();

    // Step A – Category
    const category = classifyCategory(complaint);

    // Step B – Priority
    const priority = detectPriority(complaint);

    // Step C – Harm detection
    const harmDetected = detectHarm(complaint);
    let risk, reason;

    if (harmDetected) {
      risk = "HIGH ⚠️";
      reason = "Sensitive safety-related content detected. This complaint has been flagged for immediate review by the appropriate authority.";
    } else if (priority === "High") {
      risk = "MEDIUM ⚡";
      reason = "Complaint contains urgent language indicating a time-sensitive issue requiring prompt attention.";
    } else {
      risk = "LOW ✅";
      reason = "Standard grievance submitted. Will be processed through the normal workflow.";
    }

    // Step D – LLM response
    let aiResponse;
    if (!process.env.GROQ_API_KEY) {
      // Fallback if no API key is set
      aiResponse = "Thank you for bringing this to our attention. Your complaint has been registered and the concerned department will be notified. We aim to resolve this within 7 working days.";
    } else {
      aiResponse = await generateLLMResponse(complaint);
    }

    // Return the Trust Layer output
    return res.json({
      category,
      priority,
      risk,
      reason,
      response: aiResponse,
    });

  } catch (error) {
    console.error("Error in /analyze:", error.message);

    // Handle Groq API errors gracefully
    if (error.status === 401) {
      return res.status(500).json({ error: "Invalid Groq API key. Check your .env file." });
    }
    if (error.status === 429) {
      return res.status(429).json({ error: "Groq API rate limit reached. Please try again shortly." });
    }

    return res.status(500).json({ error: "An internal error occurred. Please try again." });
  }
});

// ── Start server ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅ SafeGov AI server running at http://localhost:${PORT}`);
  console.log(`   Open http://localhost:${PORT} in your browser.\n`);
  if (!process.env.GROQ_API_KEY) {
    console.warn("⚠️  GROQ_API_KEY not set in .env – LLM responses will use a static fallback.\n");
  }
});
