// src/components/clinical/useSafeSubmit.js
// H11 — no double submit, clear save status, safe retry on poor connectivity.
// One idempotency key is kept until the save succeeds, so tapping Retry after a
// dropped connection can never create a second entry (the server returns the first).
import { useCallback, useRef, useState } from "react";

const newKey = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function useSafeSubmit(action) {
  const keyRef = useRef(null);
  const busyRef = useRef(false);
  const [state, setState] = useState({ busy: false, error: "", network: false, saved: false });

  const run = useCallback(async (payload) => {
    if (busyRef.current) return undefined;               // ignore taps while a save is in flight
    busyRef.current = true;
    keyRef.current = keyRef.current || newKey();
    setState({ busy: true, error: "", network: false, saved: false });
    try {
      const result = await action({ ...payload, client_key: keyRef.current });
      keyRef.current = null;                              // success: next save gets a fresh key
      setState({ busy: false, error: "", network: false, saved: true });
      return result;
    } catch (e) {
      setState({ busy: false, error: e.message || "Not saved.", network: !!e.network, saved: false, code: e.code, data: e.data });
      return undefined;
    } finally {
      busyRef.current = false;
    }
  }, [action]);

  const reset = useCallback(() => {
    keyRef.current = null;
    setState({ busy: false, error: "", network: false, saved: false });
  }, []);

  return { run, reset, ...state };
}
