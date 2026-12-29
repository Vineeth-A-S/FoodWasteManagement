import React, { useState } from "react";
import { Star, X } from "lucide-react";

const STAR_LABELS = {
  1: "Poor quality",
  2: "Below average",
  3: "Okay",
  4: "Good quality",
  5: "Great quality",
};

export default function DonorRatingModal({
  reservation,
  mode = "confirm", // "confirm" | "rate"
  onClose,
  onSubmit,
  onSkip,
}) {
  const [stars, setStars] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeStar = hovered || stars;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmit({ rating: stars, comment: comment.trim() });
    setSubmitting(false);
  };

  const handleSkip = async () => {
    if (!onSkip) return;
    setSubmitting(true);
    await onSkip();
    setSubmitting(false);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Rate donor food quality"
    >
      <div className="modal-card" style={{ maxWidth: 480 }}>
        <div className="row-between" style={{ marginBottom: "0.6rem" }}>
          <h3>
            {mode === "confirm" ? "Confirm Pickup & Rate Food" : "Rate Food Quality"}
          </h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: "0 0 0.85rem", fontSize: "0.92rem" }}>
          <strong>{reservation.listing_title}</strong>
          <br />
          <span className="muted">Shared free by {reservation.donor_name}</span>
        </p>

        <form onSubmit={handleSubmit}>
          <div className="field" style={{ textAlign: "center", marginBottom: "1rem" }}>
            <label style={{ display: "block", marginBottom: "0.45rem" }}>
              How was the quality of the food?
            </label>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "0.45rem",
                marginBottom: "0.35rem",
              }}
              onMouseLeave={() => setHovered(0)}
            >
              {[1, 2, 3, 4, 5].map((value) => {
                const filled = value <= activeStar;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Rate ${value} out of 5 stars`}
                    onMouseEnter={() => setHovered(value)}
                    onClick={() => setStars(value)}
                    style={{
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      padding: 4,
                      color: filled ? "#e0a100" : "#c5cdc2",
                      transition: "transform 0.1s ease",
                    }}
                  >
                    <Star
                      size={34}
                      fill={filled ? "#f4c430" : "none"}
                      strokeWidth={1.75}
                    />
                  </button>
                );
              })}
            </div>
            <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "var(--primary)" }}>
              {stars} / 5 — {STAR_LABELS[activeStar]}
            </div>
          </div>

          <div className="field">
            <label htmlFor="rating-comment">Short note (optional)</label>
            <textarea
              id="rating-comment"
              className="textarea"
              style={{ minHeight: 72 }}
              maxLength={255}
              placeholder="e.g., Fresh and neatly packed, or smelled stale..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <div className="banner banner-info" style={{ fontSize: "0.8rem" }}>
            <span>
              Your rating helps neighbors know who shares good quality food. Donors with an
              average below <strong>2.5 stars</strong> are marked as risky with a warning.
            </span>
          </div>

          <div className="row-between" style={{ gap: "0.5rem" }}>
            {mode === "confirm" ? (
              <button
                type="button"
                className="btn btn-sm"
                disabled={submitting}
                onClick={handleSkip}
              >
                Skip Rating
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "confirm"
                ? "Mark Picked Up & Submit Rating"
                : "Submit Rating"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
