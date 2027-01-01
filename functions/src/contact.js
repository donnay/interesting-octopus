const { unpackCallableRequest } = require("./shared");

function createSendContactEmail({ functions, mailgun, sendServerGa4Event }) {
  const handler = async (requestOrData, legacyContext) => {
    const { data, context } = unpackCallableRequest(requestOrData, legacyContext);
    const { name, email, message } = data || {};

    if (!name || !email || !message) {
      throw new functions.https.HttpsError("invalid-argument", "Missing required fields.");
    }

    const mgKey = (process.env.MAILGUN_API_KEY || "").trim();
    const mgDomain = (process.env.MAILGUN_DOMAIN || "").trim();
    const mgRegion = (process.env.MAILGUN_REGION || "US").trim();

    if (!mgKey || !mgDomain) {
      console.error(
        "Missing Mailgun secrets: KEY=" +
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
      try {
        await sendServerGa4Event(
          context?.rawRequest,
          "contact_form_error",
          {
            surface: "cloud_function",
            http_status: Number(error?.status) || 500
          },
          { timeoutMs: 800 }
        );
      } catch {}
      throw new functions.https.HttpsError(
        "internal",
        `Mailgun error: ${error.message} (${error.status})`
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

module.exports = { createSendContactEmail };
