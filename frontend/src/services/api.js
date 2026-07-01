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

// Messaging
export const sendBulkMessages = (data) => api.post("/send-bulk", data);
export const sendSingleMessage = (data) => api.post("/send-message", data);

// Templates
export const getTemplates = () => api.get("/templates");

// Campaigns
export const getCampaigns = () => api.get("/campaigns");

// Conversations & Messages
export const getConversations = (params = {}) =>
  api.get("/conversations", { params });

export const getMessages = (phone, params = {}) =>
  api.get(`/messages/${phone}`, { params });

// Stats
export const getStats = () => api.get("/stats");

export default api;
