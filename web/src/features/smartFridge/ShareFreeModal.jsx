import React, { useState } from "react";
import { Gift, MessageCircle, X } from "lucide-react";
import { isValidWhatsAppNumber } from "../../utils/contact";

export default function ShareFreeModal({
  itemName,
  defaultWhatsapp = "",
  defaultStorageNotes = "",
  onClose,
  onConfirm,
}) {
  const [whatsapp, setWhatsapp] = useState(defaultWhatsapp);
  const [storageNotes, setStorageNotes] = useState(defaultStorageNotes);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = whatsapp.trim();
    if (!isValidWhatsAppNumber(cleaned)) {
      setError("Please enter a valid WhatsApp number (8 to 15 digits, e.g. +91 98765 43210).");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await onConfirm({
        confirm_sealed_or_safe: true,
        contact_whatsapp: cleaned,
        storage_notes: storageNotes.trim() || "Stored safely; still unopened.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Share food free nearby"
    >
      <div className="modal-card">
        <div className="row-between" style={{ marginBottom: "0.75rem" }}>
          <h3 className="row-gap" style={{ margin: 0 }}>
            <Gift size={19} color="#9e6d00" /> Share Free Nearby
          </h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: "0 0 0.75rem" }}>
          Sharing <strong>{itemName}</strong> with neighbors for free.
        </p>

        {error && (
          <div className="banner banner-error" style={{ fontSize: "0.84rem" }}>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="share-wa">Your WhatsApp Number *</label>
            <input
              id="share-wa"
              type="tel"
              className="input"
              required
              placeholder="e.g., +91 98765 43210"
              value={whatsapp}
              onChange={(e) => {
                setWhatsapp(e.target.value);
                if (error) setError("");
              }}
            />
            <div className="muted" style={{ fontSize: "0.78rem", marginTop: 4 }}>
              <MessageCircle size={12} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
              Kept private until a neighbor reserves your food, so you can coordinate pickup easily.
            </div>
          </div>

          <div className="field">
            <label htmlFor="share-notes">Pickup / Storage Note (optional)</label>
            <input
              id="share-notes"
              className="input"
              placeholder="e.g., Kept in the fridge; unopened pack"
              value={storageNotes}
              onChange={(e) => setStorageNotes(e.target.value)}
            />
          </div>

          <div className="banner banner-info" style={{ fontSize: "0.82rem" }}>
            <span>
              Your home address and WhatsApp number stay hidden from browsing until someone
              reserves this item.
            </span>
          </div>

          <div className="row-between">
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-yellow" disabled={submitting}>
              <Gift size={15} /> {submitting ? "Sharing..." : "Share Free Now"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
