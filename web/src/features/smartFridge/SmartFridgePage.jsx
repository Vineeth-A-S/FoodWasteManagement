import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  BellRing,
  Download,
  Plus,
  Refrigerator,
  ScanLine,
  Trash,
} from "lucide-react";
import EmptyState from "../../components/common/EmptyState";
import { demoLogin } from "../auth/authSlice";
import FridgeItemCard from "./FridgeItemCard";
import ReceiptScannerModal from "./ReceiptScannerModal";
import {
  addFridgeItemManual,
  clearActiveDraft,
  clearFridgeMessages,
  confirmOcrDraft,
  fetchFridgeAlerts,
  fetchFridgeItems,
  fetchShelfLifeReference,
  performFridgeAction,
  purgeFridgeRecords,
  scanReceiptOcr,
} from "./smartFridgeSlice";

export default function SmartFridgePage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, alerts, reference, activeDraft, scanning, error, toast } = useSelector(
    (state) => state.smartFridge
  );

  const [showScanner, setShowScanner] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [manualForm, setManualForm] = useState({
    name: "",
    category: "produce",
    quantity: 1,
    storage_location: "fridge",
    purchase_date: new Date().toISOString().slice(0, 10),
    is_sealed: true,
  });

  const loadAll = () => {
    dispatch(fetchShelfLifeReference());
    if (user) {
      dispatch(fetchFridgeItems());
      dispatch(fetchFridgeAlerts());
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleAction = async (itemId, actionType, payload) => {
    const res = await dispatch(performFridgeAction({ itemId, actionType, payload }));
    if (!res.error) loadAll();
  };

  const handleExport = async () => {
    const stored = JSON.parse(localStorage.getItem("hl_auth") || "null");
    const res = await fetch("/api/smart-fridge/items/export/", {
      headers: stored?.access ? { Authorization: `Bearer ${stored.access}` } : {},
    });
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smart_fridge_export_${user?.username || "household"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualAdd = async (e) => {
    e.preventDefault();
    const res = await dispatch(
      addFridgeItemManual({ ...manualForm, quantity: Number(manualForm.quantity) })
    );
    if (!res.error) {
      setShowManual(false);
      setManualForm((p) => ({ ...p, name: "" }));
      loadAll();
    }
  };

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 className="row-gap">
            <Refrigerator size={26} color="var(--info)" /> Household Smart-Fridge
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Assistive receipt OCR, shelf-life reminder estimates, 48-hour lead alerts, and
            one-click surplus donation with masked home address.
          </p>
        </div>

        {user ? (
          <div className="row-gap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowScanner(true)}
            >
              <ScanLine size={16} /> Scan Receipt / Label (OCR)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowManual((v) => !v)}
            >
              <Plus size={16} /> Manual Add
            </button>
            <button type="button" className="btn btn-sm" onClick={handleExport}>
              <Download size={14} /> Export Data
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm("Delete all your household Smart-Fridge and OCR records?")) {
                  dispatch(purgeFridgeRecords());
                }
              }}
            >
              <Trash size={14} /> Delete Records
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => dispatch(demoLogin("household_ananya"))}
          >
            Sign in as Ananya Rao (Demo Household)
          </button>
        )}
      </div>

      {toast && (
        <div className="banner banner-success">
          <span>{toast}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dispatch(clearFridgeMessages())}
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="banner banner-error">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dispatch(clearFridgeMessages())}
          >
            Dismiss
          </button>
        </div>
      )}

      {user && alerts.length > 0 && (
        <section className="banner banner-warn" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <div className="row-between">
            <strong className="row-gap">
              <BellRing size={18} color="var(--urgent)" />
              48-Hour Expiry Reminder Alerts ({alerts.length} items need attention)
            </strong>
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              Reminder only — not a food-safety guarantee
            </span>
          </div>
          <div className="grid-2" style={{ gap: "0.6rem", marginTop: "0.5rem" }}>
            {alerts.map((al) => (
              <div
                key={al.id}
                style={{
                  background: "#fff",
                  padding: "0.65rem 0.8rem",
                  borderRadius: 10,
                  border: "1px solid #efd06b",
                }}
              >
                <div className="row-between">
                  <strong>{al.name}</strong>
                  <span className="mono badge badge-urgent">{al.hours_until_reminder}h left</span>
                </div>
                <div className="row-gap" style={{ marginTop: "0.45rem" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleAction(al.id, "consume")}
                  >
                    Mark Consumed
                  </button>
                  <button
                    type="button"
                    className="btn btn-yellow btn-sm"
                    onClick={() =>
                      handleAction(al.id, "offer-donation", { confirm_sealed_or_safe: true })
                    }
                  >
                    Offer Donation
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleAction(al.id, "continue-monitoring")}
                  >
                    Monitor
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {showManual && user && (
        <form className="card" style={{ marginBottom: "1.2rem" }} onSubmit={handleManualAdd}>
          <h3>Manual Pantry / Fridge Entry (Fallback Path)</h3>
          <div className="grid-4">
            <div className="field">
              <label htmlFor="m-name">Item Name</label>
              <input
                id="m-name"
                className="input"
                required
                placeholder="e.g., Curd, Tomatoes, Milk"
                value={manualForm.name}
                onChange={(e) => setManualForm({ ...manualForm, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="m-qty">Quantity</label>
              <input
                id="m-qty"
                type="number"
                min="0.5"
                step="0.5"
                className="input"
                value={manualForm.quantity}
                onChange={(e) => setManualForm({ ...manualForm, quantity: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="m-loc">Storage</label>
              <select
                id="m-loc"
                className="select"
                value={manualForm.storage_location}
                onChange={(e) =>
                  setManualForm({ ...manualForm, storage_location: e.target.value })
                }
              >
                <option value="fridge">Refrigerator</option>
                <option value="freezer">Freezer</option>
                <option value="pantry">Dry Pantry</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="m-date">Purchase Date</label>
              <input
                id="m-date"
                type="date"
                className="input"
                value={manualForm.purchase_date}
                onChange={(e) =>
                  setManualForm({ ...manualForm, purchase_date: e.target.value })
                }
              />
            </div>
          </div>
          <div className="row-between">
            <label className="row-gap" style={{ fontSize: "0.88rem" }}>
              <input
                type="checkbox"
                checked={manualForm.is_sealed}
                onChange={(e) => setManualForm({ ...manualForm, is_sealed: e.target.checked })}
              />
              Unopened / sealed packaging (eligible for hyper-local donation)
            </label>
            <button type="submit" className="btn btn-primary btn-sm">
              Add with Shelf-Life Estimate
            </button>
          </div>
        </form>
      )}

      {!user ? (
        <EmptyState
          icon={Refrigerator}
          title="Sign in as a Household to Manage Your Smart-Fridge"
          description="Scan grocery receipts, confirm OCR drafts, receive 48-hour reminders, and route sealed surplus to neighbors or NGOs."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => dispatch(demoLogin("household_ananya"))}
            >
              Launch Demo Household (Ananya Rao)
            </button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ScanLine}
          title="Your Smart-Fridge is Empty"
          description="Upload a receipt photo, test a sample receipt, or add items manually to generate 48-hour expiry reminders."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowScanner(true)}
            >
              Scan First Receipt
            </button>
          }
        />
      ) : (
        <section className="grid-3" style={{ marginBottom: "1.5rem" }}>
          {items.map((item) => (
            <FridgeItemCard key={item.id} item={item} onAction={handleAction} />
          ))}
        </section>
      )}

      {reference && (
        <section className="card" style={{ marginTop: "1rem" }}>
          <div className="row-between" style={{ marginBottom: "0.5rem" }}>
            <h3>Shelf-Life Reference Table & OCR Target</h3>
            <span className="badge badge-green">
              Usable OCR: {reference.ocr_metrics.usable_rate_percent}% (Target ≥{" "}
              {reference.ocr_metrics.target_percent}%)
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Keyword</th>
                  <th>Normalized Item</th>
                  <th>Category</th>
                  <th>Default Storage</th>
                  <th>Shelf-Life Reminder</th>
                </tr>
              </thead>
              <tbody>
                {reference.shelf_life_table.slice(0, 10).map((row) => (
                  <tr key={row.keyword}>
                    <td className="mono">{row.keyword}</td>
                    <td>{row.normalized_name}</td>
                    <td>{row.category}</td>
                    <td>{row.storage_location}</td>
                    <td className="mono">{row.shelf_life_days} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {showScanner && (
        <ReceiptScannerModal
          activeDraft={activeDraft}
          scanning={scanning}
          sampleReceipts={reference?.sample_receipts}
          onScan={(payload) => dispatch(scanReceiptOcr(payload))}
          onConfirm={async (payload) => {
            const res = await dispatch(confirmOcrDraft(payload));
            if (!res.error) {
              setShowScanner(false);
              loadAll();
            }
          }}
          onClose={() => {
            dispatch(clearActiveDraft());
            setShowScanner(false);
          }}
        />
      )}
    </div>
  );
}
