// src/api/stayBillsApi.js — Stage 6A: stay account, daily interim bills, discharge bill, print documents.
//   pharmacist / admin / manager: /pharmacist/stay-bills/...   reception (read-only): /reception/stay-bills/...
import API from "./index";
import { ApiError } from "./clinicalApi";

const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (e) {
    if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
    const d = e.response.data;
    const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
    throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
  }
};

const base = (role) => (role === "reception" ? "/reception/stay-bills" : "/pharmacist/stay-bills");

export const getStayList = (role = "pharmacist", params = {}) =>
  call(() => API.get(`${base(role)}/stays/`, { params }), "Could not load the stays");
export const getStayAccount = (consultationId, role = "pharmacist") =>
  call(() => API.get(`${base(role)}/stays/${consultationId}/`), "Could not load the stay account");
export const generateDischargeBill = (consultationId) =>
  call(() => API.post(`/pharmacist/stay-bills/stays/${consultationId}/generate-final/`), "Could not generate the discharge bill");
export const issueStayBill = (billId) =>
  call(() => API.post(`/pharmacist/stay-bills/${billId}/issue/`), "Could not issue the bill");
// layout = "detailed" | "summary" (D12). NOT "format": DRF reserves that query name.
export const getBillDocument = (billId, layout = "summary", role = "pharmacist") =>
  call(() => API.get(`${base(role)}/${billId}/document/`, { params: { layout } }), "Could not load the bill");
