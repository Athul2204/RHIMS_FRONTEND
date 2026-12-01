// src/api/dischargeApi.js — Stage 8: discharge (doctor), waivers (doctor / pharmacy / reception / manager), discharge board.
import API from "./index";
import { ApiError } from "./clinicalApi";

const fail = (e, fallback) => {
  if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
  const d = e.response.data;
  const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
  throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
};
const get = async (url, params) => { try { return (await API.get(url, { params })).data; } catch (e) { fail(e, "Failed to load."); } };
const post = async (url, body = {}) => { try { return (await API.post(url, body)).data; } catch (e) { fail(e, "Failed to save."); } };
const put = async (url, body = {}) => { try { return (await API.put(url, body)).data; } catch (e) { fail(e, "Failed to save."); } };

const d = (stayId) => `/clinical/stays/${stayId}/discharge/`;

// doctor
export const getDischarge = (stayId) => get(d(stayId));
export const initiateDischarge = (stayId, outcome, note = "") => post(`${d(stayId)}initiate/`, { outcome, note });
export const cancelDischarge = (stayId, reason) => post(`${d(stayId)}cancel/`, { reason });
export const saveDischargeSummary = (stayId, body) => put(`${d(stayId)}summary/`, body);
export const prepareDischargeBill = (stayId) => post(`${d(stayId)}prepare-bill/`);
export const completeDischarge = (stayId) => post(`${d(stayId)}complete/`);
export const getDischargeDocument = (stayId) => get(`${d(stayId)}document/`);

// waivers
export const WAIVER_CATEGORIES = [
  ["PATIENT_UNABLE", "Patient unable to pay"], ["BILLING_ERROR", "Billing error"],
  ["GOODWILL", "Goodwill / complaint"], ["EMERGENCY", "Emergency"], ["OTHER", "Other"],
];
export const requestWaiver = (body) => post("/pharmacist/waivers/", body);
export const getWaivers = (params = {}) => get("/pharmacist/waivers/", params);
export const decideWaiver = (id, decision, body = {}) => post(`/pharmacist/waivers/${id}/${decision}/`, body);

// pharmacy / reception / manager: who is waiting to leave and whether the gate is clear
export const getDischargeBoard = () => get("/pharmacist/discharge/pending/");
