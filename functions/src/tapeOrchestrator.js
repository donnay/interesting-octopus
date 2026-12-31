const crypto = require("node:crypto");
const { TAPE_CARTRIDGES, getTapeCartridge, createInitialTapeSession, resolveTapeTurn, buildCompactSnapshot, computeGeminiCostUsd } = require("../generated/tapeEngineBundle.cjs");
const { DRAFT_TAPE_CARTRIDGES, findDraftTapeRecord } = require("./draftTapeCartridges");

const BUILTIN_TAPE_ALIASES = {
  "tape-01": "tape_01_sedna",
  tape_01_sedna: "tape_01_sedna",
  "tape-01-sedna": "tape_01_sedna",
  "tape-02": "tape_02_rose",
  tape_02_rose: "tape_02_rose",
  "tape-02-rose": "tape_02_rose"
};

const VALID_FEEDBACK_RATINGS = new Set(["loved", "okay", "rough"]);
const VALID_FEEDBACK_PLACEMENTS = new Set(["act3_obituary", "side_a_console", "unlock_page"]);
const VALID_FEEDBACK_REASONS = new Set([
  "cliffhanger",
  "too_hard",
  "confusing",
  "bug",
  "price",
  "want_more_tapes"
]);
const VALID_FUNNEL_SOURCES = new Set([
  "command_deck",
  "shelf_header",
  "shelf_card",
  "plans",
  "direct"
]);
const FEEDBACK_RATE_LIMIT_PER_HOUR = 5;

const PREFERRED_CREW_ORDER = ["krane", "eebek", "fenbin", "human"];

function getCrewSlots(session) {
  const keys = Object.keys(session?.crew || {});
  const ordered = PREFERRED_CREW_ORDER.filter((s) => keys.includes(s));
  for (const k of keys) {
    if (!ordered.includes(k)) ordered.push(k);
  }
  return ordered;
}

function getFunnelDateKeys(now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return {
    monthKey: `tapeFunnel_${yyyy}-${mm}`,
    dayKey: `tapeFunnel_${yyyy}-${mm}-${dd}`
  };
}

function getFeedbackDateKeys(now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return {
    monthKey: `tapeFeedback_${yyyy}-${mm}`,
    dayKey: `tapeFeedback_${yyyy}-${mm}-${dd}`
  };
}

function hashShortKey(raw, salt = "") {
  return crypto
    .createHash("sha256")
    .update(`${salt}:${String(raw || "anon")}`)
    .digest("hex")
    .slice(0, 16);
}

const ANONYMOUS_FREE_TURN_CAP_24H = 20;
const ANONYMOUS_TTL_MS = 24 * 60 * 60 * 1000;
const REGISTERED_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MOTHER_MODEL = "gemini-3-flash-preview";
const STUNT_PARSER_MODEL = "gemini-3.5-flash-lite";

function isEngineStaffDecoded(decoded) {
  if (!decoded || decoded.email_verified !== true || typeof decoded.email !== "string") return false;
  const email = decoded.email.trim().toLowerCase();
  return email.endsWith("@theengine.com") || email === "kevindclarke@gmail.com";
}

function escapeXml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDateKeys(now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return {
    monthKey: `tapeUsage_${yyyy}-${mm}`,
    dayKey: `tapeUsage_${yyyy}-${mm}-${dd}`
  };
}

async function fetchGcpAccessToken(fetchFn = fetch) {
  const res = await fetchFn(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    { headers: { "Metadata-Flavor": "Google" } }
  );
  if (!res.ok) {
    throw new Error(`Metadata token unavailable (${res.status})`);
  }
  const data = await res.json();
  return data.access_token;
}

async function callGeminiMother({
  systemInstruction,
  userPrompt,
  byokApiKey = "",
  model = MOTHER_MODEL,
  projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "genesisrpg-site",
  fetchFn = fetch,
  getAccessToken = fetchGcpAccessToken
}) {
  const requestBody = {
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    },
    contents: [
      {
        role: "user",
        parts: [{ text: userPrompt }]
      }
    ],
    generationConfig: {
      temperature: 0.75,
      maxOutputTokens: 2048,
      responseMimeType: "application/json",
      thinkingConfig: {
        thinkingLevel: "MINIMAL"
      }
    }
  };

  let url;
  const headers = { "Content-Type": "application/json" };

  const targetModel = String(model || MOTHER_MODEL).trim() || MOTHER_MODEL;
  if (byokApiKey && byokApiKey.trim().length > 10) {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${encodeURIComponent(
      byokApiKey.trim()
    )}`;
  } else {
    const token = await getAccessToken(fetchFn);
    url = `https://aiplatform.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/locations/global/publishers/google/models/${targetModel}:generateContent`;
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetchFn(url, {
    method: "POST",
    headers,
    body: JSON.stringify(requestBody)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini MOTHER HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const rawText = String(json?.candidates?.[0]?.content?.parts?.[0]?.text || "{}")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const usage = json?.usageMetadata || {};
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // Never leak raw truncated JSON text into the CRT feed; trigger clean fallback
    parsed = {};
  }

  return {
    parsed,
    usage: {
      promptTokenCount: Number(usage.promptTokenCount) || 0,
      cachedContentTokenCount: Number(usage.cachedContentTokenCount) || 0,
      candidatesTokenCount: Number(usage.candidatesTokenCount) || 0
    }
  };
}

function buildFallbackNarration(resolution, updatedSession, cartridge) {
  const node = cartridge.nodes[updatedSession.currentNodeId];
  const hitClause = resolution.incomingHit
    ? ` ${resolution.incomingHit.zoneLabel} takes a hit: ${resolution.incomingHit.effectText}`
    : "";
  const outcomeText =
    resolution.outcome === "CRIT_TRIUMPH"
      ? `${resolution.actorLabel} executes the maneuver with cold 1988 precision (doubles ${resolution.finalRoll} <= ${resolution.effectiveTarget}%). Systems surge green across the bulkhead.`
      : resolution.outcome === "PASS"
      ? `${resolution.actorLabel} clears the check (${resolution.finalRoll} <= ${resolution.effectiveTarget}%). Relays clack shut in the dark hull as the crew presses forward.`
      : `${resolution.actorLabel} misses the mark (${resolution.finalRoll} > ${resolution.effectiveTarget}%). Sparks shower across the deckplates and O₂ valves hiss.${hitClause}`;

  return {
    narration: `${outcomeText} Current zone: ${node?.locationLabel || updatedSession.currentNodeId}. O₂ remaining: ${updatedSession.oxygenRemaining}/${updatedSession.maxOxygenTicks}.`,
    ambientCue: resolution.incomingHit ? "ALARM" : resolution.outcome === "FAIL" ? "STATIC" : "DRONE",
    suggestedActions: (node?.defaultActions || []).slice(0, 3)
  };
}

function renderObituarySvg(session, cartridge) {
  const statusLabel =
    session.status === "VICTORY"
      ? "MISSION COMPLETE // HOSTAGES RESCUED"
      : session.status === "SURVIVED"
      ? "BLACK BOX RECOVERED // DELTA-WARP ESCAPE"
      : session.status === "LOST"
      ? "SIGNAL LOST // CREW OBITUARY"
      : `IN PROGRESS // ACT ${session.currentAct}`;

  const crewSlots = getCrewSlots(session);
  const crewRows = crewSlots
    .map((slot, idx) => {
      const c = session.crew?.[slot];
      if (!c) return "";
      const injured = Object.entries(c.limbs || {})
        .filter(([, st]) => st !== "OK")
        .map(([z, st]) => `${z.toUpperCase()}:${st}`)
        .join(", ");
      const status = c.isDown ? "DOWN / KIA" : injured || "NOMINAL";
      const y = 265 + idx * 54;
      const color = c.isDown ? "#ef4444" : injured ? "#f59e0b" : "#34d399";
      return `
        <rect x="64" y="${y - 28}" width="1072" height="42" rx="4" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
        <text x="84" y="${y}" fill="#fbbf24" font-family="monospace" font-size="18" font-weight="bold">${escapeXml(c.callsign)} (${escapeXml(c.species)})</text>
        <text x="560" y="${y}" fill="${color}" font-family="monospace" font-size="17">${escapeXml(status.slice(0, 44))}</text>
      `;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#070b14"/>
  <rect x="28" y="28" width="1144" height="574" rx="8" fill="#0b1120" stroke="#f59e0b" stroke-width="2.5"/>
  <rect x="44" y="44" width="1112" height="64" fill="#172033"/>
  <text x="64" y="84" fill="#fbbf24" font-family="monospace" font-size="26" font-weight="bold">++ POLY SOLAR FOUNDATION // ${escapeXml(cartridge.code)}: ${escapeXml(cartridge.title)} ++</text>
  <text x="64" y="150" fill="#38bdf8" font-family="monospace" font-size="24" font-weight="bold">${escapeXml(statusLabel)}</text>
  <text x="64" y="188" fill="#94a3b8" font-family="monospace" font-size="18">SHIP CODE: ${escapeXml(session.shipJoinCode || "ICRS")}   |   TURNS: ${Number(session.turnNumber) || 0}   |   O₂ REMAINING: ${Number(session.oxygenRemaining) || 0}/${Number(session.maxOxygenTicks) || 24}   |   theEngine 1:100sd ZERO-FUDGE</text>
  <line x1="64" y1="210" x2="1136" y2="210" stroke="#334155" stroke-width="1.5" stroke-dasharray="6 4"/>
  ${crewRows}
  <line x1="64" y1="505" x2="1136" y2="505" stroke="#334155" stroke-width="1.5"/>
  <text x="64" y="548" fill="#e2e8f0" font-family="monospace" font-size="20" font-weight="bold">PLAY THIS 1988 HARD SCI-FI TAPE SOLO OR CO-OP AT GENESISRPG.COM/TAPES</text>
  <text x="64" y="576" fill="#64748b" font-family="monospace" font-size="15">Deterministic 1:100sd &amp; 1:10sd Limb Trauma by theEngine // Est. Calgary 1988</text>
</svg>`;
}

function createTapeOrchestratorHandlers({
  admin,
  sendServerGa4Event = async () => {},
  callMotherFn = callGeminiMother,
  nowFn = () => new Date()
}) {
  async function verifyBearerUser(req) {
    const authHeader = String(req.headers?.authorization || "");
    if (!authHeader.startsWith("Bearer ")) {
      return null;
    }
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    try {
      return await admin.auth().verifyIdToken(token);
    } catch {
      return null;
    }
  }

  async function recordTapeUsageMetrics({
    db,
    isByok,
    usage,
    costUsd,
    isNewSession = false,
    isSideBUnlock = false
  }) {
    const FieldValue = admin.firestore.FieldValue;
    const now = nowFn();
    const { monthKey, dayKey } = getDateKeys(now);
    const inc = (n) => FieldValue.increment(n);

    const payload = {
      updatedAt: now.toISOString(),
      totalTurns: inc(isNewSession || isSideBUnlock ? 0 : 1),
      hostedTurns: inc(isNewSession || isSideBUnlock ? 0 : isByok ? 0 : 1),
      byokTurns: inc(isNewSession || isSideBUnlock ? 0 : isByok ? 1 : 0),
      sessionsCreated: inc(isNewSession ? 1 : 0),
      sideBUnlocks: inc(isSideBUnlock ? 1 : 0),
      promptTokens: inc(isByok ? 0 : usage?.promptTokenCount || 0),
      cachedTokens: inc(isByok ? 0 : usage?.cachedContentTokenCount || 0),
      outputTokens: inc(isByok ? 0 : usage?.candidatesTokenCount || 0),
      estimatedCostUsd: inc(isByok ? 0 : costUsd || 0)
    };

    await Promise.all([
      db.collection("adminMetrics").doc(monthKey).set({ bucket: monthKey, ...payload }, { merge: true }),
      db.collection("adminMetrics").doc(dayKey).set({ bucket: dayKey, ...payload }, { merge: true })
    ]);
  }

  async function recordFunnelMetric({ db, fieldDeltas }) {
    const FieldValue = admin.firestore.FieldValue;
    const now = nowFn();
    const { monthKey, dayKey } = getFunnelDateKeys(now);
    const payload = { updatedAt: now.toISOString() };
    for (const [key, delta] of Object.entries(fieldDeltas || {})) {
      if (Number(delta)) {
        payload[key] = FieldValue.increment(Number(delta));
      }
    }
    await Promise.all([
      db.collection("adminMetrics").doc(monthKey).set({ bucket: monthKey, ...payload }, { merge: true }),
      db.collection("adminMetrics").doc(dayKey).set({ bucket: dayKey, ...payload }, { merge: true })
    ]);
  }

  async function recordFeedbackRollup({ db, rating, reasonTag }) {
    const FieldValue = admin.firestore.FieldValue;
    const now = nowFn();
    const { monthKey, dayKey } = getFeedbackDateKeys(now);
    const payload = {
      updatedAt: now.toISOString(),
      totalCount: FieldValue.increment(1),
      [`${rating}Count`]: FieldValue.increment(1),
      ...(reasonTag ? { [`reason_${reasonTag}`]: FieldValue.increment(1) } : {})
    };
    await Promise.all([
      db.collection("adminMetrics").doc(monthKey).set({ bucket: monthKey, ...payload }, { merge: true }),
      db.collection("adminMetrics").doc(dayKey).set({ bucket: dayKey, ...payload }, { merge: true })
    ]);
  }

  async function resolveTapeCartridge(db, tapeIdOrSlug, decodedUser = null) {
    const raw = String(tapeIdOrSlug || "tape_01_sedna").trim();
    const lower = raw.toLowerCase();
    const builtinKey = BUILTIN_TAPE_ALIASES[lower] || (TAPE_CARTRIDGES && TAPE_CARTRIDGES[raw] ? raw : null);
    if (builtinKey) {
      return {
        cartridge: getTapeCartridge(builtinKey),
        isCustom: false
      };
    }

    const candidates = Array.from(
      new Set([lower, lower.replace(/_/g, "-"), lower.replace(/-/g, "_")])
    );
    let docSnap = null;
    for (const candidate of candidates) {
      const snap = await db.collection("tapes_catalog").doc(candidate).get();
      if (snap.exists) {
        docSnap = snap;
        break;
      }
    }

    let data = null;
    let resolvedDocId = lower;
    if (docSnap && docSnap.exists) {
      data = docSnap.data() || {};
      resolvedDocId = docSnap.id;
    } else {
      const draftEntry = findDraftTapeRecord(raw);
      if (draftEntry) {
        data = draftEntry;
        resolvedDocId = draftEntry.id;
      }
    }

    if (!data) {
      return { error: `Digital Tape "${raw}" was not found.`, status: 404 };
    }

    const vis = data.visibility || "draft";
    const isStaff = isEngineStaffDecoded(decodedUser);
    const isOwner = Boolean(decodedUser?.uid && data.ownerUid && decodedUser.uid === data.ownerUid);

    if (vis !== "published" && !isStaff && !isOwner) {
      return { error: "This custom Digital Tape is private or still in draft.", status: 403 };
    }

    const cart = data.tapeCartridge;
    if (!cart || typeof cart !== "object" || !cart.nodes || !cart.initialNodeId) {
      return { error: `Custom Digital Tape "${raw}" has an incomplete cartridge definition.`, status: 500 };
    }

    const isOfficialArchive = Boolean(data.isOfficialArchive);
    return {
      cartridge: {
        ...cart,
        tapeId: cart.tapeId || resolvedDocId,
        slug: data.tapeSlug || resolvedDocId
      },
      isCustom: !isOfficialArchive,
      isOfficialArchive,
      meta: {
        slug: data.tapeSlug || resolvedDocId,
        visibility: vis,
        ownerUid: data.ownerUid || null
      }
    };
  }

  async function hasSolarUplinkEntitlement(db, uid, isAnonymous) {
    if (!uid || isAnonymous) return false;
    const entSnap = await db.collection("tapeEntitlements").doc(uid).get();
    const ent = entSnap.exists ? entSnap.data() : null;
    return Boolean(ent && ent.active === true && ent.allTapesUnlocked === true);
  }

  async function handleRequest(req, res) {
    // Allow same-origin & genesisrpg.com calls
    res.set("Access-Control-Allow-Origin", req.headers?.origin || "https://genesisrpg.com");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Genesis-Gemini-Key");
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    const rawPath = String(req.path || req.url || "/").split("?")[0];
    const db = admin.firestore();

    try {
      // 1. Public Social Share Image (SVG 1200x630 Dot-Matrix Obituary Card)
      const imgMatch = rawPath.match(/\/(?:api\/tape\/)?(?:share\/tape-image|share-image)\/([^/]+)/);
      if (req.method === "GET" && imgMatch) {
        const sessionId = imgMatch[1];
        const snap = await db.collection("tapeSessions").doc(sessionId).get();
        if (!snap.exists) {
          res.status(404).send("Tape session not found");
          return;
        }
        const session = snap.data();
        const cartridge = getTapeCartridge(session.tapeId);
        const svg = renderObituarySvg(session, cartridge);
        res.set("Content-Type", "image/svg+xml; charset=utf-8");
        res.set("Cache-Control", "public, max-age=300");
        res.status(200).send(svg);
        return;
      }

      // 2. Public Social Share OG/Twitter Meta + Full 1988 Tape Session Log Page
      const metaMatch = rawPath.match(/\/(?:api\/tape\/)?(?:share\/tape|share-meta)\/([^/]+)/);
      if (req.method === "GET" && metaMatch) {
        const sessionId = metaMatch[1];
        const snap = await db.collection("tapeSessions").doc(sessionId).get();
        const session = snap.exists ? snap.data() : null;
        const cartridge = getTapeCartridge(session?.tapeId || "tape_01_sedna");
        const outcomeLabel =
          session?.status === "VICTORY"
            ? "RESCUED THE HOSTAGES"
            : session?.status === "SURVIVED"
              ? "ESCAPED WITH THE BLACK BOX"
              : session?.status === "LOST"
                ? "SIGNAL LOST — CREW OBITUARY"
                : session
                  ? `ACT ${session.currentAct || 1} IN PROGRESS`
                  : "MISSION ARCHIVE";
        const title = session
          ? `Ship ${session.shipJoinCode} ${outcomeLabel} — ${cartridge.code}: ${cartridge.title}`
          : `${cartridge.code}: ${cartridge.title} — Genesis RPG Digital Tape`;
        const desc = session
          ? `Ship ${session.shipJoinCode} • ${session.turnNumber || 0} turns • O₂ ${session.oxygenRemaining ?? 0}/${session.maxOxygenTicks ?? 24} • Deterministic 1:100sd & 1:10sd limb trauma by theEngine.`
          : "Play 1988 hard sci-fi Digital Tapes solo or 4-player Co-op at genesisrpg.com/tapes.";
        const svgCardUrl = `https://genesisrpg.com/share/tape-image/${encodeURIComponent(sessionId)}`;
        const ogRasterImgUrl = "https://genesisrpg.com/images/og-image.jpg";
        const tapeSlug = cartridge.slug || (cartridge.tapeId === "tape_02_rose" ? "tape-02" : "tape-01");
        const playUrl = `https://genesisrpg.com/tapes/${tapeSlug}`;

        const historyRows = Array.isArray(session?.recentHistory)
          ? session.recentHistory
              .map((entry) => {
                const badgeColor =
                  entry.outcome === "FAIL"
                    ? "#f87171"
                    : entry.outcome === "PASS" || entry.outcome === "CRIT_TRIUMPH"
                      ? "#34d399"
                      : "#38bdf8";
                return `<article style="border:1px solid #1e293b;background:#0b1120;border-radius:10px;padding:14px 16px;margin-bottom:12px;">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;margin-bottom:8px;">
    <strong style="color:#fbbf24;">TURN ${escapeXml(entry.turn)} &bull; ${escapeXml(entry.actorLabel || "CREW")} &mdash; ${escapeXml(entry.actionLabel || "")}</strong>
    <span style="color:${badgeColor};font-weight:700;">${escapeXml(entry.telemetrySummary || "")}</span>
  </div>
  <p style="margin:0;color:#fef3c7;font-size:13px;line-height:1.6;white-space:pre-line;">${escapeXml(entry.motherNarration || "")}</p>
</article>`;
              })
              .join("")
          : "";

        const bodyContent = session
          ? `<div style="margin-bottom:20px;border-radius:12px;overflow:hidden;border:1px solid #334155;background:#f4f6ee;">
  <img src="${escapeXml(svgCardUrl)}" alt="${escapeXml(title)}" style="width:100%;height:auto;display:block;"/>
</div>
<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px;">
  <a href="${escapeXml(playUrl)}" style="display:inline-block;padding:11px 18px;border-radius:10px;background:#f59e0b;color:#020617;font-weight:700;text-decoration:none;font-size:13px;">&#9654; Play Tape 01 Free (Solo or Co-op)</a>
  <a href="https://genesisrpg.com/tapes" style="display:inline-block;padding:11px 18px;border-radius:10px;border:1px solid #38bdf8;color:#38bdf8;font-weight:700;text-decoration:none;font-size:13px;">Browse Digital Tapes</a>
</div>
<h2 style="font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#38bdf8;margin:0 0 12px 0;">MOTHER OS v3.88 // MISSION LOG (${session.recentHistory?.length || 0} ENTRIES)</h2>
${historyRows || '<p style="color:#94a3b8;font-size:13px;">No turn narration entries recorded for this tape.</p>'}`
          : `<div style="border:1px solid #334155;background:#0b1120;border-radius:12px;padding:24px;text-align:center;">
  <p style="color:#fbbf24;font-weight:700;margin-top:0;">TAPE ARCHIVE NOT FOUND OR EXPIRED</p>
  <p style="color:#94a3b8;font-size:13px;">Launch a fresh 1988 hard sci-fi mission aboard the E.S. Icarus:</p>
  <a href="${escapeXml(playUrl)}" style="display:inline-block;margin-top:8px;padding:11px 18px;border-radius:10px;background:#f59e0b;color:#020617;font-weight:700;text-decoration:none;font-size:13px;">&#9654; Launch Tape 01: Dead Signal at Sedna</a>
</div>`;

        const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${escapeXml(title)}</title>
<meta name="description" content="${escapeXml(desc)}"/>
<meta property="og:type" content="website"/>
<meta property="og:site_name" content="Genesis RPG — theEngine"/>
<meta property="og:title" content="${escapeXml(title)}"/>
<meta property="og:description" content="${escapeXml(desc)}"/>
<meta property="og:image" content="${escapeXml(ogRasterImgUrl)}"/>
<meta property="og:image:secure_url" content="${escapeXml(ogRasterImgUrl)}"/>
<meta property="og:image:type" content="image/jpeg"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="${escapeXml(title)}"/>
<meta property="og:url" content="https://genesisrpg.com/share/tape/${encodeURIComponent(sessionId)}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${escapeXml(title)}"/>
<meta name="twitter:description" content="${escapeXml(desc)}"/>
<meta name="twitter:image" content="${escapeXml(ogRasterImgUrl)}"/>
<meta name="twitter:image:alt" content="${escapeXml(title)}"/>
</head><body style="margin:0;background:#070b14;color:#fef3c7;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">
<main style="max-width:820px;margin:0 auto;padding:24px 16px 48px;">
  <header style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-bottom:16px;margin-bottom:20px;border-bottom:1px solid #1e293b;">
    <a href="https://genesisrpg.com/" style="color:#fbbf24;text-decoration:none;font-weight:700;font-size:13px;">&larr; GENESIS RPG // theEngine</a>
    <span style="color:#94a3b8;font-size:11px;">1988 DIGITAL TAPE ARCHIVE</span>
  </header>
  ${bodyContent}
</main>
</body></html>`;
        res.set("Content-Type", "text/html; charset=utf-8");
        res.set("Cache-Control", "public, max-age=120");
        res.status(200).send(html);
        return;
      }

      // 2b. GET /api/tape/catalog — List built-in + published (and staff/owner-visible) custom Digital Tapes
      if (req.method === "GET" && rawPath.endsWith("/catalog")) {
        const optionalDecoded = await verifyBearerUser(req);
        const isStaff = isEngineStaffDecoded(optionalDecoded);
        const builtIn = getTapeCartridge("tape_01_sedna");
        const builtInTwo = getTapeCartridge("tape_02_rose");
        const catalog = [
          {
            slug: "tape-01",
            tapeId: builtIn.tapeId,
            code: builtIn.code,
            title: builtIn.title,
            subtitle: builtIn.subtitle,
            summary:
              "Drop out of Delta-Warp aboard E.S. Icarus, investigate L.C.M.S. Condor, board E.S. Racine under a 24-tick O₂ clock, and extract the black box.",
            image: "/images/tapes/tape-01-act1-bridge-sos.webp",
            maxOxygenTicks: builtIn.maxOxygenTicks,
            maxTurns: builtIn.maxTurns,
            isOfficialBuiltIn: true,
            isFreeFullTape: Boolean(builtIn.isFreeFullTape),
            visibility: "published"
          },
          {
            slug: "tape-02",
            tapeId: builtInTwo.tapeId,
            code: builtInTwo.code,
            title: builtInTwo.title,
            subtitle: builtInTwo.subtitle,
            summary:
              "Infiltrate the spinning luxury star-liner M.V. Golden Borealis, swap the carnivorous Andromedian Rose in the Zero-G Arboretum Vault, and escape Berth #7 before rage-spores trigger quarantine.",
            image: "/images/tapes/tape-02-act1-promenade-gala.webp",
            maxOxygenTicks: builtInTwo.maxOxygenTicks,
            maxTurns: builtInTwo.maxTurns,
            isOfficialBuiltIn: true,
            isFreeFullTape: Boolean(builtInTwo.isFreeFullTape),
            visibility: "published"
          }
        ];

        const seenSlugs = new Set(["tape-01", "tape-02"]);
        try {
          const snap = await db.collection("tapes_catalog").limit(50).get();
          snap.forEach((doc) => {
            const d = doc.data() || {};
            const slug = d.tapeSlug || doc.id;
            seenSlugs.add(slug);
            const vis = d.visibility || "draft";
            const isOwner = Boolean(optionalDecoded?.uid && d.ownerUid === optionalDecoded.uid);
            if (vis === "published" || isStaff || isOwner) {
              const c = d.tapeCartridge || {};
              catalog.push({
                slug,
                tapeId: c.tapeId || doc.id,
                code: c.code || "CUSTOM TAPE",
                title: d.title || c.title || doc.id,
                subtitle: d.subtitle || c.subtitle || "Custom Community Digital Tape",
                summary: d.summary || c.openingNarration || "",
                image: d.image || "/images/ESIcarus.webp",
                maxOxygenTicks: c.maxOxygenTicks || 24,
                maxTurns: c.maxTurns || 60,
                isOfficialBuiltIn: Boolean(d.isOfficialArchive),
                isCommunity: !d.isOfficialArchive,
                visibility: vis,
                ownerUid: d.ownerUid || null,
                ownerName: d.ownerName || (d.ownerEmail ? String(d.ownerEmail).split("@")[0] : null)
              });
            }
          });
        } catch (catalogErr) {
          console.warn("Unable to read tapes_catalog:", catalogErr?.message || catalogErr);
        }

        // Include repo-backed Foundation Archive cartridges (published for all visitors; drafts staff-only)
        Object.values(DRAFT_TAPE_CARTRIDGES).forEach((d) => {
          const slug = d.tapeSlug || d.id;
          if (seenSlugs.has(slug)) return;
          const vis = d.visibility || "draft";
          if (vis !== "published" && !isStaff) return;
          const c = d.tapeCartridge || {};
          catalog.push({
            slug,
            tapeId: c.tapeId || slug,
            code: c.code || "ARCHIVE TAPE",
            title: d.title || c.title || slug,
            subtitle: d.subtitle || c.subtitle || "",
            summary: d.summary || c.openingNarration || "",
            image: d.image || "/images/ESIcarus.webp",
            maxOxygenTicks: c.maxOxygenTicks || 24,
            maxTurns: c.maxTurns || 60,
            isOfficialBuiltIn: Boolean(d.isOfficialArchive),
            isCommunity: !d.isOfficialArchive,
            visibility: vis,
            ownerUid: d.ownerUid || null
          });
        });

        res.status(200).json({ tapes: catalog });
        return;
      }

      // 2c. POST /api/tape/event — Lightweight server-side funnel beacon (works without login for ad-blocker resilience)
      if (req.method === "POST" && rawPath.endsWith("/event")) {
        const eventBody = req.body && typeof req.body === "object" ? req.body : {};
        const eventName = String(eventBody.event || "").trim().toLowerCase();
        if (eventName !== "paywall_view") {
          res.status(400).json({ error: "Unsupported funnel event." });
          return;
        }
        const rawSource = String(eventBody.source || "direct").trim().toLowerCase();
        const source = VALID_FUNNEL_SOURCES.has(rawSource) ? rawSource : "direct";
        await recordFunnelMetric({
          db,
          fieldDeltas: {
            paywallViews: 1,
            [`source_${source}`]: 1
          }
        });
        res.status(200).json({ ok: true, source });
        return;
      }

      // 2d. POST /api/tape/feedback — Zero-PII post-Tape / Side-A / unlock feedback (no login required)
      if (req.method === "POST" && rawPath.endsWith("/feedback")) {
        const fbBody = req.body && typeof req.body === "object" ? req.body : {};
        const rating = String(fbBody.rating || "").trim().toLowerCase();
        const placement = String(fbBody.placement || "").trim().toLowerCase();
        const rawReason = fbBody.reasonTag ? String(fbBody.reasonTag).trim().toLowerCase() : "";

        if (!VALID_FEEDBACK_RATINGS.has(rating)) {
          res.status(400).json({ error: "Invalid rating. Choose loved, okay, or rough." });
          return;
        }
        if (!VALID_FEEDBACK_PLACEMENTS.has(placement)) {
          res.status(400).json({ error: "Invalid placement." });
          return;
        }
        if (rawReason && !VALID_FEEDBACK_REASONS.has(rawReason)) {
          res.status(400).json({ error: "Invalid reasonTag." });
          return;
        }

        const tapeId = String(fbBody.tapeId || "tape_01_sedna")
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 64) || "tape_01_sedna";
        const sessionId = fbBody.sessionId
          ? String(fbBody.sessionId).trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80)
          : "";
        const comment = fbBody.comment
          ? String(fbBody.comment).trim().slice(0, 500)
          : "";

        const optionalDecoded = await verifyBearerUser(req);
        const rawActorKey =
          optionalDecoded?.uid ||
          sessionId ||
          String(req.headers?.["x-forwarded-for"] || "anon").split(",")[0].trim();
        const now = nowFn();
        const hourBucket = now.toISOString().slice(0, 13); // YYYY-MM-DDTHH
        const rateHash = hashShortKey(rawActorKey, hourBucket);
        const limitRef = db.collection("tapeFeedbackLimits").doc(rateHash);
        const limitSnap = await limitRef.get();
        const currentCount = limitSnap.exists ? Number(limitSnap.data()?.count) || 0 : 0;

        if (currentCount >= FEEDBACK_RATE_LIMIT_PER_HOUR) {
          res.status(429).json({ error: "Feedback rate limit reached. Please try again later." });
          return;
        }

        const feedbackId = `fb_${now.getTime()}_${crypto.randomBytes(4).toString("hex")}`;
        const uidHash = optionalDecoded?.uid ? hashShortKey(optionalDecoded.uid, "tape_fb") : null;
        const record = {
          feedbackId,
          tapeId,
          sessionId: sessionId || null,
          placement,
          rating,
          reasonTag: rawReason || null,
          comment: comment || null,
          isAnonymous: optionalDecoded ? optionalDecoded.firebase?.sign_in_provider === "anonymous" : null,
          uidHash,
          createdAtIso: now.toISOString()
        };

        await Promise.all([
          db.collection("tapeFeedback").doc(feedbackId).set(record),
          limitRef.set(
            {
              hourBucket,
              count: currentCount + 1,
              updatedAtIso: now.toISOString()
            },
            { merge: true }
          ),
          recordFeedbackRollup({ db, rating, reasonTag: rawReason || "" })
        ]);

        res.status(201).json({ ok: true, feedbackId });
        return;
      }

      // All POST endpoints require Firebase Auth Bearer Token (Anonymous or Registered)
      const decoded = await verifyBearerUser(req);
      if (!decoded?.uid) {
        res.status(401).json({ error: "Authentication required (Bearer ID token missing or invalid)." });
        return;
      }
      const uid = decoded.uid;
      const isAnonymous = decoded.firebase?.sign_in_provider === "anonymous";
      const body = req.body && typeof req.body === "object" ? req.body : {};

      // 3. POST /api/tape/session — Create new Digital Tape session
      if (req.method === "POST" && rawPath.endsWith("/session")) {
        const tapeId = String(body.tapeId || "tape_01_sedna");
        const byokApiKey = String(req.headers?.["x-genesis-gemini-key"] || "").trim();
        const isByok = byokApiKey.length > 10;
        const resolved = await resolveTapeCartridge(db, tapeId, decoded);
        if (resolved.error) {
          res.status(resolved.status || 404).json({ error: resolved.error });
          return;
        }
        const { cartridge, isCustom } = resolved;
        const isStaff = isEngineStaffDecoded(decoded);
        const hasUplink = isCustom && !isStaff && !isByok ? await hasSolarUplinkEntitlement(db, uid, isAnonymous) : false;

        if (isCustom && !isStaff && !isByok && !hasUplink) {
          res.status(402).json({
            code: "CUSTOM_TAPE_REQUIRES_BYOK_OR_UPLINK",
            error:
              "Custom & Community Digital Tapes require your own BYOK Gemini API key (free) or an active Poly Solar Uplink subscription."
          });
          return;
        }

        const availableSlots = Object.keys(cartridge.crewTemplates || {});
        const hostSlot = availableSlots.includes(body.hostSlot) ? body.hostSlot : availableSlots[0] || "krane";
        const hostDisplayName = String(body.displayName || decoded.name || (isAnonymous ? "GUEST" : "COMMANDER")).slice(0, 24);
        const sessionId = `tape_${crypto.randomBytes(8).toString("hex")}`;
        const now = nowFn();

        const session = createInitialTapeSession({
          sessionId,
          cartridge,
          hostUid: uid,
          hostDisplayName,
          hostSlot,
          nowIso: now.toISOString()
        });

        // Custom tapes (already gated by BYOK/Uplink/Staff), BYOK runs, Staff, and free full tapes (Tape 01) unlock all acts automatically
        if (isCustom || isStaff || isByok || cartridge.isFreeFullTape) {
          session.isUnlockedSideB = true;
        } else if (!isAnonymous) {
          const entSnap = await db.collection("tapeEntitlements").doc(uid).get();
          const ent = entSnap.exists ? entSnap.data() : null;
          if (
            ent &&
            ent.active === true &&
            (ent.allTapesUnlocked === true ||
              (Array.isArray(ent.unlockedTapes) && ent.unlockedTapes.includes(cartridge.tapeId)))
          ) {
            session.isUnlockedSideB = true;
          }
        }

        const expiresAtMs = now.getTime() + (isAnonymous ? ANONYMOUS_TTL_MS : REGISTERED_TTL_MS);
        const docData = {
          ...session,
          isCustomTape: isCustom,
          isAnonymousHost: isAnonymous,
          expiresAtMs,
          expiresAtIso: new Date(expiresAtMs).toISOString()
        };

        await Promise.all([
          db.collection("tapeSessions").doc(sessionId).set(docData),
          db.collection("tapeJoinCodes").doc(session.shipJoinCode).set({
            sessionId,
            tapeId: cartridge.tapeId,
            hostUid: uid,
            expiresAtMs,
            createdAtIso: now.toISOString()
          })
        ]);

        await recordTapeUsageMetrics({ db, isByok: false, usage: {}, costUsd: 0, isNewSession: true });
        await sendServerGa4Event(req, "tape_session_created", {
          tape_id: cartridge.tapeId,
          is_anonymous: isAnonymous
        }).catch(() => {});

        res.status(200).json({ session: docData });
        return;
      }

      // 3b. POST /api/tape/preview — Preview 4-letter Co-op ship roster before claiming a specialist
      if (req.method === "POST" && rawPath.endsWith("/preview")) {
        const code = String(body.shipJoinCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length !== 4) {
          res.status(400).json({ error: "Enter a valid 4-character ship join code." });
          return;
        }
        const codeSnap = await db.collection("tapeJoinCodes").doc(code).get();
        if (!codeSnap.exists) {
          res.status(404).json({ error: `Ship code "${code}" not found or expired.` });
          return;
        }
        const { sessionId } = codeSnap.data();
        const sessionSnap = await db.collection("tapeSessions").doc(sessionId).get();
        if (!sessionSnap.exists) {
          res.status(404).json({ error: "Session no longer active." });
          return;
        }
        const session = sessionSnap.data();
        const slotOrder = getCrewSlots(session);
        const crewPreview = slotOrder
          .filter((s) => session.crew?.[s])
          .map((s) => {
            const m = session.crew[s];
            const isAvailable = m.controlledByUid === "aiPC";
            const isMe = m.controlledByUid === uid;
            return {
              slotId: s,
              species: m.species,
              role: m.role,
              callsign: m.callsign,
              portraitUrl: m.portraitUrl,
              alienEdgeName: m.alienEdgeName,
              alienEdgeSummary: m.alienEdgeSummary,
              isAvailable,
              isMe,
              playerDisplayName: isAvailable ? "OPEN (aiPC)" : m.playerDisplayName || "PLAYER"
            };
          });
        const existingSlot = crewPreview.find((m) => m.isMe)?.slotId || null;
        res.status(200).json({
          shipJoinCode: code,
          sessionId,
          tapeId: session.tapeId,
          currentAct: session.currentAct || 1,
          turnNumber: session.turnNumber || 0,
          existingSlot,
          crew: crewPreview
        });
        return;
      }

      // 4. POST /api/tape/join — Join 4-letter Co-op lobby with optional specialist choice
      if (req.method === "POST" && rawPath.endsWith("/join")) {
        const code = String(body.shipJoinCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length !== 4) {
          res.status(400).json({ error: "Enter a valid 4-character ship join code." });
          return;
        }
        const codeSnap = await db.collection("tapeJoinCodes").doc(code).get();
        if (!codeSnap.exists) {
          res.status(404).json({ error: `Ship code "${code}" not found or expired.` });
          return;
        }
        const { sessionId } = codeSnap.data();
        const sessionRef = db.collection("tapeSessions").doc(sessionId);
        const sessionSnap = await sessionRef.get();
        if (!sessionSnap.exists) {
          res.status(404).json({ error: "Session no longer active." });
          return;
        }

        const session = sessionSnap.data();
        const validSlots = Object.keys(session.crew || {});
        const preferredSlot = validSlots.includes(body.slotId) ? body.slotId : null;
        const displayName = String(body.displayName || decoded.name || "CREW").trim().slice(0, 24) || "CREW";

        const existingSlot = Object.keys(session.crew).find((s) => session.crew[s].controlledByUid === uid) || null;
        let assignedSlot = existingSlot;

        if (preferredSlot && session.crew[preferredSlot]) {
          const targetOwner = session.crew[preferredSlot].controlledByUid;
          if (targetOwner !== "aiPC" && targetOwner !== uid) {
            res.status(409).json({
              error: `${session.crew[preferredSlot].species} was just claimed by another player — please pick another open specialist.`,
              slotTaken: true
            });
            return;
          }
          assignedSlot = preferredSlot;
        } else if (!assignedSlot) {
          assignedSlot = Object.keys(session.crew).find((s) => session.crew[s].controlledByUid === "aiPC") || null;
        }

        if (!assignedSlot && !session.memberUids.includes(uid)) {
          res.status(409).json({ error: "All 4 crew slots on this ship are already claimed." });
          return;
        }

        const updatedMembers = session.memberUids.includes(uid) ? session.memberUids : [...session.memberUids, uid];
        const updatedCrew = { ...session.crew };
        // If switching from an existing slot to a newly chosen open slot, release the previous slot back to aiPC
        if (existingSlot && assignedSlot && existingSlot !== assignedSlot && updatedCrew[existingSlot]) {
          updatedCrew[existingSlot] = {
            ...updatedCrew[existingSlot],
            controlledByUid: "aiPC",
            playerDisplayName: "aiPC"
          };
        }
        if (assignedSlot) {
          updatedCrew[assignedSlot] = {
            ...updatedCrew[assignedSlot],
            controlledByUid: uid,
            playerDisplayName: displayName
          };
        }

        const updatedSession = {
          ...session,
          memberUids: updatedMembers,
          crew: updatedCrew,
          updatedAtIso: nowFn().toISOString()
        };

        await sessionRef.set(updatedSession, { merge: true });
        res.status(200).json({ session: updatedSession, assignedSlot });
        return;
      }

      // 5. POST /api/tape/unlock — Unlock Side B for entitled Stripe buyers or verified Engine Staff
      if (req.method === "POST" && rawPath.endsWith("/unlock")) {
        if (isAnonymous) {
          res.status(403).json({
            error: "Sign in with Google or Email to unlock Side B and save your Tape progress."
          });
          return;
        }
        const sessionId = String(body.sessionId || "");
        const nowIso = nowFn().toISOString();
        const isStaff = isEngineStaffDecoded(decoded);
        let sessRef = null;
        let sess = null;
        if (sessionId) {
          sessRef = db.collection("tapeSessions").doc(sessionId);
          const sessSnap = await sessRef.get();
          if (sessSnap.exists) {
            sess = sessSnap.data();
          }
        }
        const targetTapeId = String(sess?.tapeId || body.tapeId || "tape_01_sedna").trim();
        const targetCartridge = getTapeCartridge(targetTapeId);
        const entSnap = await db.collection("tapeEntitlements").doc(uid).get();
        const ent = entSnap.exists ? entSnap.data() : null;
        const hasPaidEntitlement =
          Boolean(ent && ent.active === true) &&
          (ent.allTapesUnlocked === true ||
            (Array.isArray(ent.unlockedTapes) && ent.unlockedTapes.includes(targetTapeId)));

        if (!isStaff && !hasPaidEntitlement) {
          res.status(402).json({
            error: `Active ${targetCartridge.code} unlock or Poly Solar Uplink Pass required. Complete Stripe Checkout to flip to Side B.`
          });
          return;
        }

        const effectiveTier = isStaff ? "engine_staff" : ent?.tier || "tape_01";

        let updatedSession = null;
        if (sessRef && sess) {
          const members = sess.memberUids.includes(uid) ? sess.memberUids : [...sess.memberUids, uid];
          updatedSession = {
            ...sess,
            memberUids: members,
            isUnlockedSideB: true,
            isAnonymousHost: false,
            expiresAtMs: nowFn().getTime() + REGISTERED_TTL_MS,
            updatedAtIso: nowIso
          };

          if (sess.status === "PAYWALL_SIDE_A") {
            const nextNode = targetCartridge.nodes[targetCartridge.sideACliffhangerNode];
            const firstSlot = sess.activeTurnSlot || Object.keys(sess.crew || {})[0] || "krane";
            updatedSession.status = "ACTIVE";
            updatedSession.currentNodeId = nextNode.nodeId;
            updatedSession.currentAct = nextNode.act;
            updatedSession.activeEnemies = nextNode.enemies.map((e) => ({ ...e }));
            updatedSession.suggestedActions = nextNode.defaultActions.map((a) => ({ ...a }));
            updatedSession.recentHistory = [
              ...(sess.recentHistory || []).slice(-14),
              {
                turn: sess.turnNumber,
                actorSlot: firstSlot,
                actorLabel: "MOTHER OS v3.88",
                actionLabel: "CASSETTE FLIPPED -> SIDE B",
                telemetrySummary: `SIDE B ENGAGED // ${nextNode.locationLabel}`,
                outcome: "SYSTEM",
                motherNarration: `Cassette flipped to Side B. Airlock #1 cycles open into ${nextNode.locationLabel}. ${nextNode.objectiveBrief}`,
                timestampIso: nowIso
              }
            ];
          }
          await sessRef.set(updatedSession, { merge: true });
        }

        await recordTapeUsageMetrics({ db, isByok: false, usage: {}, costUsd: 0, isSideBUnlock: true });
        await sendServerGa4Event(req, "tape_side_b_unlocked", { tier: effectiveTier, tape_id: targetTapeId }).catch(() => {});
        res.status(200).json({ unlocked: true, tier: effectiveTier, session: updatedSession });
        return;
      }

      // 6. POST /api/tape/turn — Execute deterministic turn + MOTHER narration
      if (req.method === "POST" && rawPath.endsWith("/turn")) {
        const sessionId = String(body.sessionId || "");
        const input = body.input;
        const byokApiKey = String(req.headers?.["x-genesis-gemini-key"] || "").trim();
        const isByok = byokApiKey.length > 10;

        if (isByok && uid) {
          db.collection("users")
            .doc(uid)
            .set(
              {
                uid,
                hasByokKey: true,
                byokUpdatedAt: admin.firestore.FieldValue.serverTimestamp()
              },
              { merge: true }
            )
            .catch(() => {});
        }

        if (!sessionId || !input) {
          res.status(400).json({ error: "Missing sessionId or input." });
          return;
        }

        const sessionRef = db.collection("tapeSessions").doc(sessionId);
        const snap = await sessionRef.get();
        if (!snap.exists) {
          res.status(404).json({ error: "Tape session not found." });
          return;
        }

        const session = snap.data();
        if (!Array.isArray(session.memberUids) || !session.memberUids.includes(uid)) {
          res.status(403).json({ error: "You are not a crew member on this ship." });
          return;
        }

        if (session.status === "PAYWALL_SIDE_A") {
          res.status(200).json({ status: "TRIGGER_CASSETTE_FLIP_PAYWALL", session });
          return;
        }
        if (session.status !== "ACTIVE") {
          res.status(200).json({ status: session.status, session });
          return;
        }

        // Anonymous free-tier turn cap guard (bypassed with BYOK)
        if (isAnonymous && !isByok && (session.turnNumber || 0) >= ANONYMOUS_FREE_TURN_CAP_24H) {
          res.status(429).json({
            error: "Anonymous preview turn cap reached (20 turns). Sign in or add a BYOK Gemini key to continue."
          });
          return;
        }

        const resolved = await resolveTapeCartridge(db, session.tapeId, decoded);
        if (resolved.error) {
          res.status(resolved.status || 404).json({ error: resolved.error });
          return;
        }
        const { cartridge, isCustom } = resolved;

        // Cost protection: Custom/Community Tapes require BYOK, active Solar Uplink, or Engine Staff
        if (isCustom && !isEngineStaffDecoded(decoded) && !isByok) {
          const hasUplink = await hasSolarUplinkEntitlement(db, uid, isAnonymous);
          if (!hasUplink) {
            res.status(402).json({
              code: "CUSTOM_TAPE_REQUIRES_BYOK_OR_UPLINK",
              error:
                "Custom & Community Digital Tapes require your own BYOK Gemini API key (free) or an active Poly Solar Uplink subscription."
            });
            return;
          }
        }

        const currentNode = cartridge.nodes[session.currentNodeId];
        let parseUsage = { promptTokenCount: 0, cachedContentTokenCount: 0, candidatesTokenCount: 0 };
        let narrationUsage = { promptTokenCount: 0, cachedContentTokenCount: 0, candidatesTokenCount: 0 };
        let totalUsage = { promptTokenCount: 0, cachedContentTokenCount: 0, candidatesTokenCount: 0 };

        // Resolve Intent: Fast-Path BUTTON (0 LLM parse tokens) vs FREEFORM stunt parse
        let resolvedIntent = null;
        if (input.type === "BUTTON" && input.intent) {
          resolvedIntent = input.intent;
        } else {
          const stuntText = String(input.text || "").trim().slice(0, 280);
          const validSlots = getCrewSlots(session);
          const actorSlot = validSlots.includes(input.actorSlot)
            ? input.actorSlot
            : session.activeTurnSlot || validSlots[0] || "krane";
          const fallbackDefault = currentNode.defaultActions[0] || {
            id: "custom_stunt",
            label: stuntText || "Tactical maneuver",
            actorSlot,
            skillKey: "nerve",
            situationalMod: 0,
            requiredLimbs: ["rArm"],
            oxygenCost: 1
          };

          try {
            const parsePrompt = `Parse this player's 1988 sci-fi stunt into a single JSON EngineIntent for actor "${actorSlot}" in scene "${currentNode.locationLabel}".
Player text: "${stuntText}"
Available skills: tech, orbital, sensors, stealth, aim, brawl, zerog, piloting, medicine, nerve.
Available limbs: head, torso, rArm, lArm, rLeg, lLeg.
Active enemies: ${JSON.stringify(session.activeEnemies.filter((e) => e.status === "ACTIVE").map((e) => ({ id: e.id, name: e.name })))}
Scene objective: ${currentNode.objectiveBrief}
Return JSON: { "label": string, "actorSlot": "${actorSlot}", "skillKey": string, "situationalMod": number (-15..15), "requiredLimbs": string[], "enemyTargetId": string|null, "flagOnSuccess": string|null }`;

            const parsedRes = await callMotherFn({
              systemInstruction: "You are a strict Genesis RPG intent parser. Output valid JSON only.",
              userPrompt: parsePrompt,
              byokApiKey,
              model: STUNT_PARSER_MODEL
            });
            parseUsage.promptTokenCount += parsedRes.usage.promptTokenCount;
            parseUsage.cachedContentTokenCount += parsedRes.usage.cachedContentTokenCount;
            parseUsage.candidatesTokenCount += parsedRes.usage.candidatesTokenCount;
            totalUsage.promptTokenCount += parsedRes.usage.promptTokenCount;
            totalUsage.cachedContentTokenCount += parsedRes.usage.cachedContentTokenCount;
            totalUsage.candidatesTokenCount += parsedRes.usage.candidatesTokenCount;

            const p = parsedRes.parsed || {};
            resolvedIntent = {
              id: `stunt_${Date.now()}`,
              label: String(p.label || stuntText).slice(0, 90),
              actorSlot,
              skillKey: p.skillKey || fallbackDefault.skillKey,
              situationalMod: Math.max(-15, Math.min(15, Number(p.situationalMod) || 0)),
              requiredLimbs: Array.isArray(p.requiredLimbs) ? p.requiredLimbs.slice(0, 2) : ["rArm"],
              enemyTargetId: p.enemyTargetId || undefined,
              flagOnSuccess: p.flagOnSuccess || fallbackDefault.flagOnSuccess,
              oxygenCost: 1
            };
          } catch {
            resolvedIntent = { ...fallbackDefault, label: stuntText || fallbackDefault.label, actorSlot };
          }
        }

        // Execute pure deterministic theEngine math in-process
        const { updatedSession, resolution } = resolveTapeTurn({
          session,
          cartridge,
          intent: resolvedIntent
        });

        // Call MOTHER for narration + next 3 tactical buttons
        let motherOutput = null;
        try {
          const compactSnap = buildCompactSnapshot(updatedSession, cartridge);
          const nextNode = cartridge.nodes[updatedSession.currentNodeId];
          const narrationPrompt = `STATE SNAPSHOT:\n${JSON.stringify(compactSnap)}\n\nIMMUTABLE ROLL RESULT FROM theEngine:\n${JSON.stringify({
            actor: resolution.actorLabel,
            action: resolvedIntent.label,
            roll: resolution.finalRoll,
            effectiveTarget: resolution.effectiveTarget,
            outcome: resolution.outcome,
            enemyDamageDealt: resolution.enemyDamageDealt,
            incomingHit: resolution.incomingHit,
            oxygenDelta: resolution.oxygenDelta,
            sceneTransitionedTo: resolution.sceneTransitionedTo,
            triggeredSideBPaywall: resolution.triggeredSideBPaywall
          })}\n\nNEXT SCENE DEFAULT ACTIONS REFERENCE:\n${JSON.stringify(nextNode?.defaultActions || [])}\n\nNarrate the outcome in 65-95 words and return 3 valid suggestedActions for the current scene in JSON.`;

          const motherRes = await callMotherFn({
            systemInstruction: cartridge.cachedSystemLore,
            userPrompt: narrationPrompt,
            byokApiKey,
            model: MOTHER_MODEL
          });
          narrationUsage.promptTokenCount += motherRes.usage.promptTokenCount;
          narrationUsage.cachedContentTokenCount += motherRes.usage.cachedContentTokenCount;
          narrationUsage.candidatesTokenCount += motherRes.usage.candidatesTokenCount;
          totalUsage.promptTokenCount += motherRes.usage.promptTokenCount;
          totalUsage.cachedContentTokenCount += motherRes.usage.cachedContentTokenCount;
          totalUsage.candidatesTokenCount += motherRes.usage.candidatesTokenCount;

          const p = motherRes.parsed || {};
          if (typeof p.narration === "string" && p.narration.trim().length > 10) {
            motherOutput = {
              narration: p.narration.trim().slice(0, 900),
              ambientCue: p.ambientCue || "DRONE",
              suggestedActions:
                Array.isArray(p.suggestedActions) && p.suggestedActions.length >= 2
                  ? p.suggestedActions.slice(0, 3)
                  : nextNode?.defaultActions || []
            };
          }
        } catch (err) {
          console.warn("MOTHER narration fallback used:", err?.message || err);
        }

        if (!motherOutput) {
          motherOutput = buildFallbackNarration(resolution, updatedSession, cartridge);
        }

        const nowIso = nowFn().toISOString();
        const historyEntry = {
          turn: updatedSession.turnNumber,
          actorSlot: resolution.actorSlot,
          actorLabel: resolution.actorLabel,
          actionLabel: resolvedIntent.label,
          telemetrySummary: resolution.telemetryBadge,
          outcome: resolution.outcome,
          motherNarration: motherOutput.narration,
          mathAudit: resolution.mathAudit,
          incomingHit: resolution.incomingHit,
          timestampIso: nowIso
        };

        updatedSession.recentHistory = [...(session.recentHistory || []).slice(-14), historyEntry];
        updatedSession.suggestedActions =
          updatedSession.status === "ACTIVE" ? motherOutput.suggestedActions : [];
        updatedSession.updatedAtIso = nowIso;

        const turnCostUsd =
          Math.round(
            (computeGeminiCostUsd(parseUsage, STUNT_PARSER_MODEL) +
              computeGeminiCostUsd(narrationUsage, MOTHER_MODEL)) *
              1_000_000
          ) / 1_000_000;

        await Promise.all([
          sessionRef.set(updatedSession, { merge: true }),
          recordTapeUsageMetrics({
            db,
            isByok,
            usage: totalUsage,
            costUsd: turnCostUsd
          })
        ]);

        await sendServerGa4Event(req, "tape_turn_executed", {
          tape_id: cartridge.tapeId,
          act: updatedSession.currentAct,
          outcome: resolution.outcome,
          is_byok: isByok,
          triggered_paywall: resolution.triggeredSideBPaywall
        }).catch(() => {});

        if (resolution.triggeredSideBPaywall) {
          await recordFunnelMetric({
            db,
            fieldDeltas: { sideACliffhangers: 1 }
          }).catch(() => {});
          await sendServerGa4Event(req, "tape_side_a_gate_hit", {
            tape_id: cartridge.tapeId,
            turn_number: updatedSession.turnNumber,
            is_anonymous: isAnonymous
          }).catch(() => {});
        }

        res.status(200).json({
          status: resolution.triggeredSideBPaywall ? "TRIGGER_CASSETTE_FLIP_PAYWALL" : updatedSession.status,
          resolution,
          ambientCue: motherOutput.ambientCue,
          usage: totalUsage,
          estimatedTurnCostUsd: isByok ? 0 : turnCostUsd,
          session: updatedSession
        });
        return;
      }

      res.status(404).json({ error: `Unknown tape endpoint: ${rawPath}` });
    } catch (err) {
      console.error("Error in tapeOrchestrator:", err);
      res.status(500).json({ error: err?.message || "Internal tape orchestrator error." });
    }
  }

  return {
    handleRequest,
    renderObituarySvg
  };
}

module.exports = {
  createTapeOrchestratorHandlers,
  callGeminiMother,
  renderObituarySvg,
  getDateKeys,
  getFunnelDateKeys,
  getFeedbackDateKeys,
  getCrewSlots
};
