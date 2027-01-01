function createPublicDirectoryFeed({
  functions,
  admin,
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  mergeCanonicalWithPublicCharacters,
  isRecordSoftDeleted,
  classifyClientFamily = () => "unknown",
  sendServerGa4Event = async () => ({ sent: false })
}) {
  const emitFeedTelemetry = async (req, feedType, statusCode) => {
    if (req.method !== "GET" || typeof sendServerGa4Event !== "function") return;
    try {
      await sendServerGa4Event(
        req,
        "directory_feed_fetch",
        {
          engine_module: "directory_api",
          feed_type: feedType,
          http_status: statusCode,
          mcp_client: classifyClientFamily(req.headers?.["user-agent"])
        },
        { timeoutMs: 800 }
      );
    } catch {}
  };

  const handler = async (req, res) => {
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
      const sec =
        updatedAt._seconds ||
        updatedAt.seconds ||
        (updatedAt.toMillis ? Math.floor(updatedAt.toMillis() / 1000) : 0);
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
          if (
            m &&
            typeof m.imageUrl === "string" &&
            m.imageUrl.startsWith("data:") &&
            m.imageUrl.length > 35000 &&
            m.characterId
          ) {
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
          await emitFeedTelemetry(req, "character", 404);
          return;
        }
        if (!snap.exists && !canonMatch) {
          res.set("Cache-Control", "public, max-age=30, s-maxage=60");
          res.status(404).json({ character: null });
          await emitFeedTelemetry(req, "character", 404);
          return;
        }
        const rawSnapData = snap.exists ? { ...snap.data(), id: snap.id } : null;
        const resolved = canonMatch
          ? mergeSingleCanonicalWithOverride(canonMatch, rawSnapData)
          : rawSnapData || {};
        res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
        res.status(200).json({ character: slimCharacter(resolved.id || sheetId, resolved) });
        await emitFeedTelemetry(req, "character", 200);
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
        await emitFeedTelemetry(req, "teams", 200);
        return;
      }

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
      await emitFeedTelemetry(req, "characters", 200);
    } catch (err) {
      console.error("Error in publicDirectoryFeed:", err);
      res.status(500).json({ error: "Failed to load public directory feed" });
    }
  };

  const fn = functions.https.onRequest(
    {
      memory: "256MiB",
      maxInstances: 10,
      concurrency: 40,
      secrets: ["GA4_MP_API_SECRET"]
    },
    handler
  );
  fn._handler = handler;
  return fn;
}

module.exports = { createPublicDirectoryFeed };
