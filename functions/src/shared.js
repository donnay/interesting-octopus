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

const DEFAULT_OG_IMAGE = "https://genesisrpg.com/machina/images/og-image.jpg";

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isStaffEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  return normalized.endsWith("@theengine.com") || normalized === "kevindclarke@gmail.com";
}

function unpackCallableRequest(requestOrData, legacyContext) {
  if (legacyContext !== undefined) {
    return { data: requestOrData, context: legacyContext };
  }
  const req = requestOrData && typeof requestOrData === "object" ? requestOrData : {};
  return { data: req.data, context: req };
}

function assertStaffAuth(context, functions, unauthMessage = "Authentication required.") {
  if (!context || !context.auth || !context.auth.token) {
    throw new functions.https.HttpsError("unauthenticated", unauthMessage);
  }
  const emailVerified = context.auth.token.email_verified === true;
  if (!emailVerified || !isStaffEmail(context.auth.token.email)) {
    throw new functions.https.HttpsError("permission-denied", "Administrator clearance required.");
  }
}

function resolveImageResponse(img, res) {
  if (img && img.startsWith("data:")) {
    const match = img.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      const mimeType = match[1];
      const imageBuffer = Buffer.from(match[2], "base64");
      res.set("Content-Type", mimeType);
      res.set("Content-Length", imageBuffer.length);
      res.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
      res.status(200).send(imageBuffer);
      return true;
    }
  } else if (img && (img.startsWith("http://") || img.startsWith("https://"))) {
    res.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
    res.redirect(302, img);
    return true;
  } else if (img && img.startsWith("/images/")) {
    res.redirect(302, `https://genesisrpg.com${img}`);
    return true;
  } else if (img) {
    res.redirect(302, `https://genesisrpg.com/machina${img.startsWith("/") ? "" : "/"}${img}`);
    return true;
  }
  return false;
}

module.exports = {
  RACE_IMAGE_MAP,
  DEFAULT_OG_IMAGE,
  escapeHtml,
  isStaffEmail,
  unpackCallableRequest,
  assertStaffAuth,
  resolveImageResponse
};
