// src/modules/pharmacist/api/usageApi.js — Stage 7: patient-wise Usage tab.
// Voiding reuses voidTreatmentLine from api/clinicalApi.js (the same endpoint as the Treatment bills page).
import API from "../../../api";
import { ApiError } from "../../../api/clinicalApi";

const fail = (e, fallback) => {
  if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
  const d = e.response.data;
  const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
  throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
};
const get = async (url, params) => { try { return (await API.get(url, { params })).data; } catch (e) { fail(e, "Failed to load."); } };
const post = async (url, body = {}) => { try { return (await API.post(url, body)).data; } catch (e) { fail(e, "Failed to save."); } };

/** Left list. params: { filter: all|today|observation|ip|op|walkin, q } */
export const getUsagePatients = (params = {}) => get("/pharmacist/usage/patients/", params);
/** Right panel: { header, bills, lines } for one consultation. */
export const getUsagePatient = (consultationId) => get(`/pharmacist/usage/patients/${consultationId}/`);
/** Pharmacist adds a supply item for the patient. body: { item_id, quantity, used_at?, note?, reason?, client_key } */
export const addUsageItem = (consultationId, body) => post(`/pharmacist/usage/patients/${consultationId}/add-item/`, body);
/** By Item: history of one supply item with patient / stay / nurse. */
export const getUsageByItem = (itemId, params = {}) => get("/pharmacist/usage/by-item/", { item: itemId, ...params });
