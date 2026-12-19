import React from "react";

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card" style={{ textAlign: "center", padding: "2.25rem 1.5rem" }}>
      {Icon && (
        <div
          style={{
            width: 48,
            height: 48,
            margin: "0 auto 0.75rem",
            borderRadius: 12,
            background: "var(--surface-alt)",
            display: "grid",
            placeItems: "center",
            color: "var(--primary)",
          }}
        >
          <Icon size={24} />
        </div>
      )}
      <h3>{title}</h3>
      <p className="muted" style={{ maxWidth: 460, margin: "0.35rem auto 1rem" }}>
        {description}
      </p>
      {action}
    </div>
  );
}
