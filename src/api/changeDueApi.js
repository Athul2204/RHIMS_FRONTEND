// src/api/changeDueApi.js — Stage 6C: change due (excess cash). ON-SCREEN ONLY — nothing here is ever printed (R15).
import API from "./index";
import { ApiError } from "./clinicalApi";

const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (e) {
    if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
    const d = e.response.data;
    const msg = typeof d === "string" ? d : (d?.error ?? d?.detail ?? d?.message ?? fallback);
    throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
  }
};
const R = "/reception/change-due";

export const listPendingChange = (params = {}) => call(() => API.get(`${R}/pending/`, { params }), "Could not load change due");
export const lookupChange = (params) => call(() => API.get(`${R}/lookup/`, { params }), "Could not check change due");
export const returnChange = (id, body = {}) => call(() => API.post(`${R}/${id}/return/`, body), "Could not mark as returned");
export const adjustChange = (id, body) => call(() => API.post(`${R}/${id}/adjust/`, body), "Could not adjust");
export const writeOffChange = (id, body) => call(() => API.post(`${R}/${id}/write-off/`, body), "Could not write off");
export const getCashReport = (date) => call(() => API.get(`${R}/cash-report/`, { params: date ? { date } : {} }), "Could not load the cash report");
