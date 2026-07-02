import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 30000,
});

// Contacts
export const uploadContacts = (formData) =>
  api.post("/contacts/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const getContacts = (params = {}) => api.get("/contacts", { params });

export const updateContactLabel = (id, label) =>
  api.patch(`/contacts/${id}/label`, { label });

export const deleteContact = (id) => api.delete(`/contacts/${id}`);
export const toggleImportantContact = (phone, isImportant) =>
  api.patch(`/contacts/important/${phone}`, { isImportant });

// Messaging
export const sendBulkMessages = (data) => api.post("/send-bulk", data);
export const sendSingleMessage = (data) => api.post("/send-message", data);

// Templates
export const getTemplates = () => api.get("/templates");

// Campaigns
export const getCampaigns = () => api.get("/campaigns");
export const getCampaignMessages = (id) => api.get(`/campaigns/${id}/messages`);

// Conversations & Messages
export const getConversations = (params = {}) =>
  api.get("/conversations", { params });

export const getMessages = (phone, params = {}) =>
  api.get(`/messages/${phone}`, { params });

// Stats
export const getStats = () => api.get("/stats");

// Settings
export const getSettings = () => api.get("/settings");
export const updateSettings = (data) => api.post("/settings", data);

export default api;
