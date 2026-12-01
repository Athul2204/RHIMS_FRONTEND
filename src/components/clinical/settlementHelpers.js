// Small GET helper for the settlement screens (keeps ApiError messages consistent with the other clinical APIs).
import API from "../../api/index";
import { ApiError } from "../../api/clinicalApi";

export async function apiGet(url) {
  try {
    return (await API.get(url)).data;
  } catch (e) {
    if (!e.response) throw new ApiError("Couldn't reach the server.", { network: true });
    const d = e.response.data;
    throw new ApiError(typeof d === "string" ? d : (d?.error ?? d?.detail ?? "Could not load"), { code: d?.code, status: e.response.status });
  }
}
