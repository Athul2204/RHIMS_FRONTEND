// src/components/clinical/VitalsTrendChart.jsx — Stage 9: vitals trend, plain SVG (no chart library).
// Responsive: the SVG scales with its container (viewBox, no fixed pixel width). The shaded band is the normal range.
// An abnormal point is a red DIAMOND, a normal point is a round dot — shape AND colour, never colour alone.
// Every point has a 44px (viewBox units ≈ 18 radius) invisible touch target and is keyboard-focusable.
import { useCallback, useEffect, useMemo, useState } from "react";
import { getVitalsTrend } from "../../api/clinicalApi";

const W = 640, H = 270, PAD = { l: 52, r: 18, t: 18, b: 34 };
const HOURS = [[6, "6 h"], [12, "12 h"], [24, "24 h"], [72, "3 days"]];
const GREEN = "#16A34A", RED = "#B91C1C", LINE = "#0369A1", BAND = "#DCFCE7";

const fmtTick = (iso, hours) => {
  const d = new Date(iso);
  const t = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
  return hours > 24 ? `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} ${t}` : t;
};
const fmtFull = (iso) => new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

function niceTicks(lo, hi, n = 4) {
  const span = hi - lo || 1;
  const raw = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export function rangeText(th = {}) {
  if (th.min != null && th.max != null) return `${th.min}–${th.max}`;
  if (th.min != null) return `≥ ${th.min}`;
  if (th.max != null) return `≤ ${th.max}`;
  return "no limit set";
}

// Pure geometry, exported so it can be reasoned about / tested without a DOM.
export function layout(sign) {
  const pts = sign.points;
  const th = sign.thresholds || {};
  const vals = pts.map((p) => p.value);
  const all = [...vals, ...[th.min, th.max].filter((x) => x != null)];
  let lo = Math.min(...all), hi = Math.max(...all);
  if (!isFinite(lo)) { lo = 0; hi = 1; }
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.14;
  lo -= pad; hi += pad;
  const times = pts.map((p) => new Date(p.t).getTime());
  let t0 = Math.min(...times), t1 = Math.max(...times);
  if (!isFinite(t0)) { t0 = 0; t1 = 1; }
  if (t0 === t1) { t0 -= 30 * 60000; t1 += 30 * 60000; }
  const m = (t1 - t0) * 0.04; t0 -= m; t1 += m;
  const x = (t) => PAD.l + ((new Date(t).getTime() - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const bandTop = y(th.max != null ? th.max : hi), bandBottom = y(th.min != null ? th.min : lo);
  return { x, y, lo, hi, t0, t1, bandTop, bandBottom, yTicks: niceTicks(lo, hi), xTicks: [0, 1 / 3, 2 / 3, 1].map((f) => new Date(t0 + f * (t1 - t0)).toISOString()) };
}

function Chart({ sign, hours }) {
  const [sel, setSel] = useState(null);
  const g = useMemo(() => layout(sign), [sign]);
  const pts = sign.points;
  useEffect(() => { setSel(null); }, [sign]);
  const s = sel != null ? pts[sel] : null;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${g.x(p.t).toFixed(1)},${g.y(p.value).toFixed(1)}`).join(" ");
  const tip = s && (() => {
    const bw = 190, bh = 58;
    const cx = Math.min(Math.max(g.x(s.t) - bw / 2, PAD.l), W - PAD.r - bw);
    const cy = g.y(s.value) - bh - 16 < PAD.t ? g.y(s.value) + 16 : g.y(s.value) - bh - 16;
    return { cx, cy, bw, bh };
  })();

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", touchAction: "manipulation" }} role="img"
        aria-label={`${sign.label} over the last ${hours} hours. Normal range ${rangeText(sign.thresholds)} ${sign.unit}. ${pts.length} reading${pts.length === 1 ? "" : "s"}.`}>
        <rect x={PAD.l} y={Math.min(g.bandTop, g.bandBottom)} width={W - PAD.l - PAD.r} height={Math.abs(g.bandBottom - g.bandTop)} fill={BAND} opacity="0.75" />
        {g.yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={g.y(v)} y2={g.y(v)} stroke="#E2E8F0" strokeWidth="1" />
            <text x={PAD.l - 8} y={g.y(v) + 6} textAnchor="end" fontSize="18" fill="#64748B">{v}</text>
          </g>
        ))}
        {g.xTicks.map((t) => <text key={t} x={g.x(t)} y={H - 8} textAnchor="middle" fontSize="17" fill="#64748B">{fmtTick(t, hours)}</text>)}
        {[sign.thresholds?.min, sign.thresholds?.max].filter((v) => v != null).map((v) => (
          <line key={v} x1={PAD.l} x2={W - PAD.r} y1={g.y(v)} y2={g.y(v)} stroke={GREEN} strokeWidth="1.5" strokeDasharray="6 5" />
        ))}
        {pts.length > 1 && <path d={path} fill="none" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />}
        {pts.map((p, i) => {
          const cx = g.x(p.t), cy = g.y(p.value), on = i === sel;
          return (
            <g key={`${p.t}-${i}`} tabIndex={0} role="button" style={{ cursor: "pointer", outline: "none" }}
              aria-label={`${p.value} ${sign.unit} at ${fmtFull(p.t)}${p.abnormal ? ", outside the normal range" : ""}`}
              onClick={() => setSel(on ? null : i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(on ? null : i); } }}>
              <circle cx={cx} cy={cy} r="22" fill="transparent" />
              {p.abnormal
                ? <polygon points={`${cx},${cy - 11} ${cx + 11},${cy} ${cx},${cy + 11} ${cx - 11},${cy}`} fill={RED} stroke="#fff" strokeWidth="2" />
                : <circle cx={cx} cy={cy} r="6.5" fill={LINE} stroke="#fff" strokeWidth="2" />}
              {on && <circle cx={cx} cy={cy} r="17" fill="none" stroke="#0F172A" strokeWidth="2" />}
            </g>
          );
        })}
        {tip && (
          <g pointerEvents="none">
            <rect x={tip.cx} y={tip.cy} width={tip.bw} height={tip.bh} rx="9" fill="#0F172A" opacity="0.94" />
            <text x={tip.cx + 12} y={tip.cy + 25} fontSize="20" fontWeight="700" fill="#fff">{s.abnormal ? "▲ " : ""}{s.value} {sign.unit}</text>
            <text x={tip.cx + 12} y={tip.cy + 47} fontSize="16" fill="#CBD5E1">{fmtFull(s.t)}</text>
          </g>
        )}
      </svg>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: "#475569", marginTop: 4 }}>
        <span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill={LINE} /></svg> in range</span>
        <span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><polygon points="7,1 13,7 7,13 1,7" fill={RED} /></svg> <b style={{ color: RED }}>outside range</b></span>
        <span><span style={{ display: "inline-block", width: 14, height: 10, background: BAND, border: `1px dashed ${GREEN}`, verticalAlign: "middle" }} /> normal {rangeText(sign.thresholds)} {sign.unit}</span>
      </div>
      <p role="status" aria-live="polite" style={{ fontSize: 13, margin: "6px 0 0", minHeight: 20, color: "#0F172A" }}>
        {s ? <><b style={{ color: s.abnormal ? RED : "#0F172A" }}>{s.abnormal ? "▲ " : ""}{s.value} {sign.unit}</b> at {fmtFull(s.t)}{s.abnormal ? " — outside the normal range" : ""}</> : <span style={{ color: "#94A3B8" }}>Tap a point to see its value.</span>}
      </p>
    </div>
  );
}

const arrow = { up: "↑", down: "↓", flat: "→" };

export default function VitalsTrendChart({ consultationId, refreshKey }) {
  const [hours, setHours] = useState(24);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState("pulse");
  const load = useCallback(async () => {
    try { setData(await getVitalsTrend(consultationId, hours)); setErr(""); } catch (e) { setErr(e.message || "Couldn't load the trend."); }
  }, [consultationId, hours]);
  useEffect(() => { load(); }, [load, refreshKey]);

  const order = data ? Object.keys(data.signs) : [];
  const withData = order.filter((k) => data.signs[k].points.length > 0);
  useEffect(() => {                                       // never sit on an empty sign when another has readings
    if (data && data.signs[sel]?.points.length === 0 && withData.length) setSel(withData[0]);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const sign = data?.signs[sel];

  return (
    <div className="panel" style={{ padding: "12px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <div className="panel-title">Vitals trend</div>
        <span style={{ flex: 1 }} />
        <div role="group" aria-label="Time range" style={{ display: "flex", gap: 6 }}>
          {HOURS.map(([h, label]) => (
            <button key={h} onClick={() => setHours(h)} aria-pressed={hours === h}
              className="btn btn-sm" style={{ background: hours === h ? "#101828" : "#fff", color: hours === h ? "#fff" : "#344054", borderColor: hours === h ? "#101828" : undefined }}>{label}</button>
          ))}
        </div>
      </div>
      {err && <p role="alert" style={{ color: RED, fontSize: 13, margin: "4px 0" }}>{err} <button onClick={load} style={{ minHeight: 34, padding: "0 12px", borderRadius: 8, border: "none", background: RED, color: "#fff", fontWeight: 700, cursor: "pointer" }}>Retry</button></p>}
      {!data && !err && <p style={{ fontSize: 13, color: "#64748B" }}>Loading…</p>}
      {data && data.readings === 0 && <p style={{ padding: "18px 0", textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No readings in the last {hours === 72 ? "3 days" : `${hours} hours`}. Record vitals to start the trend.</p>}
      {data && data.readings > 0 && (
        <>
          <div role="tablist" aria-label="Vital sign" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 6, marginBottom: 6 }}>
            {order.map((k) => {
              const s = data.signs[k], none = s.points.length === 0, active = k === sel;
              return (
                <button key={k} role="tab" aria-selected={active} onClick={() => setSel(k)}
                  style={{ flex: "0 0 auto", minHeight: 40, padding: "3px 10px", borderRadius: 6, cursor: "pointer", textAlign: "left", fontSize: 12.5,
                    border: `1px solid ${active ? "#0369A1" : "#E4E7EC"}`, boxShadow: active ? "inset 0 0 0 1px #0369A1" : "none", background: active ? "#F0F9FF" : "#fff", color: none ? "#94A3B8" : "#0F172A" }}>
                  <div style={{ fontWeight: 700 }}>{s.label}</div>
                  <div style={{ fontSize: 12 }}>
                    {none ? "no data" : <><span style={{ fontWeight: 700, color: s.last.abnormal ? RED : "inherit" }}>{s.last.abnormal ? "▲ " : ""}{s.last.value}</span> {s.unit} {arrow[s.direction] || ""}</>}
                  </div>
                </button>
              );
            })}
          </div>
          {sign && sign.points.length === 0 && <p style={{ padding: "14px 0", textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No {sign.label} readings in this period.</p>}
          {sign && sign.points.length > 0 && (
            <>
              <div style={{ fontSize: 12.5, color: "#475569", marginBottom: 4 }}>
                {sign.label} ({sign.unit}) · lowest <b>{sign.min}</b> · highest <b>{sign.max}</b> · latest <b style={{ color: sign.last.abnormal ? RED : "inherit" }}>{sign.last.value}</b>
                {sign.points.length === 1 && <span style={{ color: "#92400E" }}> · only one reading so far — a trend needs two</span>}
              </div>
              <Chart sign={sign} hours={data.hours} />
            </>
          )}
        </>
      )}
    </div>
  );
}
