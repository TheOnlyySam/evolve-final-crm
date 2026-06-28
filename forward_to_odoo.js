import crypto from "crypto";

export default defineComponent({
  async run({ steps }) {
    const triggerEvent = steps.trigger?.event || {};
    let received = triggerEvent;

    if (typeof triggerEvent.body === "string") {
      try {
        received = JSON.parse(triggerEvent.body);
      } catch {
        received = triggerEvent;
      }
    } else if (triggerEvent.body && typeof triggerEvent.body === "object") {
      received = triggerEvent.body;
    }

    let payload = null;

    // Full Meta webhook payload.
    if (Array.isArray(received.entry)) {
      payload = received;
    }

    // Pipedream has exposed Meta's entry[0] object directly.
    if (!payload && Array.isArray(received.changes) && received.id) {
      payload = {
        object: "whatsapp_business_account",
        entry: [received],
      };
    }

    if (!payload) {
      return {
        forwarded: false,
        reason: "Unrecognized WhatsApp webhook shape",
        receivedKeys: Object.keys(received || {}),
        hasChangesArray: Array.isArray(received.changes),
        hasId: Boolean(received.id),
      };
    }

    const callbackUrl = String(process.env.ODOO_WHATSAPP_CALLBACK_URL || "").trim();
    const appSecret = String(process.env.WHATSAPP_APP_SECRET || "").trim();

    if (!callbackUrl) {
      return { forwarded: false, reason: "Missing ODOO_WHATSAPP_CALLBACK_URL" };
    }

    if (!appSecret) {
      return { forwarded: false, reason: "Missing WHATSAPP_APP_SECRET" };
    }

    try {
      const rawBody = JSON.stringify(payload);
      const signature = "sha256=" + crypto
        .createHmac("sha256", appSecret)
        .update(rawBody, "utf8")
        .digest("hex");

      const response = await fetch(callbackUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Hub-Signature-256": signature,
        },
        body: rawBody,
      });

      const responseText = await response.text();

      return {
        forwarded: response.ok,
        status: response.status,
        odooResponse: responseText.slice(0, 500),
        reconstructedEnvelope: !Array.isArray(received.entry),
        entryId: String(payload.entry?.[0]?.id || ""),
        changes: payload.entry?.[0]?.changes?.length || 0,
        signedForOdoo: true,
      };
    } catch (error) {
      return {
        forwarded: false,
        reason: String(error?.message || error),
      };
    }
  },
});