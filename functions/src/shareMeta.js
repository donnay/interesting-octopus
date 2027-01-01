const {
  RACE_IMAGE_MAP,
  DEFAULT_OG_IMAGE,
  escapeHtml,
  resolveImageResponse
} = require("./shared");

function createShareHandlers({
  functions,
  admin,
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  isRecordSoftDeleted,
  classifyClientFamily,
  sendServerGa4Event
}) {
  const teamShareMetaHandler = async (req, res) => {
    let teamId = req.query.teamId;
    if (!teamId && req.path) {
      const parts = req.path.split("/").filter(Boolean);
      const teamIdx = parts.indexOf("team");
      if (teamIdx !== -1 && parts.length > teamIdx + 1) {
        teamId = parts[teamIdx + 1];
      } else if (parts.length >= 2 && parts[0] === "share") {
        teamId = parts[1];
      } else if (parts.length === 1 && parts[0] !== "" && parts[0] !== "index.html") {
        teamId = parts[0];
      }
    }

    if (teamId && teamId.includes(".")) {
      teamId = teamId.split(".")[0];
    }

    let teamName = "Genesis Operative Squad";
    let purpose = "Tactical character squad on the official Genesis RPG Engine.";
    let formationDate = "";
    let memberCount = 0;
    let membersSummary = "";
    let previewPhoto = DEFAULT_OG_IMAGE;
    let imageType = "image/jpeg";
    let recordFound = false;
    const canonicalUrl = `https://genesisrpg.com/machina${req.originalUrl || req.url}`;

    if (teamId && typeof teamId === "string" && teamId.length < 128) {
      try {
        const snap = await admin.firestore().collection("teams").doc(teamId).get();
        if (snap.exists && !isRecordSoftDeleted(snap.data())) {
          recordFound = true;
          const team = snap.data();
          teamName = team.name || teamName;
          purpose = team.purpose || purpose;
          formationDate = team.formationDate || "";
          const members = Array.isArray(team.members) ? team.members : [];
          memberCount = members.length;

          if (memberCount > 0) {
            const names = members
              .slice(0, 5)
              .map(
                (m) =>
                  `${m.name || "Operative"} (${m.raceKey || "Human"} ${m.occupationName || "Operative"})`
              );
            membersSummary = ` Operatives: ${names.join(", ")}${memberCount > 5 ? ` and ${memberCount - 5} more` : ""}.`;
          }

          const img = team.imageUrl;
          if (img && img.startsWith("data:")) {
            const match = img.match(/^data:([^;]+);base64,/);
            if (match) imageType = match[1];
            const ext =
              imageType === "image/png" ? ".png" : imageType === "image/webp" ? ".webp" : ".jpg";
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

    const title = `${escapeHtml(teamName)} — Genesis RPG Operative Squad (${memberCount} Operative${memberCount === 1 ? "" : "s"})`;
    const desc = `${escapeHtml(purpose)}${membersSummary ? " " + escapeHtml(membersSummary) : ""}${formationDate ? ` Formed: ${escapeHtml(formationDate)}.` : ""}`;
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
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    <meta name="twitter:image:alt" content="Group insignia and squad portrait of ${escapeHtml(teamName)}" />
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
    <script>
      window.location.replace('/machina/teams?teamId=${encodeURIComponent(teamId || "")}');
    </script>
  </body>
</html>`;

    res.set("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(html);
    await sendServerGa4Event(
      req,
      "share_link_unfurl",
      {
        engine_module: "share",
        share_type: "team",
        record_found: recordFound,
        mcp_client: classifyClientFamily(req.headers["user-agent"])
      },
      { timeoutMs: 800 }
    );
  };

  const characterShareMetaHandler = async (req, res) => {
    if (req.path && req.path.includes("/team")) {
      return teamShareMetaHandler(req, res);
    }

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

    let charName = "Genesis Character Sheet";
    let raceName = "Operative";
    let occupation = "Interstellar Adventurer";
    let bioSummary =
      "Explore detailed attributes, tactical combat trauma boxes, skills, and gear on the official Genesis RPG Engine.";
    let previewPhoto = DEFAULT_OG_IMAGE;
    let imageType = "image/jpeg";
    let recordFound = false;
    const rawPath = req.originalUrl || req.url || "";
    const cleanPath = rawPath.startsWith("/machina") ? rawPath : `/machina${rawPath}`;
    const canonicalUrl = `https://genesisrpg.com${cleanPath}`;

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
          recordFound = true;
          const char = resolvedChar;
          charName = char.name || charName;
          raceName = char.raceName || char.raceKey || raceName;
          occupation =
            char.vitals?.occupationName || char.vitals?.occupation || char.occupation || occupation;

          const sex = char.sex || "";
          const age = char.vitals?.age ? `${char.vitals.age} yrs` : "";
          const bioDetails = [raceName, occupation, sex, age].filter(Boolean).join(" • ");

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

          const img = char.imageUrl || char.aiPortrait;
          if (img && img.startsWith("data:")) {
            const match = img.match(/^data:([^;]+);base64,/);
            if (match) imageType = match[1];
            const ext =
              imageType === "image/png" ? ".png" : imageType === "image/webp" ? ".webp" : ".jpg";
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
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    <meta name="twitter:image:alt" content="Portrait of ${escapeHtml(charName)}" />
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
    <script>
      window.location.replace('/machina/character/${encodeURIComponent(sheetId || "")}');
    </script>
  </body>
</html>`;

    res.set("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(html);
    await sendServerGa4Event(
      req,
      "share_link_unfurl",
      {
        engine_module: "share",
        share_type: "character",
        record_found: recordFound,
        mcp_client: classifyClientFamily(req.headers["user-agent"])
      },
      { timeoutMs: 800 }
    );
  };

  const characterShareImageHandler = async (req, res) => {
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

    if (sheetId && sheetId.includes(".")) {
      sheetId = sheetId.split(".")[0];
    }

    if (!sheetId || typeof sheetId !== "string" || sheetId.length > 128) {
      res.redirect(302, DEFAULT_OG_IMAGE);
      return;
    }

    try {
      const canonMatch = findCanonicalPersonality(sheetId);
      const snap = await admin.firestore().collection("public_characters").doc(sheetId).get();
      if (snap.exists && isRecordSoftDeleted(snap.data())) {
        res.redirect(302, DEFAULT_OG_IMAGE);
        return;
      }
      if (!snap.exists && !canonMatch) {
        res.redirect(302, DEFAULT_OG_IMAGE);
        return;
      }

      const rawSnapData = snap.exists ? { ...snap.data(), id: snap.id } : null;
      const char = canonMatch
        ? mergeSingleCanonicalWithOverride(canonMatch, rawSnapData)
        : rawSnapData || {};
      let img = char.imageUrl || char.aiPortrait;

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
            if (matchMember?.imageUrl) img = matchMember.imageUrl;
          }
        } catch (teamErr) {
          console.warn("Team image fallback skipped:", teamErr);
        }
      }

      if (resolveImageResponse(img, res)) return;

      const rKey = (char.raceKey || "").toLowerCase();
      if (RACE_IMAGE_MAP[rKey]) {
        res.redirect(302, RACE_IMAGE_MAP[rKey]);
        return;
      }
      res.redirect(302, DEFAULT_OG_IMAGE);
    } catch (err) {
      console.error("Error serving character share image:", err);
      res.redirect(302, DEFAULT_OG_IMAGE);
    }
  };

  const teamShareImageHandler = async (req, res) => {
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

    if (teamId && teamId.includes(".")) {
      teamId = teamId.split(".")[0];
    }

    if (!teamId || typeof teamId !== "string" || teamId.length > 128) {
      res.redirect(302, DEFAULT_OG_IMAGE);
      return;
    }

    try {
      const snap = await admin.firestore().collection("teams").doc(teamId).get();
      if (!snap.exists || isRecordSoftDeleted(snap.data())) {
        res.redirect(302, DEFAULT_OG_IMAGE);
        return;
      }

      const team = snap.data() || {};
      if (resolveImageResponse(team.imageUrl, res)) return;
      res.redirect(302, DEFAULT_OG_IMAGE);
    } catch (err) {
      console.error("Error serving team share image:", err);
      res.redirect(302, DEFAULT_OG_IMAGE);
    }
  };

  const characterShareMeta = functions.https.onRequest(
    { memory: "256MiB", maxInstances: 10, concurrency: 40, secrets: ["GA4_MP_API_SECRET"] },
    characterShareMetaHandler
  );
  characterShareMeta._handler = characterShareMetaHandler;

  const characterShareImage = functions.https.onRequest(
    { memory: "256MiB", maxInstances: 10, concurrency: 40 },
    characterShareImageHandler
  );
  characterShareImage._handler = characterShareImageHandler;

  const teamShareMeta = functions.https.onRequest(
    { memory: "256MiB", maxInstances: 10, concurrency: 40, secrets: ["GA4_MP_API_SECRET"] },
    teamShareMetaHandler
  );
  teamShareMeta._handler = teamShareMetaHandler;

  const teamShareImage = functions.https.onRequest(
    { memory: "256MiB", maxInstances: 10, concurrency: 40 },
    teamShareImageHandler
  );
  teamShareImage._handler = teamShareImageHandler;

  return {
    characterShareMeta,
    characterShareImage,
    teamShareMeta,
    teamShareImage
  };
}

module.exports = { createShareHandlers };
