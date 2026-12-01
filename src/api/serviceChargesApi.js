// src/api/serviceChargesApi.js
// Stage 5B — doctor-visit and nursing charges.
//   nurse:   /nurse/...      (responses never contain prices)
//   others:  /clinical/...   (prices for every role except the nurse)
//   admin:   /clinical/tariffs/...
import API from "./index";
import { ApiError } from "./clinicalApi";

const fail = (e, fallback) => {
  if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
  const d = e.response.data;
  const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
  throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
};
const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (e) {
    fail(e, fallback);
  }
};

// ── nurse ────────────────────────────────────────────────────────
export const getNurseStayCharges = (stayId) =>
  call(() => API.get(`/nurse/stays/${stayId}/service-charges/`), "Could not load the charges");
export const getVisitDoctors = (consultationId) =>
  call(() => API.get("/nurse/service-charges/doctors/", { params: { consultation: consultationId } }), "Could not load doctors");
export const getNursingServices = (consultationId) =>
  call(() => API.get("/nurse/service-charges/services/", { params: { consultation: consultationId } }), "Could not load services");
export const logDoctorVisit = (payload) =>
  call(() => API.post("/nurse/doctor-visits/", payload), "Could not save the doctor visit");
export const addNursingService = (payload) =>
  call(() => API.post("/nurse/nursing-services/", payload), "Could not save the nursing service");
export const confirmDailyLine = (id) =>
  call(() => API.post(`/nurse/service-charges/nursing/${id}/confirm/`), "Could not confirm");
export const adjustDailyLine = (id, payload) =>
  call(() => API.post(`/nurse/service-charges/nursing/${id}/adjust/`, payload), "Could not adjust");
export const voidNurseEntry = (kind, id, reason) =>
  call(() => API.post(`/nurse/service-charges/${kind}/${id}/void/`, { reason }), "Could not undo");

// ── doctor / pharmacy / reception / manager / admin (read) ───────
export const getStayCharges = (stayId) =>
  call(() => API.get(`/clinical/stays/${stayId}/service-charges/`), "Could not load the charges");
export const getStayChargesOverview = (params = {}) =>
  call(() => API.get("/clinical/service-charges/stays/", { params }), "Could not load the stays");
// pharmacist only
export const voidServiceCharge = (kind, id, reason) =>
  call(() => API.post(`/clinical/service-charges/${kind}/${id}/void/`, { reason }), "Could not void");

// ── admin tariffs ────────────────────────────────────────────────
const T = "/clinical/tariffs";
export const listVisitTariffs = (params = {}) => call(() => API.get(`${T}/doctor-visits/`, { params }), "Could not load fees");
export const saveVisitTariff = (id, payload) =>
  call(() => (id ? API.patch(`${T}/doctor-visits/${id}/`, payload) : API.post(`${T}/doctor-visits/`, payload)), "Could not save the fee");
// CR-1 (D54a): which doctors are charged for visits — admin only
export const listVisitCharging = (params = {}) => call(() => API.get(`${T}/visit-charging/`, { params }), "Could not load doctors");
export const setVisitCharging = (payload) => call(() => API.post(`${T}/visit-charging/`, payload), "Could not save the setting");
export const deleteVisitTariff = (id) => call(() => API.delete(`${T}/doctor-visits/${id}/`), "Could not delete");
export const listNursingTariffs = (params = {}) => call(() => API.get(`${T}/nursing/`, { params }), "Could not load tariffs");
export const saveNursingTariff = (id, payload) =>
  call(() => (id ? API.patch(`${T}/nursing/${id}/`, payload) : API.post(`${T}/nursing/`, payload)), "Could not save the tariff");
export const deleteNursingTariff = (id) => call(() => API.delete(`${T}/nursing/${id}/`), "Could not delete");
export const listNursingServices = (params = {}) => call(() => API.get(`${T}/nursing-services/`, { params }), "Could not load services");
export const saveNursingService = (id, payload) =>
  call(() => (id ? API.patch(`${T}/nursing-services/${id}/`, payload) : API.post(`${T}/nursing-services/`, payload)), "Could not save the service");
export const deleteNursingService = (id) => call(() => API.delete(`${T}/nursing-services/${id}/`), "Could not delete");
export const getTariffDoctors = (params = {}) => call(() => API.get(`${T}/doctor-options/`, { params }), "Could not load doctors");
