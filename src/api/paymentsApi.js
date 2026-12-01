// src/api/paymentsApi.js — Stage 6B: payments, settlement, deposits, receipts, cancel-and-refund, refund approvals.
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
const P = "/pharmacist";

export const getSettlement = (consultationId) => call(() => API.get(`${P}/payments/settlement/${consultationId}/`), "Could not load the bills");
export const payBill = (body) => call(() => API.post(`${P}/payments/pay/`, body), "Payment not saved");
export const settle = (body) => call(() => API.post(`${P}/payments/settle/`, body), "Payment not saved");
export const applyDeposit = (body) => call(() => API.post(`${P}/payments/apply-deposit/`, body), "Deposit not applied");
export const getReceipt = (paymentId, role = "pharmacist") =>
  call(() => API.get(role === "reception" ? `/reception/deposits/receipt/${paymentId}/` : `${P}/payments/receipt/${paymentId}/`), "Could not load the receipt");
export const previewCancel = (billId, body) => call(() => API.post(`${P}/bills/${billId}/cancel-refund/`, { ...body, preview: true }), "Could not work out the refund");
export const cancelAndRefund = (billId, body) => call(() => API.post(`${P}/bills/${billId}/cancel-refund/`, body), "Could not cancel");
export const listRefundRequests = (status) => call(() => API.get(`${P}/refund-requests/`, { params: status ? { status } : {} }), "Could not load the requests");
export const decideRefund = (id, decision, body = {}) => call(() => API.post(`${P}/refund-requests/${id}/${decision}/`, body), "Could not save the decision");
export const getReconcile = (params) => call(() => API.get(`${P}/payments/reconcile/`, { params }), "Could not run the check");
// reception
export const createDeposit = (body) => call(() => API.post(`/reception/deposits/`, body), "Deposit not saved");
export const listDeposits = (consultationId) => call(() => API.get(`/reception/deposits/${consultationId}/`), "Could not load deposits");
export const refundDeposit = (body) => call(() => API.post(`${P}/payments/refund-deposit/`, body), "Deposit not refunded");
export const getCollections = (params) => call(() => API.get(`${P}/payments/collections/`, { params }), "Could not load collections");
