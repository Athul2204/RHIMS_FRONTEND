/**
 * FILE: src/modules/pharmacist/api/purchaseBillsApi.js
 *
 * Bill-based stock workflow (replaces adding stock one batch at a time):
 *   Pharmacist : create bill (bill no, agent, provider) -> add items -> submit
 *   Manager    : review the whole bill -> approve (stock is added) or reject (with reason)
 * Returns to provider use the same shape: return bill -> add batches -> submit -> manager approves.
 *
 * Backend: /api/pharmacist/purchase-bills/...  and  /api/pharmacist/purchase-returns/...
 * The same module is imported by the manager's Stock Approvals page (the endpoints are role-checked server-side).
 */
import API from "../../../api";

const flatten = (errors) =>
  Object.entries(errors || {})
    .map(([field, val]) => {
      const text = Array.isArray(val) ? val.join(" ") : typeof val === "object" ? flatten(val) : String(val);
      return field === "non_field_errors" || field === "__all__" ? text : `${field.replace(/_/g, " ")}: ${text}`;
    })
    .join(" | ");

const fail = (e, fallback) => {
  const d = e.response?.data;
  if (d?.error) throw new Error(d.error);
  if (d?.errors) throw new Error(flatten(d.errors));
  if (d?.detail) throw new Error(d.detail);
  if (d && typeof d === "object") {
    const t = flatten(d);
    if (t) throw new Error(t);
  }
  throw new Error(fallback || "Request failed");
};

const call = (p, fallback) => p.then((r) => r.data).catch((e) => fail(e, fallback));

const kinds = { purchase: "purchase-bills", return: "purchase-returns" };
const base = (kind) => `/pharmacist/${kinds[kind]}`;

// ── lists / detail ───────────────────────────────────────────────
export const listBills = (kind, params = {}) =>
  call(API.get(`${base(kind)}/`, { params }), "Failed to load bills");

export const getBill = (kind, id) => call(API.get(`${base(kind)}/${id}/`), "Failed to load bill");

// ── header ───────────────────────────────────────────────────────
export const createBill = (kind, payload) => call(API.post(`${base(kind)}/`, payload), "Failed to create bill");
export const updateBill = (kind, id, payload) =>
  call(API.patch(`${base(kind)}/${id}/`, payload), "Failed to update bill");
export const deleteBill = (kind, id) => call(API.delete(`${base(kind)}/${id}/`), "Failed to delete bill");

// ── items ────────────────────────────────────────────────────────
export const addItem = (kind, id, payload) =>
  call(API.post(`${base(kind)}/${id}/items/`, payload), "Failed to add item");
export const updateItem = (kind, id, itemId, payload) =>
  call(API.patch(`${base(kind)}/${id}/items/${itemId}/`, payload), "Failed to update item");
export const removeItem = (kind, id, itemId) =>
  call(API.delete(`${base(kind)}/${id}/items/${itemId}/`), "Failed to remove item");

// ── workflow ─────────────────────────────────────────────────────
const act = (action, fallback) => (kind, id, notes = "") =>
  call(API.post(`${base(kind)}/${id}/${action}/`, { notes }), fallback);

export const submitBill = act("submit", "Failed to submit bill");
export const withdrawBill = act("withdraw", "Failed to withdraw bill");
export const reopenBill = act("reopen", "Failed to reopen bill");
export const approveBill = act("approve", "Failed to approve bill");
export const rejectBill = act("reject", "Failed to reject bill");

// ── returns: which batches can be picked for a provider ──────────
export const getEligibleReturnBatches = (params = {}) =>
  call(API.get("/pharmacist/purchase-returns/eligible-batches/", { params }), "Failed to load batches");
