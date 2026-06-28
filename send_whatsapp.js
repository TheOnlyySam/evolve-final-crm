export default defineComponent({
  async run({ steps, $ }) {
    const codeOut =
      steps.order_status_lookup?.$return_value ||
      steps.order_status?.$return_value ||
      steps.code?.$return_value ||
      {};
    let payload = null;
    if (codeOut.whatsappPayload && typeof codeOut.whatsappPayload === "object") {
      payload = codeOut.whatsappPayload;
    } else if (codeOut.whatsappPayloadJson) {
      try {
        payload = JSON.parse(codeOut.whatsappPayloadJson);
      } catch {
        payload = null;
      }
    }

    if (codeOut.skipSend || codeOut.error) {
      return $.flow.exit(`Skipping WhatsApp send: ${codeOut.error || "No reply needed"}`);
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return $.flow.exit("No WhatsApp payload found");
    }

    if (!payload.to) {
      return $.flow.exit("Skipping WhatsApp send: payload missing recipient number");
    }
    const res = await fetch("https://graph.facebook.com/v23.0/960262400498496/messages", {
      method: "POST",
      headers: {
        "Authorization": "Bearer EAAK9qudL0SwBQzYbsgbfUHpYhhoUwPeLJzaD9AZBkW5j0YMxzZCj2BXc1DQXyhndI9MHTvPO5jOzIUxgZCqxkKkebuZCzYi1pN631QNcPJOP0CxZCxkxC8TAmOJPmLF2FjwPHirws7cFJ3xh1YgolVxbK2Hp5aI9Yo4YZBEiWQdjJji2SxAZC0HQnYKklVXSAZDZD",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(JSON.stringify(data));
    }

    return {
      sender: {
        phone: codeOut.phone || "",
        name: codeOut.name || "",
        waId: codeOut.sender?.waId || "",
      },
      sentTo: payload.to,
      apiResponse: data,
    };
  },
});
