import React from "react";
import { Ban, LogOut, Star } from "lucide-react";

export default function BannedScreen({ bannedInfo, onSignOut }) {
  const avg = bannedInfo?.average_rating;
  const count = bannedInfo?.rating_count;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "1.5rem",
        background: "var(--bg)",
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: 480,
          width: "100%",
          textAlign: "center",
          borderTop: "6px solid var(--urgent)",
          padding: "2rem 1.75rem",
        }}
        role="alert"
      >
        <div
          style={{
            width: 60,
            height: 60,
            margin: "0 auto 1rem",
            borderRadius: "50%",
            background: "var(--urgent-soft)",
            color: "var(--urgent)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Ban size={32} />
        </div>

        <h1 style={{ fontSize: "1.65rem", marginBottom: "0.4rem" }}>
          Account Banned
        </h1>

        <p className="muted" style={{ marginBottom: "1rem" }}>
          {bannedInfo?.detail ||
            "Your account has been permanently restricted because your average food quality rating dropped below 2.5 stars."}
        </p>

        {avg !== null && avg !== undefined && (
          <div
            style={{
              background: "var(--urgent-soft)",
              border: "1px solid #f3beb2",
              borderRadius: 12,
              padding: "0.85rem",
              marginBottom: "1.25rem",
            }}
          >
            <div
              className="row-gap"
              style={{
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "1.1rem",
                color: "var(--urgent)",
              }}
            >
              <Star size={18} fill="currentColor" />
              <span>{Number(avg).toFixed(1)} / 5 stars</span>
            </div>
            {count > 0 && (
              <div className="muted" style={{ fontSize: "0.82rem", marginTop: 4 }}>
                Based on {count} {count === 1 ? "review" : "reviews"} (minimum required: 2.5)
              </div>
            )}
          </div>
        )}

        <p className="muted" style={{ fontSize: "0.84rem", marginBottom: "1.25rem" }}>
          You cannot browse, reserve, post deals, or use any features on HarvestLoop with
          this account.
        </p>

        <button
          type="button"
          className="btn btn-danger"
          style={{ width: "100%" }}
          onClick={onSignOut}
        >
          <LogOut size={16} /> Back to Sign In
        </button>
      </div>
    </div>
  );
}
