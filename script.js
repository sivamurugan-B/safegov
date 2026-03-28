// ============================================================
// SafeGov AI – script.js
// Handles UI interactions and communicates with backend
// ============================================================

// ── Category icons map ───────────────────────────────────────
const CATEGORY_ICONS = {
  Water:       "💧",
  Electricity: "⚡",
  Roads:       "🛣️",
  Sanitation:  "🗑️",
  Safety:      "🛡️",
  General:     "📋",
};

// ── Character counter ────────────────────────────────────────
const input = document.getElementById("complaintInput");
const charCount = document.getElementById("charCount");
const MAX_CHARS = 1000;

input.addEventListener("input", () => {
  const len = input.value.length;
  charCount.textContent = `${len} / ${MAX_CHARS}`;

  // Warn when approaching the limit
  if (len >= MAX_CHARS) {
    charCount.style.color = "#f85149";
    input.value = input.value.slice(0, MAX_CHARS); // hard cap
  } else if (len >= MAX_CHARS * 0.85) {
    charCount.style.color = "#d29922";
  } else {
    charCount.style.color = "";
  }
});

// ── Main function: Analyse Complaint ────────────────────────
async function analyzeComplaint() {
  const complaintText = input.value.trim();

  // Basic client-side validation
  if (!complaintText) {
    showError("Please enter a complaint before clicking Analyse.");
    return;
  }
  if (complaintText.length < 10) {
    showError("Your complaint is too short. Please provide more detail.");
    return;
  }

  // Hide any previous results / errors
  hideResults();
  hideError();

  // Show loading state
  setLoading(true);

  try {
    // Call backend API
    const response = await fetch("/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: complaintText }),
    });

    const data = await response.json();

    // Handle server-side errors returned as JSON
    if (!response.ok || data.error) {
      throw new Error(data.error || `Server error: ${response.status}`);
    }

    // Display results
    displayResults(data);

  } catch (err) {
    console.error("Fetch error:", err);
    showError(err.message || "Could not connect to the server. Make sure the backend is running.");
  } finally {
    // Always remove loading state
    setLoading(false);
  }
}

// ── Display Results ──────────────────────────────────────────
function displayResults(data) {
  const { category, priority, risk, reason, response } = data;

  // Category
  document.getElementById("resCategory").textContent = category;
  document.getElementById("resCategoryIcon").textContent = CATEGORY_ICONS[category] || "📋";

  // Priority with colour coding
  const priorityEl = document.getElementById("resPriority");
  priorityEl.textContent = priority;
  priorityEl.className = "metric-value"; // reset
  if (priority === "High")   priorityEl.classList.add("priority-high");
  if (priority === "Medium") priorityEl.classList.add("priority-med");
  if (priority === "Low")    priorityEl.classList.add("priority-low");

  // Risk level with background colour on the card
  document.getElementById("resRisk").textContent = risk;
  const riskCard = document.getElementById("riskCard");
  riskCard.className = "metric-card"; // reset
  if (risk.includes("HIGH"))   riskCard.classList.add("risk-high");
  else if (risk.includes("MEDIUM")) riskCard.classList.add("risk-med");
  else                          riskCard.classList.add("risk-low");

  // Reason and AI response
  document.getElementById("resReason").textContent   = reason;
  document.getElementById("resResponse").textContent = response;

  // Show results section with a smooth reveal
  const section = document.getElementById("resultsSection");
  section.style.display = "block";
  // Trigger reflow for CSS transition (if you add one later)
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ── Helper: loading state ────────────────────────────────────
function setLoading(isLoading) {
  const btn     = document.getElementById("analyzeBtn");
  const btnText = document.getElementById("btnText");
  const spinner = document.getElementById("btnSpinner");
  const loadSec = document.getElementById("loadingSection");

  btn.disabled          = isLoading;
  btnText.textContent   = isLoading ? "Analyzing…" : "Analyze Complaint";
  spinner.style.display = isLoading ? "inline-block" : "none";
  loadSec.style.display = isLoading ? "flex" : "none";
}

// ── Helper: show error ───────────────────────────────────────
function showError(message) {
  const errSec  = document.getElementById("errorSection");
  const errText = document.getElementById("errorText");
  errText.textContent   = message;
  errSec.style.display  = "flex";
  // Scroll to error
  errSec.scrollIntoView({ behavior: "smooth", block: "center" });
}

// ── Helper: hide error ───────────────────────────────────────
function hideError() {
  document.getElementById("errorSection").style.display = "none";
}

// ── Helper: hide results ─────────────────────────────────────
function hideResults() {
  document.getElementById("resultsSection").style.display = "none";
}

// ── Reset form ───────────────────────────────────────────────
function resetForm() {
  input.value = "";
  charCount.textContent = "0 / 1000";
  charCount.style.color = "";
  hideResults();
  hideError();
  // Scroll back to the input
  input.scrollIntoView({ behavior: "smooth", block: "center" });
  input.focus();
}

// ── Allow Ctrl+Enter / Cmd+Enter to submit ───────────────────
input.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    analyzeComplaint();
  }
});
