const axios = require("axios");

const BASE_URL = `https://graph.facebook.com/v23.0`;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;

const headers = () => ({
  Authorization: `Bearer ${ACCESS_TOKEN}`,
  "Content-Type": "application/json",
});

// Send a template message
const sendTemplateMessage = async (to, templateName, languageCode = "en") => {
  const body = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
    },
  };

  const response = await axios.post(
    `${BASE_URL}/${PHONE_NUMBER_ID}/messages`,
    body,
    { headers: headers() }
  );

  return response.data;
};

// Send a template message with parameters
const sendTemplateWithParams = async (to, templateName, params = [], languageCode = "en") => {
  const components = [];

  if (params.length > 0) {
    components.push({
      type: "body",
      parameters: params.map((p) => ({ type: "text", text: p })),
    });
  }

  const body = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(components.length > 0 && { components }),
    },
  };

  const response = await axios.post(
    `${BASE_URL}/${PHONE_NUMBER_ID}/messages`,
    body,
    { headers: headers() }
  );

  return response.data;
};

// Send a free-text message (only for contacts who messaged within 24 hrs)
const sendTextMessage = async (to, text) => {
  const body = {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body: text },
  };

  const response = await axios.post(
    `${BASE_URL}/${PHONE_NUMBER_ID}/messages`,
    body,
    { headers: headers() }
  );

  return response.data;
};

// Mark message as read
const markAsRead = async (messageId) => {
  const body = {
    messaging_product: "whatsapp",
    status: "read",
    message_id: messageId,
  };

  const response = await axios.post(
    `${BASE_URL}/${PHONE_NUMBER_ID}/messages`,
    body,
    { headers: headers() }
  );

  return response.data;
};

// Get all approved templates
const getTemplates = async () => {
  const WABA_ID = process.env.WABA_ID;
  const response = await axios.get(
    `${BASE_URL}/${WABA_ID}/message_templates?status=APPROVED`,
    { headers: headers() }
  );
  return response.data;
};

module.exports = {
  sendTemplateMessage,
  sendTemplateWithParams,
  sendTextMessage,
  markAsRead,
  getTemplates,
};
