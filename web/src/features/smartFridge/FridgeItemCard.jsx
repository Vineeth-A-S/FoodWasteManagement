import React from "react";
import { BellRing, Check, Eye, Gift, Trash2 } from "lucide-react";
import StatusBadge from "../../components/common/StatusBadge";
import { formatStorage } from "../../utils/labels";

export default function FridgeItemCard({ item, onAction }) {
  const isMonitoring = item.status === "monitoring";
  const reminderDate = new Date(item.estimated_reminder_date).toLocaleDateString();
  const days = item.days_in_fridge ?? 0;
  const overTwoDays = Boolean(item.over_two_days);

  return (
    <article
      className="card"
      style={{
        borderLeft: overTwoDays || item.alert_active ? "5px solid var(--urgent)" : "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: "0.75rem",
      }}
    >
      <div>
        <div className="row-between" style={{ marginBottom: "0.4rem" }}>
          <div className="row-gap">
            <StatusBadge value={item.status} />
            <span className="badge badge-muted">{formatStorage(item.storage_location)}</span>
            {item.is_sealed && <span className="badge badge-green">Unopened</span>}
          </div>
          {overTwoDays ? (
            <span className="badge badge-urgent">
              <BellRing size={12} /> In fridge {days} days
            </span>
          ) : item.alert_active ? (
            <span className="badge badge-urgent">
              <BellRing size={12} /> Use Soon
            </span>
          ) : null}
        </div>

        <h4 style={{ fontSize: "1.08rem", marginBottom: "0.2rem" }}>{item.name}</h4>
        <div className="muted mono" style={{ fontSize: "0.82rem", marginBottom: "0.45rem" }}>
          Qty: {item.quantity} {item.unit} ({item.weight_kg} kg) · Bought {item.purchase_date}
        </div>

        <div
          style={{
            background: overTwoDays || item.alert_active ? "var(--urgent-soft)" : "var(--surface-alt)",
            borderRadius: 10,
            padding: "0.55rem 0.7rem",
            fontSize: "0.82rem",
          }}
        >
          <div>
            <strong>In fridge:</strong>{" "}
            <span className="mono">
              {days === 0 ? "Added today" : days === 1 ? "1 day" : `${days} days`}
            </span>
            {" · "}
            <strong>Use by reminder:</strong> {reminderDate}
          </div>
          <div className="muted" style={{ fontSize: "0.76rem", marginTop: 2 }}>
            {overTwoDays
              ? "Been here more than 2 days — please use soon or share free if unopened."
              : "Always check smell, look, and packaging before eating or sharing."}
          </div>
        </div>
      </div>

      {isMonitoring && (
        <div className="row-gap">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onAction(item.id, "consume")}
          >
            <Check size={14} /> Ate It
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onAction(item.id, "continue-monitoring")}
          >
            <Eye size={14} /> Keep Tracking
          </button>
          <button
            type="button"
            className="btn btn-yellow btn-sm"
            onClick={() =>
              onAction(item.id, "offer-donation", {
                confirm_sealed_or_safe: true,
                storage_notes: `Stored in ${formatStorage(item.storage_location).toLowerCase()}; still unopened.`,
              })
            }
          >
            <Gift size={14} /> Share Free
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() =>
              onAction(item.id, "discard", { reason: "No longer fresh." })
            }
          >
            <Trash2 size={14} /> Toss It
          </button>
        </div>
      )}
    </article>
  );
}
