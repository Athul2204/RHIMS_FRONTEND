// src/components/shared/StockBillParts.jsx
//
// Shared by the pharmacist's Stock Bills page and the manager's Stock Approvals page so both
// roles see a bill laid out the same way.

export const money = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  return isNaN(dt) ? d : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const fmtDateTime = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  return isNaN(dt) ? d : dt.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

const STATUS = {
  DRAFT:     { bg: "#F2F4F7", fg: "#475467", label: "Draft" },
  SUBMITTED: { bg: "#FEF3C7", fg: "#92400E", label: "Waiting for manager" },
  APPROVED:  { bg: "#DCFCE7", fg: "#166534", label: "Approved" },
  REJECTED:  { bg: "#FEE2E2", fg: "#B91C1C", label: "Rejected" },
};
export const STATUS_KEYS = ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"];
export const statusLabel = (s) => STATUS[s]?.label || s;

const TYPE_TAG = {
  MEDICINE: { label: "Medicine", bg: "#EFF6FF", fg: "#1D4ED8" },
  SUPPLY:   { label: "Supply",   bg: "#FEF3C7", fg: "#92400E" },
  GENERAL:  { label: "General",  bg: "#F3E8FF", fg: "#7E22CE" },
};
export const ITEM_TYPE_LABEL = { MEDICINE: "Medicine", SUPPLY: "Supply item", GENERAL: "General item" };

export function TypeTag({ type }) {
  const t = TYPE_TAG[type] || TYPE_TAG.MEDICINE;
  return (
    <span style={{ background: t.bg, color: t.fg, padding: "1px 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 700, marginRight: 6, whiteSpace: "nowrap" }}>
      {t.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.DRAFT;
  return (
    <span style={{ background: s.bg, color: s.fg, padding: "2px 9px", borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
      {s.label}
    </span>
  );
}

export const SETTLEMENT_LABEL = {
  CREDIT: "Credit (pay later)",
  PAID: "Paid on receipt",
  REFUND: "Cash refund",
  EXCHANGE: "Exchange for other products",
};

const th = { textAlign: "left", padding: "8px 10px", fontSize: 12, fontWeight: 600, color: "#475467", background: "#F9FAFB", borderBottom: "1px solid #EAECF0", whiteSpace: "nowrap" };
const td = { padding: "8px 10px", fontSize: 13, color: "#101828", borderBottom: "1px solid #F2F4F7", verticalAlign: "top" };
const num = { textAlign: "right", fontVariantNumeric: "tabular-nums" };

export const billNumber = (kind, b) => (kind === "purchase" ? b.bill_number : b.return_number);

/** Header facts for a bill (both kinds). */
export function BillFacts({ kind, bill }) {
  const rows =
    kind === "purchase"
      ? [
          ["Bill no.", bill.bill_number],
          ["Provider", bill.dealer_name],
          ["Agent", [bill.agent_name, bill.agent_phone].filter(Boolean).join(" · ")],
          ["Bill date", fmtDate(bill.bill_date)],
          ["Settlement", SETTLEMENT_LABEL[bill.settlement_method] || bill.settlement_method],
          ["Entered by", bill.created_by_name || "—"],
        ]
      : [
          ["Return no.", bill.return_number],
          ["Provider", bill.dealer_name],
          ["Agent", [bill.agent_name, bill.agent_phone].filter(Boolean).join(" · ")],
          ["Credit note / RMA", bill.credit_note_number || "—"],
          ["Return date", fmtDate(bill.return_date)],
          ["Settlement", SETTLEMENT_LABEL[bill.settlement_method] || bill.settlement_method],
          ["Entered by", bill.created_by_name || "—"],
        ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "10px 18px" }}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <div style={{ fontSize: 11, color: "#667085", textTransform: "uppercase", letterSpacing: 0.3 }}>{k}</div>
          <div style={{ fontSize: 13.5, color: "#101828", fontWeight: 500 }}>{v || "—"}</div>
        </div>
      ))}
      {bill.notes ? (
        <div style={{ gridColumn: "1 / -1" }}>
          <div style={{ fontSize: 11, color: "#667085", textTransform: "uppercase", letterSpacing: 0.3 }}>Notes</div>
          <div style={{ fontSize: 13, color: "#344054" }}>{bill.notes}</div>
        </div>
      ) : null}
    </div>
  );
}

/** Read-only items table. `renderActions(item)` adds an optional trailing cell (e.g. a remove button). */
export function BillItemsTable({ kind, bill, renderActions }) {
  const items = bill.items || [];
  if (!items.length) {
    return (
      <div style={{ padding: 18, textAlign: "center", color: "#667085", fontSize: 13, border: "1px dashed #D0D5DD", borderRadius: 8 }}>
        No items on this bill yet.
      </div>
    );
  }
  return (
    <div style={{ overflowX: "auto", border: "1px solid #EAECF0", borderRadius: 8 }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          {kind === "purchase" ? (
            <tr>
              <th style={th}>#</th><th style={th}>Medicine</th><th style={th}>Batch</th>
              <th style={{ ...th, ...num }}>Qty (strips/packs)</th><th style={{ ...th, ...num }}>Free</th><th style={{ ...th, ...num }}>Cost / pack</th>
              <th style={{ ...th, ...num }}>MRP / pack</th><th style={{ ...th, ...num }}>GST %</th>
              <th style={th}>Expiry</th><th style={{ ...th, ...num }}>Line total</th>
              {renderActions && <th style={th} />}
            </tr>
          ) : (
            <tr>
              <th style={th}>#</th><th style={th}>Medicine</th><th style={th}>Batch</th><th style={th}>Expiry</th>
              <th style={{ ...th, ...num }}>Qty</th><th style={th}>Reason</th>
              <th style={{ ...th, ...num }}>Unit cost</th><th style={{ ...th, ...num }}>Refund value</th>
              {renderActions && <th style={th} />}
            </tr>
          )}
        </thead>
        <tbody>
          {items.map((it, i) =>
            kind === "purchase" ? (
              <tr key={it.item_id}>
                <td style={td}>{i + 1}</td>
                <td style={td}><TypeTag type={it.item_type} /><b>{it.item_name}</b>{it.strength ? <span style={{ color: "#667085" }}> {it.strength}</span> : null}</td>
                <td style={td}>{it.batch_number}</td>
                <td style={{ ...td, ...num }}>
                  {it.quantity}
                  {it.pack_size > 1 ? <div style={{ fontSize: 11, color: "#667085" }}>× {it.pack_size} = {it.quantity * it.pack_size}</div> : null}
                </td>
                <td style={{ ...td, ...num }} title={it.free_quantity ? `${it.total_units} units go into stock at ${money(it.effective_unit_cost)} each` : undefined}>
                  {it.free_quantity ? <b style={{ color: "#15803D" }}>+{it.free_quantity}</b> : <span style={{ color: "#98A2B3" }}>—</span>}
                </td>
                <td style={{ ...td, ...num }}>
                  {money(it.cost_price)}
                  {it.pack_size > 1 ? <div style={{ fontSize: 11, color: "#667085" }}>{money(it.effective_unit_cost)} each</div> : null}
                </td>
                <td style={{ ...td, ...num }}>
                  {it.mrp == null ? "—" : money(it.mrp)}
                  {it.pack_size > 1 && it.unit_mrp != null ? <div style={{ fontSize: 11, color: "#667085" }}>{money(it.unit_mrp)} each</div> : null}
                </td>
                <td style={{ ...td, ...num }}>{Number(it.gst_percentage)}</td>
                <td style={td}>{it.expiry_date ? fmtDate(it.expiry_date) : "—"}</td>
                <td style={{ ...td, ...num, fontWeight: 600 }}>{money(it.line_total)}</td>
                {renderActions && <td style={td}>{renderActions(it)}</td>}
              </tr>
            ) : (
              <tr key={it.item_id}>
                <td style={td}>{i + 1}</td>
                <td style={td}><TypeTag type={it.item_type} /><b>{it.item_name}</b>{it.strength ? <span style={{ color: "#667085" }}> {it.strength}</span> : null}</td>
                <td style={td}>{it.batch_number}</td>
                <td style={td}>{it.expiry_date ? fmtDate(it.expiry_date) : "—"}</td>
                <td style={{ ...td, ...num }}>{it.quantity}</td>
                <td style={td}>{it.reason_label}{it.reason_details ? <div style={{ color: "#667085", fontSize: 12 }}>{it.reason_details}</div> : null}</td>
                <td style={{ ...td, ...num }}>{money(it.unit_cost)}</td>
                <td style={{ ...td, ...num, fontWeight: 600 }}>{money(it.refund_amount)}</td>
                {renderActions && <td style={td}>{renderActions(it)}</td>}
              </tr>
            )
          )}
        </tbody>
        <tfoot>
          {[
            [kind === "purchase" ? "Taxable total (at cost)" : "Taxable value of returned goods", bill.total_amount, false],
            ["GST", bill.gst_total, false],
            [kind === "purchase" ? "Invoice total (posted to the provider's ledger)" : "Credit note total (posted to the provider's ledger)", bill.ledger_amount, true],
          ].map(([label, amt, strong]) => (
            <tr key={label}>
              <td colSpan={kind === "purchase" ? 9 : 7} style={{ ...td, ...num, fontWeight: strong ? 700 : 500, background: "#F9FAFB", borderBottom: strong ? undefined : "none" }}>{label}</td>
              <td style={{ ...td, ...num, fontWeight: strong ? 700 : 500, background: "#F9FAFB", borderBottom: strong ? undefined : "none" }}>{money(amt)}</td>
              {renderActions && <td style={{ ...td, background: "#F9FAFB", borderBottom: strong ? undefined : "none" }} />}
            </tr>
          ))}
        </tfoot>
      </table>
    </div>
  );
}

/** Banner with the manager's decision (rejection reason / approval note). */
export function ReviewNote({ bill }) {
  if (bill.status !== "REJECTED" && !(bill.status === "APPROVED" && bill.review_notes)) return null;
  const bad = bill.status === "REJECTED";
  return (
    <div style={{
      padding: "10px 12px", borderRadius: 8, fontSize: 13,
      background: bad ? "#FEF2F2" : "#F0FDF4", border: `1px solid ${bad ? "#FECACA" : "#BBF7D0"}`, color: bad ? "#B91C1C" : "#166534",
    }}>
      <b>{bad ? "Rejected" : "Approved"} by {bill.reviewed_by_name || "manager"}</b>
      {bill.reviewed_at ? <span style={{ opacity: 0.8 }}> · {fmtDateTime(bill.reviewed_at)}</span> : null}
      {bill.review_notes ? <div style={{ marginTop: 4 }}>{bill.review_notes}</div> : null}
    </div>
  );
}
