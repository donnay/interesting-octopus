const functions = require("firebase-functions");
const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const formData = require("form-data");
const Mailgun = require("mailgun.js");
const { cleanupAnonymousRecords, isRecordSoftDeleted } = require("./cleanupAnonymous");
const {
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  mergeCanonicalWithPublicCharacters
} = require("./canonicalPersonalities");
const {
  classifyClientFamily,
  extractMcpTelemetryEvent,
  sendServerGa4Event
} = require("./ga4MeasurementProtocol");

admin.initializeApp();

const mailgun = new Mailgun(formData);

exports.sendContactEmail = functions
  .runWith({ secrets: ["MAILGUN_API_KEY", "MAILGUN_DOMAIN", "MAILGUN_REGION", "GA4_MP_API_SECRET"], maxInstances: 5 })
  .https.onCall(async (data, context) => {
  const { name, email, message } = data;

  // Basic validation
  if (!name || !email || !message) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Missing required fields."
    );
  }

  const mgKey = (process.env.MAILGUN_API_KEY || "").trim();
  const mgDomain = (process.env.MAILGUN_DOMAIN || "").trim();
  const mgRegion = (process.env.MAILGUN_REGION || "US").trim();

  if (!mgKey || !mgDomain) {
    console.error("Missing Mailgun secrets: KEY=" + (mgKey ? "set" : "MISSING") + ", DOMAIN=" + (mgDomain ? "set" : "MISSING"));
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Email service is not properly configured."
    );
  }

  const client = mailgun.client({
    username: "api",
    key: mgKey,
    url: mgRegion === "EU" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net"
  });

  console.log(`Sending email via ${mgDomain} (Region: ${mgRegion})`);

  const messageData = {
    from: `Genesis Contact Form <noreply@${mgDomain}>`,
    to: ["kevindclarke@gmail.com"],
    subject: "New Message from Genesis Contact Form",
    text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    "h:Reply-To": email
  };

  try {
    const result = await client.messages.create(mgDomain, messageData);
    console.log("Mailgun Success:", result);
    await sendServerGa4Event(context?.rawRequest, "contact_form_submit", {
      surface: "cloud_function"
    });
    return { success: true };
  } catch (error) {
    console.error("Mailgun Detailed Error:", {
      status: error.status,
      message: error.message,
      details: error.details,
      domain: mgDomain,
      region: mgRegion
    });
    throw new functions.https.HttpsError(
      "internal",
      `Mailgun error: ${error.message} (${error.status})`
    );
  }
});

// Map of canonical race profiles for fallback social previews
const RACE_IMAGE_MAP = {
  aracnian: "https://genesisrpg.com/machina/images/Aracnian_grey.webp",
  aracnian_blue: "https://genesisrpg.com/machina/images/Aracnian_grey.webp",
  aracnian_green: "https://genesisrpg.com/machina/images/Aracnian_grey.webp",
  aracnian_brown: "https://genesisrpg.com/machina/images/Aracnian_grey.webp",
  eebek: "https://genesisrpg.com/machina/images/Eebek_grey.webp",
  faborian: "https://genesisrpg.com/machina/images/Faborian_grey.webp",
  fenbin: "https://genesisrpg.com/machina/images/Fenbin_grey.webp",
  human: "https://genesisrpg.com/machina/images/Human_grey.webp",
  krane: "https://genesisrpg.com/machina/images/Krane_grey.webp",
  lowkaa: "https://genesisrpg.com/machina/images/LowKaa_grey.webp",
  mahendoshi: "https://genesisrpg.com/machina/images/Mahendoshi_grey.webp",
  sooacoli: "https://genesisrpg.com/machina/images/Sooaacoli_grey.webp",
  sooaacoli: "https://genesisrpg.com/machina/images/Sooaacoli_grey.webp",
  tanaian: "https://genesisrpg.com/machina/images/Tanaian-grey.webp",
  vjespere: "https://genesisrpg.com/machina/images/vjespere_grey.webp"
};

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Server-rendered handler for shareable character sheets and team squads.
 * Injects Open Graph, Twitter Cards, and Schema.org metadata so crawlers
 * (Discord, Facebook, Twitter/X, iMessage, WhatsApp, Slack, LinkedIn) display
 * rich preview cards with character/team name, photo, race/purpose, and roster.
 */
exports.characterShareMeta = functions
  .runWith({ maxInstances: 10, secrets: ["GA4_MP_API_SECRET"] })
  .https.onRequest(async (req, res) => {
  // If path is a team share request (/share/team/:teamId), seamlessly delegate to team share handler
  if (req.path && req.path.includes("/team")) {
    return exports.teamShareMeta(req, res);
  }

  // Extract sheetId from path or query parameter
  // Supported formats: /share/:sheetId, /machina/share/:sheetId, or /?sheetId=:sheetId
  let sheetId = req.query.sheetId;
  if (!sheetId && req.path) {
    const parts = req.path.split("/").filter(Boolean);
    const shareIdx = parts.indexOf("share");
    if (shareIdx !== -1 && parts.length > shareIdx + 1) {
      sheetId = parts[shareIdx + 1];
    } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
      sheetId = parts[0];
    }
  }

  // Default fallback values
  let charName = "Genesis Character Sheet";
  let raceName = "Operative";
  let occupation = "Interstellar Adventurer";
  let bioSummary = "Explore detailed attributes, tactical combat trauma boxes, skills, and gear on the official Genesis RPG Engine.";
  let previewPhoto = "https://genesisrpg.com/machina/images/og-image.jpg";
  let imageType = "image/jpeg";
  const rawPath = req.originalUrl || req.url || "";
  const cleanPath = rawPath.startsWith("/machina") ? rawPath : `/machina${rawPath}`;
  let canonicalUrl = `https://genesisrpg.com${cleanPath}`;

  if (sheetId && typeof sheetId === "string" && sheetId.length < 128) {
    try {
      const canonMatch = findCanonicalPersonality(sheetId);
      const snap = await admin.firestore().collection("public_characters").doc(sheetId).get();
      const rawSnapData = snap.exists ? { ...snap.data(), id: snap.id } : null;
      const isDeleted = rawSnapData ? isRecordSoftDeleted(rawSnapData) : false;

      const resolvedChar = isDeleted
        ? null
        : canonMatch
          ? mergeSingleCanonicalWithOverride(canonMatch, rawSnapData)
          : rawSnapData;

      if (resolvedChar) {
        const char = resolvedChar;
        charName = char.name || charName;
        raceName = char.raceName || char.raceKey || raceName;
        occupation = char.vitals?.occupationName || char.vitals?.occupation || char.occupation || occupation;

        const sex = char.sex || "";
        const age = char.vitals?.age ? `${char.vitals.age} yrs` : "";
        const bioDetails = [raceName, occupation, sex, age].filter(Boolean).join(" • ");

        // Extract attributes
        let attrSummary = "";
        if (char.attributes) {
          const { ps, ag, co, pr, ws, it, mc, in: charIn } = char.attributes;
          const parts = [];
          if (ps !== undefined) parts.push(`PS ${ps}`);
          if (ag !== undefined) parts.push(`AG ${ag}`);
          if (co !== undefined) parts.push(`CO ${co}`);
          if (pr !== undefined) parts.push(`PR ${pr}`);
          if (ws !== undefined) parts.push(`WS ${ws}`);
          if (it !== undefined) parts.push(`IT ${it}`);
          if (mc !== undefined) parts.push(`MC ${mc}`);
          if (charIn !== undefined) parts.push(`IN ${charIn}`);
          if (parts.length > 0) {
            attrSummary = ` [${parts.slice(0, 5).join(" | ")}]`;
          }
        }

        bioSummary = `Official Genesis RPG Character: ${charName} (${bioDetails}).${attrSummary} Detailed attributes, skills, trauma boxes, and gear.`;

        // Determine image
        let img = char.imageUrl || char.aiPortrait;
        if (img && img.startsWith("data:")) {
          // Serve custom or AI-generated character portraits via dedicated HTTPS image endpoint
          // Social platforms (iMessage, Threads, Discord, Twitter) require an absolute HTTP(S) image URL
          const match = img.match(/^data:([^;]+);base64,/);
          if (match) {
            imageType = match[1];
          }
          const ext = imageType === "image/png" ? ".png" : (imageType === "image/webp" ? ".webp" : ".jpg");
          previewPhoto = `https://genesisrpg.com/machina/share-image/${sheetId}${ext}`;
        } else if (img) {
          if (img.startsWith("http://") || img.startsWith("https://")) {
            previewPhoto = img;
          } else if (img.startsWith("/images/")) {
            previewPhoto = `https://genesisrpg.com${img}`;
          } else {
            previewPhoto = `https://genesisrpg.com/machina${img.startsWith("/") ? "" : "/"}${img}`;
          }
          if (previewPhoto.endsWith(".webp")) imageType = "image/webp";
          else if (previewPhoto.endsWith(".png")) imageType = "image/png";
        } else {
          const rKey = (char.raceKey || "").toLowerCase();
          if (RACE_IMAGE_MAP[rKey]) {
            previewPhoto = RACE_IMAGE_MAP[rKey];
            imageType = "image/webp";
          }
        }
      }
    } catch (err) {
      console.warn("Could not retrieve public character for SSR meta:", err);
    }
  }

  const title = `${escapeHtml(charName)} — Genesis RPG Character Sheet (${escapeHtml(raceName)} ${escapeHtml(occupation)})`;
  const safeDesc = escapeHtml(bioSummary);
  const safeImg = escapeHtml(previewPhoto);
  const safeUrl = escapeHtml(canonicalUrl);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${safeDesc}" />

    <!-- Open Graph / Facebook / Discord / LinkedIn / Threads / iMessage -->
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Genesis RPG Engine" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:image" content="${safeImg}" />
    <meta property="og:image:secure_url" content="${safeImg}" />
    <meta property="og:image:type" content="${imageType}" />
    <meta property="og:image:width" content="1024" />
    <meta property="og:image:height" content="1024" />
    <meta property="og:image:alt" content="Portrait of ${escapeHtml(charName)}" />

    <!-- Twitter / X Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    <meta name="twitter:image:alt" content="Portrait of ${escapeHtml(charName)}" />

    <!-- Schema.org Structured Data -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Person",
      "name": "${escapeHtml(charName)}",
      "description": "${safeDesc}",
      "image": "${safeImg}",
      "url": "${safeUrl}",
      "jobTitle": "${escapeHtml(occupation)}",
      "isPartOf": {
        "@type": "Game",
        "name": "Genesis: The Role-Playing Game",
        "url": "https://genesisrpg.com"
      }
    }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=Rajdhani:wght@500;600;700&family=Share+Tech+Mono&display=swap" rel="stylesheet">
  </head>
  <body class="bg-[#070a12] text-slate-100 min-h-screen antialiased selection:bg-cyan-500 selection:text-black">
    <div id="root">
      <div style="padding: 40px; text-align: center; font-family: sans-serif; color: #06b6d4;">
        <h2>Loading Genesis Character Record: ${escapeHtml(charName)}...</h2>
      </div>
    </div>
    <!-- Client App Bundle Bootstrapper -->
    <script>
      // Forward directly into client app with sheetId retained
      window.location.replace('/machina/character/${encodeURIComponent(sheetId || "")}');
    </script>
  </body>
</html>`;

  res.set("Cache-Control", "public, max-age=300, s-maxage=600");
  res.status(200).send(html);
  await sendServerGa4Event(req, "share_link_unfurl", {
    engine_module: "share",
    share_type: "character",
    mcp_client: classifyClientFamily(req.headers["user-agent"])
  }, { timeoutMs: 800 });
});

/**
 * Server endpoint to stream character image bytes for rich social previews (iMessage, Threads, Discord, Twitter, Facebook).
 * When characters have user-uploaded or AI-generated base64 portraits stored in Firestore,
 * this endpoint decodes and streams the raw binary image buffer with appropriate Content-Type and caching headers.
 */
exports.characterShareImage = functions
  .runWith({ maxInstances: 10 })
  .https.onRequest(async (req, res) => {
  let sheetId = req.query.sheetId;
  if (!sheetId && req.path) {
    const parts = req.path.split("/").filter(Boolean);
    const shareImgIdx = parts.indexOf("share-image");
    if (shareImgIdx !== -1 && parts.length > shareImgIdx + 1) {
      sheetId = parts[shareImgIdx + 1];
    } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
      sheetId = parts[0];
    }
  }

  // Remove any file extensions if passed (e.g. .jpg, .png)
  if (sheetId && sheetId.includes(".")) {
    sheetId = sheetId.split(".")[0];
  }

  if (!sheetId || typeof sheetId !== "string" || sheetId.length > 128) {
    res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
    return;
  }

  try {
    const canonMatch = findCanonicalPersonality(sheetId);
    const snap = await admin.firestore().collection("public_characters").doc(sheetId).get();
    if (snap.exists && isRecordSoftDeleted(snap.data())) {
      res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
      return;
    }
    if (!snap.exists && !canonMatch) {
      res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
      return;
    }

    const rawSnapData = snap.exists ? { ...snap.data(), id: snap.id } : null;
    const char = canonMatch
      ? mergeSingleCanonicalWithOverride(canonMatch, rawSnapData)
      : rawSnapData || {};
    let img = char.imageUrl || char.aiPortrait;

    // Fallback to public team roster portrait if legacy public_characters record lacked imageUrl
    if (!img) {
      try {
        const teamSnap = await admin
          .firestore()
          .collection("teams")
          .where("isPublic", "==", true)
          .where("memberIds", "array-contains", sheetId)
          .limit(1)
          .get();
        if (!teamSnap.empty) {
          const members = teamSnap.docs[0].data()?.members || [];
          const matchMember = members.find((m) => m.characterId === sheetId && m.imageUrl);
          if (matchMember?.imageUrl) {
            img = matchMember.imageUrl;
          }
        }
      } catch (teamErr) {
        console.warn("Team image fallback skipped:", teamErr);
      }
    }

    if (img && img.startsWith("data:")) {
      const match = img.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        const imageBuffer = Buffer.from(base64Data, "base64");

        res.set("Content-Type", mimeType);
        res.set("Content-Length", imageBuffer.length);
        res.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
        res.status(200).send(imageBuffer);
        return;
      }
    } else if (img && (img.startsWith("http://") || img.startsWith("https://"))) {
      res.redirect(302, img);
      return;
    } else if (img && img.startsWith("/images/")) {
      res.redirect(302, `https://genesisrpg.com${img}`);
      return;
    } else if (img) {
      res.redirect(302, `https://genesisrpg.com/machina${img.startsWith("/") ? "" : "/"}${img}`);
      return;
    }

    // Fallback to canonical race image if available
    const rKey = (char.raceKey || "").toLowerCase();
    if (RACE_IMAGE_MAP[rKey]) {
      res.redirect(302, RACE_IMAGE_MAP[rKey]);
      return;
    }

    res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
  } catch (err) {
    console.error("Error serving character share image:", err);
    res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
  }
});

/**
 * Server-rendered handler for shareable Genesis Character Teams / Squads.
 * Injects Open Graph, Twitter Cards, and Schema.org metadata so crawlers
 * (Discord, Facebook, Twitter/X, iMessage, WhatsApp, Slack, LinkedIn) display
 * rich preview cards with squad name, mission profile, operative roster, and group portrait.
 */
exports.teamShareMeta = functions
  .runWith({ maxInstances: 10, secrets: ["GA4_MP_API_SECRET"] })
  .https.onRequest(async (req, res) => {
  let teamId = req.query.teamId;
  if (!teamId && req.path) {
    const parts = req.path.split("/").filter(Boolean);
    // Path pattern: /share/team/:teamId or /share-team/:teamId
    const teamIdx = parts.indexOf("team");
    if (teamIdx !== -1 && parts.length > teamIdx + 1) {
      teamId = parts[teamIdx + 1];
    } else if (parts.length >= 2 && parts[0] === "share") {
      teamId = parts[1];
    } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
      teamId = parts[0];
    }
  }

  // Strip file extensions if present
  if (teamId && teamId.includes(".")) {
    teamId = teamId.split(".")[0];
  }

  let teamName = "Genesis Operative Squad";
  let purpose = "Tactical character squad on the official Genesis RPG Engine.";
  let formationDate = "";
  let memberCount = 0;
  let membersSummary = "";
  let previewPhoto = "https://genesisrpg.com/machina/images/og-image.jpg";
  let imageType = "image/jpeg";
  let canonicalUrl = `https://genesisrpg.com/machina${req.originalUrl || req.url}`;

  if (teamId && typeof teamId === "string" && teamId.length < 128) {
    try {
      const snap = await admin.firestore().collection("teams").doc(teamId).get();
      if (snap.exists && !isRecordSoftDeleted(snap.data())) {
        const team = snap.data();
        teamName = team.name || teamName;
        purpose = team.purpose || purpose;
        formationDate = team.formationDate || "";
        const members = Array.isArray(team.members) ? team.members : [];
        memberCount = members.length;

        if (memberCount > 0) {
          const names = members.slice(0, 5).map(m => `${m.name || 'Operative'} (${m.raceKey || 'Human'} ${m.occupationName || 'Operative'})`);
          membersSummary = ` Operatives: ${names.join(", ")}${memberCount > 5 ? ` and ${memberCount - 5} more` : ""}.`;
        }

        const img = team.imageUrl;
        if (img && img.startsWith("data:")) {
          const match = img.match(/^data:([^;]+);base64,/);
          if (match) {
            imageType = match[1];
          }
          const ext = imageType === "image/png" ? ".png" : (imageType === "image/webp" ? ".webp" : ".jpg");
          previewPhoto = `https://genesisrpg.com/machina/share-team-image/${teamId}${ext}`;
        } else if (img && (img.startsWith("http://") || img.startsWith("https://"))) {
          previewPhoto = img;
        } else if (img) {
          previewPhoto = `https://genesisrpg.com/machina${img.startsWith("/") ? "" : "/"}${img}`;
        }
      }
    } catch (err) {
      console.warn("Could not retrieve team for SSR meta:", err);
    }
  }

  const title = `${escapeHtml(teamName)} — Genesis RPG Operative Squad (${memberCount} Operative${memberCount === 1 ? '' : 's'})`;
  const desc = `${escapeHtml(purpose)}${membersSummary ? ' ' + escapeHtml(membersSummary) : ''}${formationDate ? ` Formed: ${escapeHtml(formationDate)}.` : ''}`;
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(desc);
  const safeImg = escapeHtml(previewPhoto);
  const safeUrl = escapeHtml(canonicalUrl);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />

    <!-- Open Graph / Facebook / Discord / Threads / iMessage -->
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Genesis RPG Engine" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:image" content="${safeImg}" />
    <meta property="og:image:secure_url" content="${safeImg}" />
    <meta property="og:image:type" content="${imageType}" />
    <meta property="og:image:width" content="1024" />
    <meta property="og:image:height" content="576" />
    <meta property="og:image:alt" content="Group insignia and squad portrait of ${escapeHtml(teamName)}" />

    <!-- Twitter / X Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    <meta name="twitter:image:alt" content="Group insignia and squad portrait of ${escapeHtml(teamName)}" />

    <!-- Schema.org Structured Data -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "SportsTeam",
      "name": "${escapeHtml(teamName)}",
      "description": "${safeDesc}",
      "image": "${safeImg}",
      "url": "${safeUrl}",
      "isPartOf": {
        "@type": "Game",
        "name": "Genesis: The Role-Playing Game",
        "url": "https://genesisrpg.com"
      }
    }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=Rajdhani:wght@500;600;700&family=Share+Tech+Mono&display=swap" rel="stylesheet">
  </head>
  <body class="bg-[#070a12] text-slate-100 min-h-screen antialiased selection:bg-cyan-500 selection:text-black">
    <div id="root">
      <div style="padding: 40px; text-align: center; font-family: sans-serif; color: #06b6d4;">
        <h2>Loading Genesis Squad Record: ${escapeHtml(teamName)}...</h2>
      </div>
    </div>
    <!-- Client App Bundle Bootstrapper -->
    <script>
      // Forward directly into client app teams directory with teamId retained
      window.location.replace('/machina/teams?teamId=${encodeURIComponent(teamId || "")}');
    </script>
  </body>
</html>`;

  res.set("Cache-Control", "public, max-age=300, s-maxage=600");
  res.status(200).send(html);
  await sendServerGa4Event(req, "share_link_unfurl", {
    engine_module: "share",
    share_type: "team",
    mcp_client: classifyClientFamily(req.headers["user-agent"])
  }, { timeoutMs: 800 });
});

/**
 * Server endpoint to stream team group portraits for rich social previews (iMessage, Threads, Discord, Twitter, Facebook).
 * Decodes and streams custom uploaded or Gemini Nano Banana AI-generated base64 portraits.
 */
exports.teamShareImage = functions
  .runWith({ maxInstances: 10 })
  .https.onRequest(async (req, res) => {
  let teamId = req.query.teamId;
  if (!teamId && req.path) {
    const parts = req.path.split("/").filter(Boolean);
    const teamIdx = parts.indexOf("team-image");
    if (teamIdx !== -1 && parts.length > teamIdx + 1) {
      teamId = parts[teamIdx + 1];
    } else if (parts.length >= 2 && parts[0] === "share-team-image") {
      teamId = parts[1];
    } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
      teamId = parts[0];
    }
  }

  // Remove any file extensions if passed
  if (teamId && teamId.includes(".")) {
    teamId = teamId.split(".")[0];
  }

  if (!teamId || typeof teamId !== "string" || teamId.length > 128) {
    res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
    return;
  }

  try {
    const snap = await admin.firestore().collection("teams").doc(teamId).get();
    if (!snap.exists || isRecordSoftDeleted(snap.data())) {
      res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
      return;
    }

    const team = snap.data() || {};
    const img = team.imageUrl;

    if (img && img.startsWith("data:")) {
      const match = img.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        const imageBuffer = Buffer.from(base64Data, "base64");

        res.set("Content-Type", mimeType);
        res.set("Content-Length", imageBuffer.length);
        res.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
        res.status(200).send(imageBuffer);
        return;
      }
    } else if (img && (img.startsWith("http://") || img.startsWith("https://"))) {
      res.redirect(302, img);
      return;
    } else if (img && img.startsWith("/images/")) {
      res.redirect(302, `https://genesisrpg.com${img}`);
      return;
    } else if (img) {
      res.redirect(302, `https://genesisrpg.com/machina${img.startsWith("/") ? "" : "/"}${img}`);
      return;
    }

    res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
  } catch (err) {
    console.error("Error serving team share image:", err);
    res.redirect(302, "https://genesisrpg.com/machina/images/og-image.jpg");
  }
});

/**
 * CDN-cached JSON feed for public Personalities (`public_characters`) and Squads (`teams`).
 * Offloads viral public directory & character sheet reads to Firebase Hosting's Fastly CDN edge
 * (`s-maxage=300, stale-while-revalidate=600`) and replaces inline base64 portraits with
 * 7-day CDN-cached `/machina/share-image/:id` and `/machina/share-team-image/:id` URLs.
 */
exports.publicDirectoryFeed = functions
  .runWith({ maxInstances: 10, memory: "256MB" })
  .https.onRequest(async (req, res) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const type = String(req.query.type || "characters").toLowerCase();
    const rawLimit = parseInt(String(req.query.limit || "60"), 10);
    const db = admin.firestore();

    const toVersionParam = (updatedAt) => {
      if (!updatedAt) return "";
      const sec = updatedAt._seconds || updatedAt.seconds || (updatedAt.toMillis ? Math.floor(updatedAt.toMillis() / 1000) : 0);
      return sec ? `?v=${sec}` : "";
    };

    const slimCharacter = (id, data) => {
      const copy = { ...data, id };
      if (!copy.controlMode && copy.vitals && copy.vitals.controlMode) {
        copy.controlMode = copy.vitals.controlMode;
      }
      if (!copy.aiDoctrine && copy.vitals && copy.vitals.aiDoctrine) {
        copy.aiDoctrine = copy.vitals.aiDoctrine;
      }
      if (copy.aiPersona === undefined && copy.vitals && typeof copy.vitals.aiPersona === "string") {
        copy.aiPersona = copy.vitals.aiPersona;
      }
      const img = copy.imageUrl || copy.aiPortrait || "";
      const ver = toVersionParam(copy.updatedAt);
      delete copy.aiPortrait;
      if (img && img.startsWith("data:")) {
        copy.imageUrl = `/machina/share-image/${encodeURIComponent(id)}${ver}`;
      } else if (img) {
        copy.imageUrl = img;
      }
      return copy;
    };

    const slimTeam = (id, data) => {
      const copy = { ...data, id };
      const ver = toVersionParam(copy.updatedAt);
      if (copy.imageUrl && copy.imageUrl.startsWith("data:")) {
        copy.imageUrl = `/machina/share-team-image/${encodeURIComponent(id)}${ver}`;
      }
      if (Array.isArray(copy.members)) {
        copy.members = copy.members.map((m) => {
          if (m && typeof m.imageUrl === "string" && m.imageUrl.startsWith("data:") && m.imageUrl.length > 35000 && m.characterId) {
            return {
              ...m,
              imageUrl: `/machina/share-image/${encodeURIComponent(m.characterId)}${ver}`
            };
          }
          return m;
        });
      }
      return copy;
    };

    try {
      if (type === "character") {
        const sheetId = String(req.query.id || "").trim();
        if (!sheetId || sheetId.length > 128) {
          res.status(400).json({ error: "Invalid character id" });
          return;
        }
        const canonMatch = findCanonicalPersonality(sheetId);
        const snap = await db.collection("public_characters").doc(sheetId).get();
        if (snap.exists && isRecordSoftDeleted(snap.data())) {
          res.set("Cache-Control", "public, max-age=30, s-maxage=60");
          res.status(404).json({ character: null });
          return;
        }
        if (!snap.exists && !canonMatch) {
          res.set("Cache-Control", "public, max-age=30, s-maxage=60");
          res.status(404).json({ character: null });
          return;
        }
        const rawSnapData = snap.exists ? { ...snap.data(), id: snap.id } : null;
        const resolved = canonMatch
          ? mergeSingleCanonicalWithOverride(canonMatch, rawSnapData)
          : rawSnapData || {};
        res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
        res.status(200).json({ character: slimCharacter(resolved.id || sheetId, resolved) });
        return;
      }

      if (type === "teams") {
        const safeLimit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 50, 1), 60);
        const snap = await db
          .collection("teams")
          .where("isPublic", "==", true)
          .limit(safeLimit)
          .get();
        const teams = snap.docs
          .filter((d) => !isRecordSoftDeleted(d.data()))
          .map((d) => slimTeam(d.id, d.data() || {}));
        res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
        res.status(200).json({ teams });
        return;
      }

      // Default: type === "characters"
      const safeLimit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 60, 1), 100);
      let snap;
      try {
        snap = await db
          .collection("public_characters")
          .orderBy("updatedAt", "desc")
          .limit(safeLimit)
          .get();
      } catch {
        snap = await db.collection("public_characters").limit(safeLimit).get();
      }

      const rawPublicDocs = snap.docs
        .filter((d) => !isRecordSoftDeleted(d.data()))
        .map((d) => ({ ...d.data(), id: d.id }));
      const characters = mergeCanonicalWithPublicCharacters(rawPublicDocs)
        .slice(0, safeLimit)
        .map((c) => slimCharacter(c.id, c));
      res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      res.status(200).json({ characters });
    } catch (err) {
      console.error("Error in publicDirectoryFeed:", err);
      res.status(500).json({ error: "Failed to load public directory feed" });
    }
  });

/**
 * Administrative Callable Function: Returns all Firebase Auth users,
 * their user metadata, and all created records across Vault, Public Universe, and Teams.
 * Restricted strictly to authenticated administrators (@theengine.com or kevindclarke@gmail.com).
 */
exports.getAdminOverview = functions
  .runWith({ maxInstances: 5 })
  .https.onCall(async (data, context) => {
  if (!context.auth || !context.auth.token) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Authentication required to access the Administration Console."
    );
  }

  const callerEmail = (context.auth.token.email || "").trim().toLowerCase();
  const isStaff =
    callerEmail.endsWith("@theengine.com") ||
    callerEmail === "kevindclarke@gmail.com";

  if (!isStaff) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Administrator clearance required."
    );
  }

  try {
    // 1. List all Firebase Authentication users
    const users = [];
    let nextPageToken;
    do {
      const listResult = await admin.auth().listUsers(1000, nextPageToken);
      listResult.users.forEach((userRecord) => {
        users.push({
          uid: userRecord.uid,
          email: userRecord.email || null,
          displayName: userRecord.displayName || null,
          photoURL: userRecord.photoURL || null,
          emailVerified: Boolean(userRecord.emailVerified),
          disabled: Boolean(userRecord.disabled),
          isAnonymous:
            (!userRecord.email && (!userRecord.providerData || userRecord.providerData.length === 0)),
          providerIds: (userRecord.providerData || []).map((p) => p.providerId).filter(Boolean),
          createdAt: userRecord.metadata?.creationTime || null,
          lastLoginAt: userRecord.metadata?.lastSignInTime || null,
          source: "firebase-auth"
        });
      });
      nextPageToken = listResult.pageToken;
    } while (nextPageToken);

    // 2. Fetch Firestore collections in parallel
    const db = admin.firestore();
    const [vaultSnap, publicSnap, teamsSnap] = await Promise.all([
      db.collectionGroup("characters").get(),
      db.collection("public_characters").get(),
      db.collection("teams").get()
    ]);

    const sanitizeCharForTransport = (id, raw, ownerUid) => {
      const copy = { ...raw, id, ownerUid };
      // Avoid sending huge base64 strings twice if both imageUrl and aiPortrait are identical
      if (copy.aiPortrait && copy.imageUrl && copy.aiPortrait === copy.imageUrl) {
        delete copy.aiPortrait;
      }
      return copy;
    };

    const vaultCharacters = vaultSnap.docs.map((docSnap) => {
      const parentUserDoc = docSnap.ref.parent && docSnap.ref.parent.parent;
      const ownerUid = (parentUserDoc && parentUserDoc.id) || docSnap.data().authorId || "unknown";
      return sanitizeCharForTransport(docSnap.id, docSnap.data(), ownerUid);
    });

    const rawPublicDocs = publicSnap.docs.map((docSnap) => ({
      ...docSnap.data(),
      id: docSnap.id
    }));
    const mergedAdminPublic = mergeCanonicalWithPublicCharacters(rawPublicDocs);
    const publicCharacters = mergedAdminPublic.map((d) =>
      sanitizeCharForTransport(d.id, d, d.authorId || "genesis-canon")
    );

    const teams = teamsSnap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));

    return {
      users,
      vaultCharacters,
      publicCharacters,
      teams
    };
  } catch (err) {
    console.error("Error in getAdminOverview:", err);
    throw new functions.https.HttpsError(
      "internal",
      `Failed to retrieve admin overview: ${err.message}`
    );
  }
});

/**
 * Scheduled Background Job: Runs every 6 hours to enforce the two-stage Anonymous Record Cleanup policy:
 *  - Records created by Anonymous users >= 48 hours old are marked `status: 'Deleted'` (soft-delete).
 *  - Records created by Anonymous users >= 1 week (168 hours) old are permanently deleted from Firestore.
 */
exports.scheduledAnonymousRecordCleanup = functions
  .runWith({ maxInstances: 1, timeoutSeconds: 300, memory: "256MB" })
  .pubsub.schedule("every 6 hours")
  .onRun(async () => {
    const summary = await cleanupAnonymousRecords(admin.firestore(), admin.auth(), {
      serverTimestamp: () => admin.firestore.FieldValue.serverTimestamp(),
      fromMillis: (ms) => admin.firestore.Timestamp.fromMillis(ms)
    });
    console.log("Scheduled anonymous record cleanup completed:", JSON.stringify(summary));
    return null;
  });

/**
 * Administrative Callable Function: Triggers an immediate Anonymous Record Cleanup sweep
 * (48h -> `status: 'Deleted'`, 7d -> permanent database deletion) and returns the summary.
 */
exports.runAnonymousRecordCleanup = functions
  .runWith({ maxInstances: 2, timeoutSeconds: 300, memory: "256MB" })
  .https.onCall(async (_data, context) => {
    if (!context.auth || !context.auth.token) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required to run anonymous record cleanup."
      );
    }

    const callerEmail = (context.auth.token.email || "").trim().toLowerCase();
    const isStaff =
      callerEmail.endsWith("@theengine.com") ||
      callerEmail === "kevindclarke@gmail.com";

    if (!isStaff) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Administrator clearance required."
      );
    }

    try {
      const summary = await cleanupAnonymousRecords(admin.firestore(), admin.auth(), {
        serverTimestamp: () => admin.firestore.FieldValue.serverTimestamp(),
        fromMillis: (ms) => admin.firestore.Timestamp.fromMillis(ms)
      });
      console.log("Manual admin anonymous record cleanup completed:", JSON.stringify(summary));
      return summary;
    } catch (err) {
      console.error("Error in runAnonymousRecordCleanup:", err);
      throw new functions.https.HttpsError(
        "internal",
        `Anonymous cleanup failed: ${err.message}`
      );
    }
  });

/**
 * Public Stateless "Free Taste of Combat" MCP Endpoint (`https://genesisrpg.com/mcp`).
 * Zero LLM calls and zero Firestore reads/writes: executes canonical Carakuss Dawn
 * 5-step combat in pure deterministic TypeScript/JS using HMAC-SHA256 signed `stateToken`s.
 */
exports.genesisMcpDemo = onRequest(
  {
    memory: "256MiB",
    timeoutSeconds: 15,
    maxInstances: 2,
    concurrency: 80,
    cors: false,
    secrets: ["MCP_STATE_SECRET", "GA4_MP_API_SECRET"]
  },
  async (req, res) => {
    const mcpTelemetry = extractMcpTelemetryEvent(req);
    const { handleCarakussMcpHttpRequest } = require("./generated/carakussDemoHandler.cjs");
    await handleCarakussMcpHttpRequest(req, res);
    if (mcpTelemetry) {
      await sendServerGa4Event(req, mcpTelemetry.eventName, mcpTelemetry.params, { timeoutMs: 800 });
    }
  }
);
