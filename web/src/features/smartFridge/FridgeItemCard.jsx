import React from "react";
import { BellRing, Check, Eye, Gift, Trash2 } from "lucide-react";
import StatusBadge from "../../components/common/StatusBadge";

export default function FridgeItemCard({ item, onAction }) {
  const isMonitoring = item.status === "monitoring";
  const reminderDate = new Date(item.estimated_reminder_date).toLocaleDateString();

  return (
    <article
      className="card"
      style={{
        borderLeft: item.alert_active ? "5px solid var(--urgent)" : "1px solid var(--border)",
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
            <span className="badge badge-muted">{item.storage_location}</span>
            {item.is_sealed && <span className="badge badge-green">Sealed</span>}
          </div>
          {item.alert_active && (
            <span className="badge badge-urgent">
              <BellRing size={12} /> 48h Alert Active
            </span>
          )}
        </div>

        <h4 style={{ fontSize: "1.08rem", marginBottom: "0.2rem" }}>{item.name}</h4>
        <div className="muted mono" style={{ fontSize: "0.82rem", marginBottom: "0.45rem" }}>
          {item.quantity} {item.unit} ({item.weight_kg} kg) · Bought {item.purchase_date}
        </div>

        <div
          style={{
            background: item.alert_active ? "var(--urgent-soft)" : "var(--surface-alt)",
            borderRadius: 10,
            padding: "0.55rem 0.7rem",
            fontSize: "0.82rem",
          }}
        >
          <div>
            <strong>Reminder Date:</strong> {reminderDate}{" "}
            <span className="mono">
              ({item.hours_until_reminder >= 0
                ? `${item.hours_until_reminder}h remaining`
                : `${Math.abs(item.hours_until_reminder)}h past reminder`})
            </span>
          </div>
          <div className="muted" style={{ fontSize: "0.76rem", marginTop: 2 }}>
            {item.safety_disclaimer}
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
            <Check size={14} /> Consumed
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onAction(item.id, "continue-monitoring")}
          >
            <Eye size={14} /> Keep Monitoring
          </button>
          <button
            type="button"
            className="btn btn-yellow btn-sm"
            onClick={() =>
              onAction(item.id, "offer-donation", {
                confirm_sealed_or_safe: true,
                storage_notes: `Stored in household ${item.storage_location}; verified sealed.`,
              })
            }
          >
            <Gift size={14} /> Offer Donation
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() =>
              onAction(item.id, "discard", { reason: "No longer fresh / discarded by household." })
            }
          >
            <Trash2 size={14} /> Discard
          </button>
        </div>
      )}
    </article>
  );
}
