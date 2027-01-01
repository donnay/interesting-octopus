const { escapeHtml, isStaffEmail, unpackCallableRequest } = require("./shared");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createSendTeamInviteEmail({ functions, admin, mailgun, sendServerGa4Event }) {
  const handler = async (requestOrData, legacyContext) => {
    const { data, context } = unpackCallableRequest(requestOrData, legacyContext);
    if (!context || !context.auth || !context.auth.uid) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Sign in with a registered account to send squad invitations."
      );
    }

    const token = context.auth.token || {};
    if (token.firebase?.sign_in_provider === "anonymous") {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Registered account required to send squad invitation emails."
      );
    }

    const teamId = String(data?.teamId || "").trim();
    const targetEmail = String(data?.targetEmail || "").trim().toLowerCase();

    if (!teamId || !targetEmail || !EMAIL_RE.test(targetEmail)) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "A valid teamId and targetEmail are required."
      );
    }

    const teamSnap = await admin.firestore().collection("teams").doc(teamId).get();
    if (!teamSnap.exists) {
      throw new functions.https.HttpsError("not-found", "Squad not found.");
    }

    const team = teamSnap.data() || {};
    const callerUid = context.auth.uid;
    const callerEmail = String(token.email || "").trim().toLowerCase();
    const isStaff = token.email_verified === true && isStaffEmail(callerEmail);
    const isOwner = team.ownerId === callerUid;

    if (!isOwner && !isStaff) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Only the Squad Leader or an administrator can send squad invitation emails."
      );
    }

    const invitations = Array.isArray(team.invitations) ? team.invitations : [];
    const matchingInvite = invitations.find(
      (inv) =>
        String(inv?.targetEmail || "").trim().toLowerCase() === targetEmail &&
        inv?.status === "pending"
    );

    if (!matchingInvite) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "No matching pending invitation exists on this squad."
      );
    }

    const mgKey = (process.env.MAILGUN_API_KEY || "").trim();
    const mgDomain = (process.env.MAILGUN_DOMAIN || "").trim();
    const mgRegion = (process.env.MAILGUN_REGION || "US").trim();

    if (!mgKey || !mgDomain) {
      console.error(
        "Missing Mailgun secrets for team invite: KEY=" +
          (mgKey ? "set" : "MISSING") +
          ", DOMAIN=" +
          (mgDomain ? "set" : "MISSING")
      );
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

    const teamName = String(team.name || "Genesis RPG Squad").trim();
    const inviterLabel = String(
      token.name || token.email || matchingInvite.invitedBy || "A Genesis RPG Squad Leader"
    ).trim();
    const acceptUrl = "https://genesisrpg.com/machina/teams";

    const safeTeamName = escapeHtml(teamName);
    const safeInviter = escapeHtml(inviterLabel);
    const safeTargetEmail = escapeHtml(targetEmail);

    const textBody = [
      `You have been invited to join the Genesis RPG squad "${teamName}" in Caudex Machina (theEngine).`,
      "",
      `Invited by: ${inviterLabel}`,
      "",
      `To accept this invitation, sign in with ${targetEmail} at:`,
      acceptUrl,
      "",
      "— Genesis RPG (genesisrpg.com)"
    ].join("\n");

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #0b132b; color: #e2e8f0; border-radius: 12px; border: 1px solid #1e293b;">
        <p style="margin: 0 0 8px 0; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #38bdf8;">
          GENESIS RPG &bull; CAUDEX MACHINA
        </p>
        <h1 style="margin: 0 0 16px 0; font-size: 22px; color: #ffffff;">
          Squad Invitation: ${safeTeamName}
        </h1>
        <p style="margin: 0 0 14px 0; font-size: 14px; line-height: 1.6; color: #cbd5e1;">
          <strong>${safeInviter}</strong> has invited you to join the squad <strong>${safeTeamName}</strong> on <strong>theEngine</strong>.
        </p>
        <p style="margin: 0 0 22px 0; font-size: 13px; line-height: 1.5; color: #94a3b8;">
          Sign in (or register) using <strong>${safeTargetEmail}</strong> on the Squads page to accept your invitation and assign your operative.
        </p>
        <p style="margin: 0 0 24px 0;">
          <a href="${acceptUrl}" style="display: inline-block; padding: 12px 22px; background: #06b6d4; color: #020617; font-weight: 700; text-decoration: none; border-radius: 8px; font-size: 14px;">
            Open Squads &amp; Accept Invite &rarr;
          </a>
        </p>
        <p style="margin: 0; font-size: 11px; color: #64748b; border-top: 1px solid #1e293b; padding-top: 14px;">
          If the button doesn&rsquo;t work, paste this link into your browser: ${acceptUrl}
        </p>
      </div>
    `;

    const messageData = {
      from: `Genesis RPG Squads <noreply@${mgDomain}>`,
      to: [targetEmail],
      subject: `You're invited to join "${teamName}" on Genesis RPG`,
      text: textBody,
      html: htmlBody,
      ...(callerEmail ? { "h:Reply-To": callerEmail } : {})
    };

    try {
      const result = await client.messages.create(mgDomain, messageData);
      console.log("Team Invite Mailgun Success:", result?.id || "ok");
      await sendServerGa4Event(context?.rawRequest, "squad_invite_email_sent", {
        surface: "cloud_function"
      });
      return { success: true, id: result?.id || null };
    } catch (error) {
      console.error("Team Invite Mailgun Error:", {
        status: error?.status,
        message: error?.message,
        details: error?.details,
        domain: mgDomain,
        region: mgRegion
      });
      try {
        await sendServerGa4Event(
          context?.rawRequest,
          "squad_invite_email_error",
          {
            surface: "cloud_function",
            http_status: Number(error?.status) || 500
          },
          { timeoutMs: 800 }
        );
      } catch {}
      throw new functions.https.HttpsError(
        "internal",
        `Mailgun error: ${error?.message || "Failed to send email"} (${error?.status || 500})`
      );
    }
  };

  const fn = functions.https.onCall(
    {
      memory: "256MiB",
      maxInstances: 5,
      secrets: ["MAILGUN_API_KEY", "MAILGUN_DOMAIN", "MAILGUN_REGION", "GA4_MP_API_SECRET"]
    },
    handler
  );

  fn._handler = handler;
  return fn;
}

module.exports = { createSendTeamInviteEmail };
