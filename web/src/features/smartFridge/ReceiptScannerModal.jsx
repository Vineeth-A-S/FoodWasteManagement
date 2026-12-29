import React, { useEffect, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, FileText, Plus, Trash2, Upload, X } from "lucide-react";
import { resolveMediaUrl } from "../../config/env";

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
      const fallbackDate =
        activeDraft.purchase_date || new Date().toISOString().slice(0, 10);
      setEditableItems(
        activeDraft.extracted_items.map((item) => ({
          ...item,
          purchase_date: item.purchase_date || fallbackDate,
        }))
      );
    }
  }, [activeDraft]);

  const updateField = (idx, field, val) => {
    setEditableItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, [field]: val, needs_review: false } : it))
    );
  };

  const addBlankRow = () => {
    const defaultDate = activeDraft?.purchase_date || new Date().toISOString().slice(0, 10);
    setEditableItems((prev) => [
      ...prev,
      {
        raw_name: "Added by you",
        name: "",
        quantity: 1,
        storage_location: "fridge",
        shelf_life_days: 5,
        purchase_date: defaultDate,
        needs_review: false,
        is_manual: true,
      },
    ]);
  };

  const removeRow = (idx) => {
    setEditableItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const validItems = editableItems.filter((it) => String(it.name || "").trim().length > 0);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Scan a Grocery Receipt">
      <div className="modal-card" style={{ maxWidth: 860 }}>
        <div className="row-between" style={{ marginBottom: "0.75rem" }}>
          <h3>Scan a Grocery Receipt</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {!activeDraft ? (
          <div>
            <p className="muted" style={{ fontSize: "0.88rem" }}>
              Upload a photo of your grocery bill or paste your shopping list below. We&apos;ll
              read the item names, quantities, and purchase date so you can double-check and
              save them to your fridge.
            </p>

            <div className="grid-2" style={{ gap: "0.85rem", marginBottom: "1rem" }}>
              <div className="card" style={{ boxShadow: "none", background: "var(--surface-alt)" }}>
                <label htmlFor="ocr-file" style={{ fontWeight: 700, display: "block", marginBottom: 6 }}>
                  <Camera size={15} style={{ verticalAlign: "text-bottom" }} /> Upload Receipt Photo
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
                  Try a Sample Receipt
                </strong>
                <div className="row-gap">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={scanning}
                    onClick={() => onScan({ sampleKey: "bengaluru_grocery", source: "text_paste" })}
                  >
                    Clear Grocery Bill
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={scanning}
                    onClick={() => onScan({ sampleKey: "faded_handwritten", source: "text_paste" })}
                  >
                    Blurry / Short-hand Note
                  </button>
                </div>
              </div>
            </div>

            <div className="field">
              <label htmlFor="ocr-text">
                <FileText size={14} style={{ verticalAlign: "text-bottom" }} /> Or Paste Your Shopping List
              </label>
              <textarea
                id="ocr-text"
                className="textarea"
                placeholder={
                  sampleReceipts?.bengaluru_grocery ||
                  "e.g.\nDATE: 2026-12-24\nNandini Milk 1L x2\nSpinach 1 bunch\nSandwich Bread x1"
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
                <Upload size={15} /> {scanning ? "Reading receipt..." : "Read Receipt"}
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
                {editableItems.length === 0 ? (
                  <>
                    <AlertTriangle size={15} style={{ verticalAlign: "text-bottom" }} />{" "}
                    <strong>No grocery items were found on that bill.</strong> Non-grocery
                    lines were skipped automatically. Try a clearer photo or add items below.
                  </>
                ) : activeDraft.status === "needs_review" ? (
                  <>
                    <AlertTriangle size={15} style={{ verticalAlign: "text-bottom" }} />{" "}
                    <strong>Some details need a quick look.</strong> Only grocery items were
                    kept — check the highlighted items and purchase date below.
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} style={{ verticalAlign: "text-bottom" }} />{" "}
                    <strong>We found {editableItems.length} grocery items!</strong> Only
                    groceries were kept. Bought date:{" "}
                    <span className="mono">{activeDraft.purchase_date || "Today"}</span>.
                  </>
                )}
              </span>
              {activeDraft.ocr_engine === "tesseract" && (
                <span className="badge badge-green">Read from photo</span>
              )}
            </div>

            {activeDraft.preprocessed_image && (
              <div className="card decorative-only" style={{ boxShadow: "none", padding: "0.8rem", marginBottom: "0.85rem" }}>
                <strong style={{ fontSize: "0.84rem", display: "block", marginBottom: 6 }}>
                  Enhanced Receipt Photo
                </strong>
                <img
                  src={resolveMediaUrl(activeDraft.preprocessed_image)}
                  alt="Enhanced receipt"
                  style={{ maxHeight: 140, width: "100%", objectFit: "contain", borderRadius: 8 }}
                />
              </div>
            )}

            <div className="row-between" style={{ marginBottom: "0.5rem" }}>
              <h4 style={{ margin: 0 }}>Check & Edit Your Items</h4>
              <button type="button" className="btn btn-sm" onClick={addBlankRow}>
                <Plus size={14} /> Add Missing Item
              </button>
            </div>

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
                      Read from bill: <span className="mono">{it.raw_name}</span>
                    </span>
                    <div className="row-gap">
                      <span className={`badge ${it.needs_review ? "badge-yellow" : "badge-green"}`}>
                        {it.needs_review ? "Please check" : "Looks good"}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        style={{ minHeight: 28, padding: "2px 8px" }}
                        onClick={() => removeRow(idx)}
                        aria-label="Remove item"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="grid-4" style={{ gap: "0.5rem" }}>
                    <input
                      className="input"
                      aria-label="Item name"
                      placeholder="Item name"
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
                    <input
                      type="date"
                      className="input"
                      aria-label="Date bought"
                      title="Date of purchase"
                      value={it.purchase_date || ""}
                      onChange={(e) => updateField(idx, "purchase_date", e.target.value)}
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
                  </div>
                </div>
              ))}
            </div>

            <div className="row-between">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={validItems.length === 0}
                onClick={() => onConfirm({ draftId: activeDraft.id, items: validItems })}
              >
                <CheckCircle2 size={15} /> Add {validItems.length} Items to My Fridge
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
