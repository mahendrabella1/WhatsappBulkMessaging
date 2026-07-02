const twilio = require("twilio");

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromPhone = process.env.TWILIO_WHATSAPP_NUMBER || "whatsapp:+14155238886";

const client = twilio(accountSid, authToken);

// Helper to format recipient phone number to Twilio's WhatsApp E.164 format
const formatToTwilioPhone = (phone) => {
  const clean = phone.trim().replace(/^whatsapp:/i, "");
  if (clean.startsWith("+")) {
    return `whatsapp:${clean}`;
  }
  return `whatsapp:+${clean}`;
};

// Helper to get public status callback URL (omits localhost to avoid Twilio validation crashes)
const getStatusCallback = () => {
  const url = process.env.STATUS_CALLBACK_URL;
  if (!url) return undefined;

  if (url.includes("localhost") || url.includes("127.0.0.1")) {
    console.warn("⚠️ STATUS_CALLBACK_URL contains 'localhost' or '127.0.0.1'. Twilio cannot send callbacks to local host. Omitting statusCallback.");
    return undefined;
  }
  return url;
};

// Send a template message
const sendTemplateMessage = async (to, templateName) => {
  const options = {
    from: fromPhone,
    to: formatToTwilioPhone(to),
  };

  // If the template name is a Content SID (starts with HX), use it.
  // Otherwise, use it as the template text (body) directly.
  if (templateName.startsWith("HX")) {
    options.contentSid = templateName;
  } else {
    options.body = templateName;
  }

  const callbackUrl = getStatusCallback();
  if (callbackUrl) {
    options.statusCallback = callbackUrl;
  }

  const message = await client.messages.create(options);
  return {
    messages: [{ id: message.sid }]
  };
};

// Send a template message with parameters
const sendTemplateWithParams = async (to, templateName, params = []) => {
  const options = {
    from: fromPhone,
    to: formatToTwilioPhone(to),
  };

  if (templateName.startsWith("HX")) {
    options.contentSid = templateName;
    if (params.length > 0) {
      const variables = {};
      params.forEach((p, index) => {
        variables[String(index + 1)] = p;
      });
      options.contentVariables = JSON.stringify(variables);
    }
  } else {
    // Substitute parameters into the template text (useful for Sandbox or manual text templates)
    let body = templateName;
    params.forEach((p, index) => {
      body = body.replace(new RegExp(`\\{\\{${index + 1}\\}\\}`, "g"), p);
    });
    options.body = body;
  }

  const callbackUrl = getStatusCallback();
  if (callbackUrl) {
    options.statusCallback = callbackUrl;
  }

  const message = await client.messages.create(options);
  return {
    messages: [{ id: message.sid }]
  };
};

// Send a free-text message
const sendTextMessage = async (to, text) => {
  const options = {
    from: fromPhone,
    to: formatToTwilioPhone(to),
    body: text,
  };

  const callbackUrl = getStatusCallback();
  if (callbackUrl) {
    options.statusCallback = callbackUrl;
  }

  const message = await client.messages.create(options);
  return {
    messages: [{ id: message.sid }]
  };
};

// Mark message as read
const markAsRead = async (messageId) => {
  if (!messageId || !messageId.startsWith("SM")) {
    return { success: false, message: "Invalid message ID for Twilio read-receipt" };
  }
  const response = await client.messages(messageId).update({ status: "read" });
  return { success: true, sid: response.sid };
};

// Get all approved templates from Twilio Content API
const getTemplates = async () => {
  try {
    const templates = await client.content.v1.contents.list({ limit: 50 });
    return {
      data: templates.map((t) => ({
        id: t.sid,
        name: t.friendlyName,
        types: t.types,
      })),
    };
  } catch (error) {
    console.error("Error fetching Twilio templates:", error.message);
    return { data: [] };
  }
};

module.exports = {
  sendTemplateMessage,
  sendTemplateWithParams,
  sendTextMessage,
  markAsRead,
  getTemplates,
};
