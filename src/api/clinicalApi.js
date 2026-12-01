// src/api/clinicalApi.js
// Stage 2 — orders, tasks, vitals, notes. Shared by the doctor and nurse modules
// (the backend decides what each role may do). Nothing here ever receives a price.
import API from "./index";

export class ApiError extends Error {
  constructor(message, { code, status, network, data } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.network = !!network;
    this.data = data ?? {};
  }
}

const fail = (e, fallback) => {
  if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
  const d = e.response.data;
  const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
  throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
};

const get = async (url, params) => {
  try { return (await API.get(url, { params })).data; } catch (e) { fail(e, "Failed to load."); }
};
const post = async (url, body = {}) => {
  try { return (await API.post(url, body)).data; } catch (e) { fail(e, "Failed to save."); }
};
const patch = async (url, body = {}) => {
  try { return (await API.patch(url, body)).data; } catch (e) { fail(e, "Failed to save."); }
};
const put = async (url, body = {}) => {
  try { return (await API.put(url, body)).data; } catch (e) { fail(e, "Failed to save."); }
};
const del = async (url) => {
  try { return (await API.delete(url)).data; } catch (e) { fail(e, "Failed to delete."); }
};

// chart / lists
export const getChart = (cid, params) => get(`/clinical/consultations/${cid}/chart/`, params);
// Stage 9: per-sign series for the vitals trend chart (doctor and nurse; no prices exist in this data).
export const getVitalsTrend = (cid, hours = 24) => get(`/clinical/consultations/${cid}/vitals-trend/`, { hours });
export const getOrders = (consultation, params = {}) => get("/clinical/orders/", { consultation, ...params });
export const getVitals = (consultation) => get("/clinical/vitals/", { consultation });
export const getNotes = (consultation) => get("/clinical/notes/", { consultation });
export const getProcedureCatalog = (q = "") => get("/clinical/procedures/", q ? { q } : {});
export const getClinicalMedicines = (q = "", consultation) => get("/clinical/medicines/", { ...(q ? { q } : {}), ...(consultation ? { consultation } : {}) });
export const getClinicalSupplies = (q = "") => get("/clinical/supplies/", q ? { q } : {});
export const getClinicalAlerts = () => get("/clinical/alerts/");

// doctor
export const createOrder = (body) => post("/clinical/orders/", body);
export const editOrder = (id, body) => patch(`/clinical/orders/${id}/`, body);
export const stopOrder = (id, reason = "") => post(`/clinical/orders/${id}/stop/`, { reason });
export const acknowledgeOrder = (id) => post(`/clinical/orders/${id}/acknowledge/`);
export const getAssociatedItems = (id) => get(`/clinical/orders/${id}/associated-items/`);
export const updateAssociatedItems = (id, associated_items) => put(`/clinical/orders/${id}/associated-items/`, { associated_items });
export const getOrderExecutionHistory = (id) => get(`/clinical/orders/${id}/execution-history/`);

// both
export const addVitals = (body) => post("/clinical/vitals/", body);
export const addNote = (body) => post("/clinical/notes/", body);

// Task 5 — manual nursing instructions (doctor writes / edits / closes; nurse adds entries)
export const getStayInstructions = (stayId) => get(`/clinical/stays/${stayId}/instructions/`);
export const addInstruction = (stayId, text) => post(`/clinical/stays/${stayId}/instructions/`, { text });
export const editInstruction = (id, text) => patch(`/clinical/instructions/${id}/`, { text });
export const closeInstruction = (id) => post(`/clinical/instructions/${id}/close/`);
export const addInstructionEntry = (id, body) => post(`/clinical/instructions/${id}/entries/`, body);

// nurse
export const getNurseTasks = (params = {}) => get("/nurse/tasks/", params);
export const completeTask = (id, body) => post(`/nurse/tasks/${id}/complete/`, body);
export const undoCompletion = (id, reason) => post(`/nurse/completions/${id}/undo/`, { reason });
export const givePrn = (orderId, body = {}) => post(`/nurse/orders/${orderId}/give-prn/`, body);
export const addNurseProcedure = (body) => post("/nurse/orders/procedure/", body);
export const requestBackdate = (body) => post("/nurse/backdate-requests/", body);
export const getNurseAlerts = () => get("/nurse/alerts/");
export const getMyBackdateRequests = () => get("/nurse/backdate-requests/");

// pharmacist / manager — late-entry (backdate) approvals
export const getBackdateRequests = (status = "PENDING") => get("/clinical/backdate-requests/", { status });
export const decideBackdate = (id, decision, note = "") => post(`/clinical/backdate-requests/${id}/decide/`, { decision, note });

// Stage 2B — allergies, controlled drugs
export const getAllergies = (consultation, status = "ACTIVE") => get("/clinical/allergies/", { consultation, status });
export const addAllergy = (body) => post("/clinical/allergies/", body);
export const deactivateAllergy = (id, reason) => post(`/clinical/allergies/${id}/deactivate/`, { reason });
export const checkAllergy = (consultation, medicine) => get("/clinical/allergy-check/", { consultation, medicine });
export const overrideOrderAllergy = (orderId, reason) => post(`/clinical/orders/${orderId}/allergy-override/`, { reason });
export const getControlledRegister = (params = {}) => get("/clinical/controlled-register/", params);
export const downloadControlledRegisterCsv = async (params = {}) => {
  try {
    const res = await API.get("/clinical/controlled-register/", { params: { ...params, export: "csv" }, responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url; a.download = "controlled_drug_register.csv"; a.click();
    URL.revokeObjectURL(url);
  } catch (e) { fail(e, "Failed to download."); }
};

// Stock shortages (D16)
export const raiseShortage = (kind, itemId, note = "") => post("/clinical/shortages/raise/", { kind, item_id: itemId, note });
export const getShortages = (status = "OPEN") => get("/clinical/shortages/", { status });

// ── Stage 4: supplies used on a patient, opened bottles/tubes, treatment bills (pharmacist) ──
export const getNurseSupplies = (q = "") => get("/nurse/supplies/", q ? { q } : {});
export const recordSupplyUse = (body) => post("/nurse/supplies/use/", body);                       // body: {consultation, item_id, quantity, used_at?, order_id?, note?, client_key}
export const getContainers = (consultation) => get("/nurse/containers/", { consultation });
export const finishContainer = (id) => post(`/nurse/containers/${id}/finish/`);
export const getTreatmentBills = (params = {}) => get("/pharmacist/treatment-bills/", params);
export const getTreatmentBill = (id) => get(`/pharmacist/treatment-bills/${id}/`);
export const voidTreatmentLine = (kind, id, reason, action) => post(`/pharmacist/treatment-lines/${kind}/${id}/void/`, { reason, action });
export const getStockReconciliation = () => get("/pharmacist/stock-reconciliation/");

// ── equipment used + batch choice (replaces procedure kits) ──
export const getMedicineBatches = (medicineId) => get(`/nurse/medicines/${medicineId}/batches/`);          // nurse: usable batches, oldest expiry first, no prices
