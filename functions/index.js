const functions = require("firebase-functions");
const admin = require("firebase-admin");
const formData = require("form-data");
const Mailgun = require("mailgun.js");

admin.initializeApp();

const mailgun = new Mailgun(formData);

exports.sendContactEmail = functions
  .runWith({ secrets: ["MAILGUN_API_KEY", "MAILGUN_DOMAIN", "MAILGUN_REGION"] })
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
  aracnian: "https://engine.genesisrpg.com/images/Aracnian_grey.webp",
  aracnian_blue: "https://engine.genesisrpg.com/images/Aracnian_grey.webp",
  aracnian_green: "https://engine.genesisrpg.com/images/Aracnian_grey.webp",
  aracnian_brown: "https://engine.genesisrpg.com/images/Aracnian_grey.webp",
  eebek: "https://engine.genesisrpg.com/images/Eebek_grey.webp",
  faborian: "https://engine.genesisrpg.com/images/Faborian_grey.webp",
  fenbin: "https://engine.genesisrpg.com/images/Fenbin_grey.webp",
  human: "https://engine.genesisrpg.com/images/Human_grey.webp",
  krane: "https://engine.genesisrpg.com/images/Krane_grey.webp",
  lowkaa: "https://engine.genesisrpg.com/images/LowKaa_grey.webp",
  mahendoshi: "https://engine.genesisrpg.com/images/Mahendoshi_grey.webp",
  sooacoli: "https://engine.genesisrpg.com/images/Sooaacoli_grey.webp",
  sooaacoli: "https://engine.genesisrpg.com/images/Sooaacoli_grey.webp",
  tanaian: "https://engine.genesisrpg.com/images/Tanaian-grey.webp",
  vjespere: "https://engine.genesisrpg.com/images/vjespere_grey.webp"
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
 * Server-rendered handler for shareable character sheets.
 * Injects Open Graph, Twitter Cards, and Schema.org metadata so crawlers
 * (Discord, Facebook, Twitter/X, iMessage, WhatsApp, Slack, LinkedIn) display
 * rich preview cards with character name, photo, race, occupation, and stats.
 */
exports.characterShareMeta = functions.https.onRequest(async (req, res) => {
  // Extract sheetId from path or query parameter
  // Supported formats: /share/:sheetId or /?sheetId=:sheetId
  let sheetId = req.query.sheetId;
  if (!sheetId && req.path) {
    const parts = req.path.split("/").filter(Boolean);
    if (parts.length >= 2 && parts[0] === "share") {
      sheetId = parts[1];
    } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
      sheetId = parts[0];
    }
  }

  // Default fallback values
  let charName = "Genesis Character Sheet";
  let raceName = "Operative";
  let occupation = "Interstellar Adventurer";
  let bioSummary = "Explore detailed attributes, tactical combat trauma boxes, skills, and gear on the official Genesis RPG Engine.";
  let previewPhoto = "https://engine.genesisrpg.com/images/og-image.jpg";
  let imageType = "image/jpeg";
  let canonicalUrl = `https://engine.genesisrpg.com${req.originalUrl || req.url}`;

  if (sheetId && typeof sheetId === "string" && sheetId.length < 128) {
    try {
      const snap = await admin.firestore().collection("public_characters").doc(sheetId).get();
      if (snap.exists) {
        const char = snap.data();
        charName = char.name || charName;
        raceName = char.raceName || char.raceKey || raceName;
        occupation = char.vitals?.occupation || char.occupation || occupation;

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
          previewPhoto = `https://engine.genesisrpg.com/share-image/${sheetId}`;
        } else if (img) {
          if (!img.startsWith("http://") && !img.startsWith("https://")) {
            previewPhoto = `https://engine.genesisrpg.com${img.startsWith("/") ? "" : "/"}${img}`;
          } else {
            previewPhoto = img;
          }
        } else {
          const rKey = (char.raceKey || "").toLowerCase();
          if (RACE_IMAGE_MAP[rKey]) {
            previewPhoto = RACE_IMAGE_MAP[rKey];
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
      window.location.replace('/?sheetId=${encodeURIComponent(sheetId || "")}#sheet');
    </script>
  </body>
</html>`;

  res.set("Cache-Control", "public, max-age=300, s-maxage=600");
  res.status(200).send(html);
});

/**
 * Server endpoint to stream character image bytes for rich social previews (iMessage, Threads, Discord, Twitter, Facebook).
 * When characters have user-uploaded or AI-generated base64 portraits stored in Firestore,
 * this endpoint decodes and streams the raw binary image buffer with appropriate Content-Type and caching headers.
 */
exports.characterShareImage = functions.https.onRequest(async (req, res) => {
  let sheetId = req.query.sheetId;
  if (!sheetId && req.path) {
    const parts = req.path.split("/").filter(Boolean);
    if (parts.length >= 2 && parts[0] === "share-image") {
      sheetId = parts[1];
    } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
      sheetId = parts[0];
    }
  }

  // Remove any file extensions if passed (e.g. .jpg, .png)
  if (sheetId && sheetId.includes(".")) {
    sheetId = sheetId.split(".")[0];
  }

  if (!sheetId || typeof sheetId !== "string" || sheetId.length > 128) {
    res.redirect(302, "https://engine.genesisrpg.com/images/og-image.jpg");
    return;
  }

  try {
    const snap = await admin.firestore().collection("public_characters").doc(sheetId).get();
    if (!snap.exists) {
      res.redirect(302, "https://engine.genesisrpg.com/images/og-image.jpg");
      return;
    }

    const char = snap.data() || {};
    const img = char.imageUrl || char.aiPortrait;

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
    } else if (img) {
      res.redirect(302, `https://engine.genesisrpg.com${img.startsWith("/") ? "" : "/"}${img}`);
      return;
    }

    // Fallback to canonical race image if available
    const rKey = (char.raceKey || "").toLowerCase();
    if (RACE_IMAGE_MAP[rKey]) {
      res.redirect(302, RACE_IMAGE_MAP[rKey]);
      return;
    }

    res.redirect(302, "https://engine.genesisrpg.com/images/og-image.jpg");
  } catch (err) {
    console.error("Error serving character share image:", err);
    res.redirect(302, "https://engine.genesisrpg.com/images/og-image.jpg");
  }
});
