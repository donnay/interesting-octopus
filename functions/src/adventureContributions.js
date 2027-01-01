const crypto = require("crypto");
const { unpackCallableRequest } = require("./shared");

const GITLAB_PROJECT_ID = "80217155";
const GITLAB_API_BASE = "https://gitlab.com/api/v4";
const MAX_PAYLOAD_BYTES = 200 * 1024;
const MAX_MRS_PER_24H = 3;
const WINDOW_MS = 24 * 60 * 60 * 1000;
const VALID_FORMATS = new Set(["standard", "mini_zine", "digital_tape"]);

function slugify(raw) {
  return String(raw || "custom-adventure")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "custom-adventure";
}

function validateContributionPayload(record) {
  const errors = [];
  if (!record || typeof record !== "object") {
    return ["Adventure payload must be a JSON object."];
  }
  const serialized = JSON.stringify(record);
  if (Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
    errors.push("Adventure payload exceeds the 200 KB contribution limit.");
  }
  const title = String(record.title || "").trim();
  if (!title || title.length > 200) {
    errors.push("Title is required and must be 1–200 characters.");
  }
  const format = String(record.format || "standard");
  if (!VALID_FORMATS.has(format)) {
    errors.push("Format must be standard, mini_zine, or digital_tape.");
  }
  if (format === "digital_tape") {
    const cart = record.tapeCartridge;
    if (!cart || typeof cart !== "object") {
      errors.push("Digital Tape contributions must include a tapeCartridge object.");
    } else {
      if (!cart.initialNodeId) errors.push("tapeCartridge.initialNodeId is required.");
      if (!cart.nodes || typeof cart.nodes !== "object" || Object.keys(cart.nodes).length < 1) {
        errors.push("tapeCartridge.nodes must include at least 1 scene node.");
      }
      if (!cart.crewTemplates || typeof cart.crewTemplates !== "object" || Object.keys(cart.crewTemplates).length < 1) {
        errors.push("tapeCartridge.crewTemplates must include at least 1 crew specialist.");
      }
    }
  } else {
    if (!Array.isArray(record.scenes) || record.scenes.length < 1) {
      errors.push("Standard and Mini-Zine contributions must include at least 1 scene.");
    }
  }
  return errors;
}

function createAdventureContributionHandlers({ functions, admin, fetchImpl = globalThis.fetch, nowFn = () => Date.now() }) {
  async function handler(requestOrData, legacyContext) {
    const { data, context } = unpackCallableRequest(requestOrData, legacyContext);
    if (!context.auth || !context.auth.uid) {
      throw new functions.https.HttpsError("unauthenticated", "Sign in with Google or Email to submit a GitLab Merge Request.");
    }
    if (context.auth.token?.firebase?.sign_in_provider === "anonymous") {
      throw new functions.https.HttpsError("permission-denied", "Anonymous guest sessions cannot submit GitLab Merge Requests. Please sign in with a registered account.");
    }

    const record = data?.record;
    const validationErrors = validateContributionPayload(record);
    if (validationErrors.length > 0) {
      throw new functions.https.HttpsError("invalid-argument", validationErrors.join(" "));
    }

    const token = String(process.env.GITLAB_CONTRIBUTION_TOKEN || "").trim();
    if (!token) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "One-click GitLab MR submission is not yet configured on this server (missing GITLAB_CONTRIBUTION_TOKEN). Use 'Export for Repo Commit' or 'Submit for Community Shelf' instead."
      );
    }

    const db = admin.firestore();
    const uid = context.auth.uid;
    const now = nowFn();
    const limitRef = db.collection("adventureMrLimits").doc(uid);
    const limitSnap = await limitRef.get();
    const prevTimestamps = Array.isArray(limitSnap.exists ? limitSnap.data()?.timestamps : null)
      ? limitSnap.data().timestamps.filter((ts) => typeof ts === "number" && now - ts < WINDOW_MS)
      : [];

    if (prevTimestamps.length >= MAX_MRS_PER_24H) {
      throw new functions.https.HttpsError(
        "resource-exhausted",
        `Rate limit reached: you can submit up to ${MAX_MRS_PER_24H} community Merge Requests per 24 hours.`
      );
    }

    const slug = slugify(record.tapeSlug || record.id || record.title);
    const shortId = crypto.randomBytes(3).toString("hex");
    const branchName = `contrib/adventure-${slug}-${shortId}`;
    const authorLabel = String(
      context.auth.token?.name ||
      (context.auth.token?.email ? String(context.auth.token.email).split("@")[0] : null) ||
      `gm-${uid.slice(0, 8)}`
    ).slice(0, 80);

    const headers = {
      "Content-Type": "application/json",
      "PRIVATE-TOKEN": token
    };

    const glFetch = async (endpoint, payload) => {
      const res = await fetchImpl(`${GITLAB_API_BASE}/projects/${GITLAB_PROJECT_ID}${endpoint}`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });
      const text = await res.text();
      let json;
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        json = { raw: text };
      }
      if (!res.ok) {
        const msg = json?.message || json?.error || `GitLab API HTTP ${res.status}`;
        throw new functions.https.HttpsError("internal", `GitLab MR submission failed: ${typeof msg === "string" ? msg : JSON.stringify(msg)}`);
      }
      return json;
    };

    // 1. Create contribution branch from master
    await glFetch("/repository/branches", {
      branch: branchName,
      ref: "master"
    });

    // 2. Build commit actions (sanitized JSON cartridge + optional Markdown stub for mini_zine)
    const cleanRecord = {
      ...record,
      id: slug,
      isCanon: false,
      visibility: "pending_review",
      contributedBy: authorLabel,
      contributedAt: new Date(now).toISOString()
    };
    const actions = [
      {
        action: "create",
        file_path: `contributions/adventures/${slug}-${shortId}.json`,
        content: `${JSON.stringify(cleanRecord, null, 2)}\n`
      }
    ];
    if (record.format === "mini_zine") {
      const mdLines = [
        `# ${record.title}`,
        "",
        `> Community Mini-Zine submitted by **${authorLabel}** via theEngine GM Adventure Studio.`,
        "",
        record.summary || "",
        "",
        ...(Array.isArray(record.scenes)
          ? record.scenes.flatMap((s, idx) => [
              `## Scene ${idx + 1}: ${s.title || "Untitled Scene"}`,
              s.location ? `**Location:** ${s.location}` : "",
              s.readAloud ? `\n> ${s.readAloud}\n` : "",
              s.purpose || "",
              ""
            ])
          : [])
      ];
      actions.push({
        action: "create",
        file_path: `contributions/adventures/${slug}-${shortId}.md`,
        content: `${mdLines.join("\n").trim()}\n`
      });
    }

    await glFetch("/repository/commits", {
      branch: branchName,
      commit_message: `feat(adventures): community ${record.format} contribution "${record.title}" by ${authorLabel}`,
      actions
    });

    // 3. Open Merge Request targeting master
    const mr = await glFetch("/merge_requests", {
      source_branch: branchName,
      target_branch: "master",
      title: `Community Adventure: ${record.title} (${record.format})`,
      description: [
        `Submitted via **theEngine GM Adventure Studio** (\`/machina/adventure/studio\`).`,
        "",
        `- **Author:** ${authorLabel}`,
        `- **Format:** \`${record.format}\``,
        `- **Slug:** \`${slug}\``,
        `- **Summary:** ${record.summary || "_None provided_"}`,
        "",
        "Please review schema validity and canon guidelines before merging."
      ].join("\n"),
      labels: "community-adventure",
      remove_source_branch: true
    });

    await limitRef.set(
      {
        timestamps: [...prevTimestamps, now],
        updatedAt: new Date(now).toISOString()
      },
      { merge: true }
    );

    return {
      ok: true,
      mrUrl: mr.web_url || `https://gitlab.com/theengine-public/interesting-octopus/-/merge_requests/${mr.iid || ""}`,
      iid: mr.iid || null,
      branchName
    };
  }

  const submitAdventureMergeRequest = functions.https.onCall(
    {
      memory: "256MiB",
      maxInstances: 5,
      secrets: ["GITLAB_CONTRIBUTION_TOKEN"]
    },
    handler
  );

  return {
    submitAdventureMergeRequest,
    _handler: handler,
    validateContributionPayload
  };
}

module.exports = {
  createAdventureContributionHandlers,
  validateContributionPayload
};
