// src/modules/nurse/api/nurseApi.js
import API from "../../../api";

const handleError = (error, fallback) => {
  console.error("API Error:", error);
  const errData = error.response?.data;
  if (errData) {
    if (typeof errData === "string") throw new Error(errData);
    throw new Error(errData.message ?? errData.detail ?? errData.error ?? JSON.stringify(errData));
  }
  throw new Error(error.message || fallback);
};

/** Active stays + today's OP patients in clinic for the nurse's branch (read-only). */
export const getNursePatients = async (params = {}) => {
  try {
    const res = await API.get("/nurse/patients/", { params });
    return res.data;
  } catch (e) {
    handleError(e, "Failed to fetch patients");
  }
};
