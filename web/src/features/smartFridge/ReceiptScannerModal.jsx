import React, { useEffect, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, FileText, Upload, X } from "lucide-react";

export default function ReceiptScannerModal({
  activeDraft,
  scanning,
  sampleReceipts,
  onScan,
  onConfirm,
  onClose,
}) {
  const [rawText, setRawText] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [editableItems, setEditableItems] = useState([]);

  useEffect(() => {
    if (activeDraft?.extracted_items) {
      setEditableItems(activeDraft.extracted_items.map((item) => ({ ...item })));
    }
  }, [activeDraft]);

  const updateField = (idx, field, val) => {
    setEditableItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, [field]: val, needs_review: false } : it))
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Receipt OCR Scanner">
      <div className="modal-card" style={{ maxWidth: 820 }}>
        <div className="row-between" style={{ marginBottom: "0.75rem" }}>
          <h3>Receipt & Label OCR Pipeline (Assistive Draft)</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {!activeDraft ? (
          <div>
            <p className="muted" style={{ fontSize: "0.88rem" }}>
              Images pass through <strong>Capture → EXIF Orientation → Crop → Contrast Boost → OCR → Shelf-Life Normalization</strong>.
              OCR results always require household confirmation before setting reminders.
            </p>

            <div className="grid-2" style={{ gap: "0.85rem", marginBottom: "1rem" }}>
              <div className="card" style={{ boxShadow: "none", background: "var(--surface-alt)" }}>
                <label htmlFor="ocr-file" style={{ fontWeight: 700, display: "block", marginBottom: 6 }}>
                  <Camera size={15} style={{ verticalAlign: "text-bottom" }} /> Upload Receipt / Label Photo
                </label>
                <input
                  id="ocr-file"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                />
                {imageFile && (
                  <div className="muted" style={{ fontSize: "0.8rem", marginTop: 6 }}>
                    Selected: {imageFile.name}
                  </div>
                )}
              </div>

              <div className="card" style={{ boxShadow: "none", background: "var(--surface-alt)" }}>
                <strong style={{ display: "block", marginBottom: 6 }}>
                  Quick Sample Receipts (Pilot Test)
                </strong>
                <div className="row-gap">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={scanning}
                    onClick={() => onScan({ sampleKey: "bengaluru_grocery", source: "text_paste" })}
                  >
                    Clean Grocery Receipt
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={scanning}
                    onClick={() => onScan({ sampleKey: "faded_handwritten", source: "text_paste" })}
                  >
                    Faded / Noisy Receipt (Low Confidence)
                  </button>
                </div>
              </div>
            </div>

            <div className="field">
              <label htmlFor="ocr-text">
                <FileText size={14} style={{ verticalAlign: "text-bottom" }} /> Or Paste / Edit Receipt Lines
              </label>
              <textarea
                id="ocr-text"
                className="textarea"
                placeholder={
                  sampleReceipts?.bengaluru_grocery ||
                  "e.g.\nNandini Milk 1L x2\nSpinach 1 bunch\nSandwich Bread x1"
                }
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
            </div>

            <div className="row-between">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={scanning || (!imageFile && !rawText.trim())}
                onClick={() =>
                  onScan({
                    imageFile,
                    rawText,
                    source: imageFile ? "receipt_upload" : "text_paste",
                  })
                }
              >
                <Upload size={15} /> {scanning ? "Processing Pipeline..." : "Run Preprocessing & OCR"}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div
              className={`banner ${
                activeDraft.status === "needs_review" ? "banner-warn" : "banner-info"
              }`}
            >
              <span>
                {activeDraft.status === "needs_review" ? (
                  <>
                    <AlertTriangle size={15} style={{ verticalAlign: "text-bottom" }} />{" "}
                    <strong>Low OCR confidence ({Math.round(activeDraft.confidence_score * 100)}%).</strong>{" "}
                    Please review and correct flagged fields before adding to your Smart-Fridge.
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} style={{ verticalAlign: "text-bottom" }} />{" "}
                    <strong>Assistive OCR Draft Ready</strong> (Confidence:{" "}
                    {Math.round(activeDraft.confidence_score * 100)}%). Confirm items below.
                  </>
                )}
              </span>
            </div>

            <div className="grid-2" style={{ gap: "0.75rem", marginBottom: "0.85rem" }}>
              <div className="card" style={{ boxShadow: "none", padding: "0.8rem" }}>
                <strong style={{ fontSize: "0.84rem" }}>Preprocessing Pipeline Log</strong>
                <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem", fontSize: "0.8rem" }}>
                  {(activeDraft.preprocessing_steps || []).map((st, i) => (
                    <li key={i}>
                      <strong>{st.step.replace(/_/g, " ")}:</strong> {st.detail}
                    </li>
                  ))}
                </ul>
              </div>

              {activeDraft.preprocessed_image && (
                <div className="card decorative-only" style={{ boxShadow: "none", padding: "0.8rem" }}>
                  <strong style={{ fontSize: "0.84rem", display: "block", marginBottom: 6 }}>
                    Preprocessed Image (Cropped + Contrast Boost)
                  </strong>
                  <img
                    src={activeDraft.preprocessed_image}
                    alt="Preprocessed receipt"
                    style={{ maxHeight: 140, width: "100%", objectFit: "contain", borderRadius: 8 }}
                  />
                </div>
              )}
            </div>

            <h4 style={{ marginBottom: "0.5rem" }}>Review & Confirm Extracted Items</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", marginBottom: "1rem" }}>
              {editableItems.map((it, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "0.7rem",
                    borderRadius: 10,
                    border: it.needs_review ? "2px solid #e09f1f" : "1px solid var(--border)",
                    background: it.needs_review ? "#fff8e1" : "var(--surface-alt)",
                  }}
                >
                  <div className="row-between" style={{ marginBottom: "0.4rem" }}>
                    <span className="muted" style={{ fontSize: "0.78rem" }}>
                      Raw OCR: <span className="mono">{it.raw_name}</span>
                    </span>
                    <span className={`badge ${it.needs_review ? "badge-yellow" : "badge-green"}`}>
                      Conf: {Math.round((it.confidence || 0.85) * 100)}%
                    </span>
                  </div>
                  <div className="grid-4" style={{ gap: "0.5rem" }}>
                    <input
                      className="input"
                      aria-label="Item name"
                      value={it.name}
                      onChange={(e) => updateField(idx, "name", e.target.value)}
                    />
                    <input
                      type="number"
                      min="0.1"
                      step="0.5"
                      className="input"
                      aria-label="Quantity"
                      value={it.quantity}
                      onChange={(e) => updateField(idx, "quantity", Number(e.target.value))}
                    />
                    <select
                      className="select"
                      aria-label="Storage location"
                      value={it.storage_location}
                      onChange={(e) => updateField(idx, "storage_location", e.target.value)}
                    >
                      <option value="fridge">Fridge</option>
                      <option value="freezer">Freezer</option>
                      <option value="pantry">Pantry</option>
                    </select>
                    <input
                      type="number"
                      min="1"
                      className="input"
                      aria-label="Estimated shelf life days"
                      title="Shelf-life reminder days"
                      value={it.shelf_life_days}
                      onChange={(e) => updateField(idx, "shelf_life_days", Number(e.target.value))}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="row-between">
              <button type="button" className="btn" onClick={onClose}>
                Discard Draft
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onConfirm({ draftId: activeDraft.id, items: editableItems })}
              >
                <CheckCircle2 size={15} /> Confirm {editableItems.length} Items into Smart-Fridge
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
