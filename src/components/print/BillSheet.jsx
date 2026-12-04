// src/components/print/BillSheet.jsx
//
// ONE print layout for every bill / receipt in the hospital, modelled on the
// Consultation ("Visit") Bill so they all look the same on paper:
//
//   masthead  : logo pinned left, branch name / address / phone centred
//   rule      : thick black line
//   title     : bold centred document title (+ optional status stamps)
//   info grid : plain two-column "label  value" rows
//   table     : boxed, black borders, SI No / Description / ... / Amount
//   totals    : right-aligned box, bold Total with a heavy top rule
//   footer    : dashed rule + "Thank you for choosing <branch>"
//
// Branch name / address / phone always come from the document payload
// (the Branch Management record) — never hardcoded. Pages only supply data.
//
// Pieces:  PrintShell (screen toolbar, loading / error, print CSS)
//          BillSheet  (the paper itself)
//          InfoRow, SectionLabel, BoxTable, TotalsBox, Stamp, inr()
import { Fragment, createContext, useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/RHIMS LOGO.png";

export const G = "#16A34A";
export const FALLBACK_NAME = "RHIMS Hospital";

/** ₹1,234.50 — plain 2-decimals, same as the consultation bill. */
export const inr = (v) => `₹${(parseFloat(v ?? 0) || 0).toFixed(2)}`;

const Ico = ({ d, size = 16, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const ICONS = {
  print: "M6 9V2h12v7 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v8H6z",
  back: "M19 12H5 M12 19l-7-7 7-7",
};

const INK = "#0F172A";

// ─────────────────────────────────────────────────────────────────────
// Paper size. A5 is the default; documents that offer A4 as well pass
// `sizes` to <PrintShell/>. Type, logo and spacing scale with the paper so
// an A4 print is not just an A5 print with extra white space.
// ─────────────────────────────────────────────────────────────────────
export const PAPER = {
  // k        : spacing / logo / type scale vs A5
  // minFont  : smallest printed text in px (A4 never prints below ~8pt)
  A5: { k: 1,   minFont: 0,    portraitWidth: "148mm", landscapeWidth: "210mm", margin: "8mm" },
  // A4 is NOT stretched to the page: the bill keeps a compact, A5-like width (sheetWidth),
  // centred at the top of the sheet of paper, with the rest of the page left blank.
  A4: { k: 1.1, minFont: 10.7, portraitWidth: "160mm", landscapeWidth: "297mm", margin: "12mm" },
};
const makeCtx = (size) => {
  const { k, minFont } = PAPER[size] || PAPER.A5;
  return { size, k, fs: (px) => Math.max(px * k, minFont) };   // fs(): font size for this paper
};
const SizeCtx = createContext(makeCtx("A5"));
/** { size, k, fs } — k scales spacing; fs(px) gives a font size with the paper's minimum applied. */
export const useSize = () => useContext(SizeCtx);
/** Wrap a sheet to render it at a given paper size (used by PrintShell and previews). */
export function PrintSizeProvider({ size = "A5", children }) {
  return <SizeCtx.Provider value={makeCtx(size)}>{children}</SizeCtx.Provider>;
}
const readSize = (key, sizes) => {
  try {
    const v = window.localStorage.getItem(`print-size:${key}`);
    if (v && sizes.includes(v)) return v;
  } catch { /* storage unavailable — fall back to A5 */ }
  return sizes[0];
};

// ─────────────────────────────────────────────────────────────────────
// Small building blocks
// ─────────────────────────────────────────────────────────────────────

/** Plain label : value row used in the info grid — no borders. */
export function InfoRow({ label, value }) {
  const { k, fs } = useSize();
  return (
    <div style={{ display: "flex", gap: 6 * k, marginBottom: 4 * k }}>
      <span style={{ color: "#334155", minWidth: 84 * k, flexShrink: 0, fontSize: fs(11) }}>{label}</span>
      <span style={{ fontWeight: 600, color: INK, fontSize: fs(11) }}>{value ?? "—"}</span>
    </div>
  );
}

/** Two-column info grid. `left` / `right` are arrays of [label, value]. */
export function InfoGrid({ left = [], right = [] }) {
  const { k } = useSize();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: `0 ${20 * k}px`, marginBottom: 10 * k }}>
      <div>{left.map(([l, v]) => <InfoRow key={l} label={l} value={v} />)}</div>
      <div>{right.map(([l, v]) => <InfoRow key={l} label={l} value={v} />)}</div>
    </div>
  );
}

/** Small bordered status stamp (PAID, CANCELLED, DRAFT …). */
export function Stamp({ children, color = "#B45309" }) {
  const { fs } = useSize();
  return (
    <span style={{
      display: "inline-block", border: `1.5px solid ${color}`, color, fontWeight: 700,
      fontSize: fs(9), padding: "1px 6px", borderRadius: 4, marginLeft: 6, verticalAlign: "middle",
    }}>{children}</span>
  );
}

/** Small heading above a table section (e.g. "Whole-stay statement"). */
export function SectionLabel({ children }) {
  const { k, fs } = useSize();
  return (
    <p style={{ fontSize: fs(10.5), fontWeight: 800, color: INK, margin: `${10 * k}px 0 ${4 * k}px`, textTransform: "uppercase", letterSpacing: 0.4 }}>
      {children}
    </p>
  );
}

/** Secondary text inside a table cell / note (dosage, "given by …", dates). Scales with the paper. */
export function Small({ children, color = "#64748B", size = 9.5, italic = false, bold = false, style }) {
  const { fs } = useSize();
  return <div style={{ fontSize: fs(size), color, fontStyle: italic ? "italic" : undefined, fontWeight: bold ? 600 : 400, ...style }}>{children}</div>;
}

/** Body paragraph for clinical text (diagnosis, course, advice). */
export function BodyText({ children }) {
  const { fs } = useSize();
  return <div style={{ whiteSpace: "pre-wrap", fontSize: fs(11), lineHeight: 1.4, color: INK }}>{children}</div>;
}

/**
 * Boxed table — same borders as the consultation bill's fee table.
 *
 * columns : [{ label, align = "left" | "right" | "center", width }]
 *           (the leading SI No column is added automatically when `serial`)
 * rows    : [{ key, cells: [node, …], kind, style }]
 *           kind "item"    numbered row                       (default)
 *           kind "child"   un-numbered row attached to the row above (panel members)
 *           kind "note"    one cell spanning all columns, attached to the row above
 *                          (use `content`, not `cells`)
 *           kind "section" bold full-width band that groups the rows below
 *           kind "sub"     bold shaded sub-total row (un-numbered)
 */
export function BoxTable({ columns, rows, serial = true, serialLabel = "SI No" }) {
  const { k, fs } = useSize();
  const line = `1px solid ${INK}`;
  const sep = "1px solid #E2E8F0";
  const nCols = columns.length + (serial ? 1 : 0);
  let n = 0;
  const attaches = (r) => r && (r.kind === "child" || r.kind === "note");

  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: fs(11), border: "1.3px solid #0F172A" }}>
      <thead>
        <tr>
          {serial && (
            <th style={{ width: 40 * k, padding: `${5 * k}px ${8 * k}px`, textAlign: "left", fontSize: fs(10.5), fontWeight: 700, borderBottom: "1.3px solid #0F172A", borderRight: line }}>
              {serialLabel}
            </th>
          )}
          {columns.map((c, i) => (
            <th key={c.label + i} style={{
              width: c.width ? c.width * k : undefined, padding: `${5 * k}px ${8 * k}px`, textAlign: c.align || "left", fontSize: fs(10.5), fontWeight: 700,
              borderBottom: "1.3px solid #0F172A", borderRight: i < columns.length - 1 ? line : "none",
            }}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const kind = r.kind || "item";
          const last = i === rows.length - 1;
          const bottom = last || attaches(rows[i + 1]) ? "none" : sep;
          const base = { padding: `${5 * k}px ${8 * k}px`, borderBottom: bottom };

          if (kind === "section") {
            return (
              <tr key={r.key ?? i} style={{ pageBreakInside: "avoid" }}>
                <td colSpan={nCols} style={{ ...base, background: "#F1F5F9", fontWeight: 800, fontSize: fs(10), textTransform: "uppercase", letterSpacing: 0.4, borderBottom: sep }}>
                  {r.content}
                </td>
              </tr>
            );
          }
          if (kind === "note") {
            return (
              <tr key={r.key ?? i} style={{ pageBreakInside: "avoid" }}>
                {serial && <td style={{ ...base, padding: `0 ${8 * k}px ${5 * k}px`, borderRight: line }} />}
                <td colSpan={columns.length} style={{ ...base, padding: `0 ${8 * k}px ${5 * k}px` }}>{r.content}</td>
              </tr>
            );
          }
          if (kind === "item") n += 1;
          const numbered = kind === "item";
          const shade = kind === "sub" ? { fontWeight: 700, background: "#F8FAFC" } : null;
          return (
            <tr key={r.key ?? i} style={{ pageBreakInside: "avoid", ...r.style }}>
              {serial && (
                <td style={{ ...base, ...shade, borderRight: line, ...(kind === "child" ? { padding: `1px ${8 * k}px` } : null) }}>
                  {numbered ? n : ""}
                </td>
              )}
              {r.cells.map((cell, ci) => (
                <td key={ci} style={{
                  ...base, ...shade,
                  textAlign: columns[ci]?.align || "left",
                  borderRight: ci < columns.length - 1 ? line : "none",
                  fontWeight: kind === "sub" ? 700 : (columns[ci]?.align === "right" ? 600 : undefined),
                  ...(kind === "child" ? { padding: `1px ${8 * k}px`, color: "#475569", fontSize: fs(10.5) } : null),
                }}>{cell}</td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Right-aligned totals box. lines: [{ label, value, bold, strong, color, rule }]
 * `bold` = the grand Total (bigger, heavy top rule). `strong` = bold weight only.
 * `rule` = thin rule above the line.
 */
export function TotalsBox({ lines, width = 220 }) {
  const { k, fs } = useSize();
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 * k, breakInside: "avoid", pageBreakInside: "avoid" }}>
      <div style={{ width: width * k }}>
        {lines.map((l, i) => (
          <div key={l.label + i} style={{
            display: "flex", justifyContent: "space-between", gap: 12,
            fontSize: fs(l.bold ? 15 : 12.5), fontWeight: l.bold ? 800 : l.strong ? 700 : 400,
            color: l.color || (l.bold ? INK : "#334155"),
            marginBottom: l.bold ? 0 : 4 * k,
            ...(l.bold || l.rule ? { paddingTop: 8 * k, borderTop: l.bold ? "2px solid #0F172A" : "1px solid #CBD5E1" } : null),
          }}>
            <span>{l.label}</span>
            <span>{l.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Masthead + the sheet itself
// ─────────────────────────────────────────────────────────────────────
function Masthead({ branch = {}, portrait }) {
  const { k, fs } = useSize();
  const name = branch.name || FALLBACK_NAME;
  return (
    <>
      <div style={{ position: "relative", textAlign: "center", paddingBottom: 4, marginBottom: 6, minHeight: (portrait ? 56 : 70) * k, padding: portrait ? `0 ${96 * k}px 4px` : undefined }}>
        <img
          src={logo}
          alt={name}
          style={portrait
            ? { position: "absolute", left: 0, top: 0, height: 54 * k, width: 84 * k }
            : { position: "absolute", left: 90 * k, top: 0, height: 70 * k, width: 110 * k }}
        />
        <h1 style={{ fontSize: fs(16), fontWeight: 800, margin: "0 0 2px", color: INK }}>{name}</h1>
        {branch.address && <p style={{ fontSize: fs(10.5), color: "#334155", margin: 0, lineHeight: 1.3 }}>{branch.address}</p>}
        {branch.phone && <p style={{ fontSize: fs(10.5), color: "#334155", margin: "1px 0 0" }}>Ph: {branch.phone}</p>}
      </div>
      <div style={{ borderBottom: "2px solid #0F172A", marginBottom: 8 }} />
    </>
  );
}

/**
 * The paper.
 *   branch       { name, address, phone }
 *   title        document title, e.g. "Visit Bill", "Pharmacy Bill"
 *   stamps       nodes rendered next to the title (use <Stamp/>)
 *   left, right  info-grid rows  [[label, value], …]
 *   children     tables / totals
 *   note         small grey line above the footer (optional)
 *   signatures   [leftText, rightText] — signature lines (receipts)
 *   orientation  "landscape" | "portrait"
 *   repeatHeader repeat the masthead on every printed page (long bills)
 */
export function BillSheet({
  branch, title, stamps, left, right, children, note, signatures,
  orientation = "portrait", repeatHeader = false, footerText,
}) {
  const portrait = orientation === "portrait";
  const { k, fs } = useSize();
  const name = branch?.name || FALLBACK_NAME;

  const head = (
    <>
      <Masthead branch={branch} portrait={portrait} />
      <h2 style={{ textAlign: "center", fontSize: fs(14), fontWeight: 800, margin: `0 0 ${10 * k}px`, color: INK }}>
        {title}{stamps}
      </h2>
    </>
  );

  const body = (
    <>
      {(left || right) && <InfoGrid left={left} right={right} />}
      {children}
    </>
  );

  const foot = (
    <div style={{ marginTop: 10 }}>
      {note && <p style={{ fontSize: fs(9.5), color: "#64748B", margin: "0 0 6px" }}>{note}</p>}
      {signatures && (
        <div style={{ display: "flex", justifyContent: "space-between", margin: `${22 * k}px 0 8px`, fontSize: fs(10), color: "#334155" }}>
          {signatures.map((s) => (
            <div key={s} style={{ borderTop: `1px solid ${INK}`, paddingTop: 3, minWidth: `${42 * k}mm`, textAlign: "center" }}>{s}</div>
          ))}
        </div>
      )}
      <div style={{ paddingTop: 6, borderTop: "1px dashed #E2E8F0", textAlign: "center" }}>
        <p style={{ fontSize: fs(10), color: "#94A3B8", margin: 0 }}>{footerText || `Thank you for choosing ${name}`}</p>
      </div>
    </div>
  );

  return (
    <div id="bill-print" style={{
      background: "#fff", border: "1px solid #E5E7EB", borderRadius: 12, padding: 16 * k,
      boxShadow: "0 4px 20px rgba(0,0,0,0.05)", boxSizing: "border-box",
      minHeight: portrait ? undefined : `${120 * k}mm`, color: INK,
      display: "flex", flexDirection: "column", justifyContent: "space-between",
    }}>
      {repeatHeader ? (
        // <thead> repeats on every printed page
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><td style={{ padding: 0 }}>{head}</td></tr></thead>
          <tbody><tr><td style={{ padding: 0 }}>{body}{foot}</td></tr></tbody>
        </table>
      ) : (
        <>
          <div>{head}{body}</div>
          {foot}
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Screen shell: toolbar + loading / error + print CSS
// ─────────────────────────────────────────────────────────────────────
export function PrintShell({
  loading, error, errorTitle = "Failed to load bill.", onBack, backTo,
  accent = G, printLabel = "Print", toolbarExtra,
  orientation = "portrait", pageNumbers = false, pageFooterLeft = "Computer-generated bill", children, ready = true,
  sizes, sizeKey = "default",
}) {
  const navigate = useNavigate();
  const portrait = orientation === "portrait";
  // `sizes` e.g. ["A5", "A4"] shows a paper-size switch (first entry = default);
  // omitted = fixed A5. The choice is remembered per document type (`sizeKey`).
  const sizeList = sizes && sizes.length ? sizes : ["A5"];
  const [size, setSizeState] = useState(() => readSize(sizeKey, sizeList));
  const setSize = (v) => {
    setSizeState(v);
    try { window.localStorage.setItem(`print-size:${sizeKey}`, v); } catch { /* ignore */ }
  };
  const paper = PAPER[size] || PAPER.A5;
  const goBack = () => (onBack ? onBack() : backTo ? navigate(backTo) : navigate(-1));

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh" }}>
        <div style={{ width: 28, height: 28, borderRadius: "50%", border: `3px solid ${accent}20`, borderTop: `3px solid ${accent}`, animation: "spin 0.8s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }
  if (error || !ready) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#EF4444", fontFamily: "'Inter', sans-serif" }}>
        <p style={{ fontSize: 15, fontWeight: 600 }}>{errorTitle}</p>
        <p style={{ fontSize: 13, color: "#94A3B8" }}>{error}</p>
        <button onClick={goBack} style={{ marginTop: 16, padding: "8px 18px", borderRadius: 8, border: "1.5px solid #E2E8F0", background: "#fff", cursor: "pointer", fontSize: 13 }}>
          Go back
        </button>
      </div>
    );
  }

  return (
    <div className="print-wrap" style={{ fontFamily: "'Inter', sans-serif", maxWidth: portrait ? paper.portraitWidth : paper.landscapeWidth, margin: "0 auto", padding: "16px 16px 40px" }}>
      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
        <button onClick={goBack} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "1.5px solid #E2E8F0", background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#64748B" }}>
          <Ico d={ICONS.back} size={14} /> Back
        </button>
        {toolbarExtra}
        {sizeList.length > 1 && (
          <div role="group" aria-label="Paper size" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>Paper</span>
            {sizeList.map((sz) => (
              <button key={sz} type="button" onClick={() => setSize(sz)} aria-pressed={size === sz}
                style={{
                  padding: "7px 14px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 700,
                  border: `1.5px solid ${size === sz ? INK : "#CBD5E1"}`,
                  background: size === sz ? INK : "#fff", color: size === sz ? "#fff" : "#475569",
                }}>{sz}</button>
            ))}
          </div>
        )}
        <button onClick={() => window.print()} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 18px", borderRadius: 8, border: "none", background: accent, color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 700, boxShadow: `0 2px 8px ${accent}33`, marginLeft: "auto" }}>
          <Ico d={ICONS.print} size={14} color="#fff" /> {printLabel === "Print" ? `Print ${size}` : printLabel}
        </button>
      </div>

      <PrintSizeProvider size={size}>{children}</PrintSizeProvider>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media print {
          .no-print { display: none !important; }
          body { margin: 0; padding: 0; background: #fff; }
          @page {
            size: ${size} ${portrait ? "portrait" : "landscape"};
            margin: ${pageNumbers ? `${paper.margin} ${paper.margin} 12mm ${paper.margin}` : paper.margin};
            ${pageNumbers ? `
            @bottom-center { content: "Page " counter(page) " of " counter(pages); font: 8pt Inter, Arial, sans-serif; color: #64748B; }
            @bottom-left { content: "${pageFooterLeft}"; font: 7pt Inter, Arial, sans-serif; color: #94A3B8; }` : ""}
          }
          #bill-print {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: 0 !important;
            height: auto !important;
          }
          ${size === "A4" ? ".print-wrap { padding: 0 !important; margin: 0 auto !important; }" : ""}
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          thead { display: table-header-group; }
        }
      `}</style>
    </div>
  );
}

// re-export so pages can build row fragments without importing React themselves
export { Fragment };
