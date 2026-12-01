// src/api/exceptionReportApi.js — Stage 9 (H10): the manager's daily exception report. Read-only; in-app only (D61).
import API from "./index";
import { ApiError } from "./clinicalApi";

const fail = (e, fallback) => {
  if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
  const d = e.response.data;
  const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
  throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status });
};

export const getExceptionReport = async (date) => {
  try { return (await API.get("/clinical/exception-report/", { params: date ? { date } : {} })).data; } catch (e) { fail(e, "Failed to load the report."); }
};

// CSV goes through the authenticated client (a plain <a href> would not carry the login token), then is saved from memory.
export const downloadExceptionReportCsv = async (date) => {
  try {
    const res = await API.get("/clinical/exception-report/", { params: { ...(date ? { date } : {}), download: "csv" }, responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url; a.download = `exception-report-${date || "today"}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) { fail(e, "The download failed."); }
};
