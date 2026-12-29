import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  BellRing,
  CheckCheck,
  Download,
  Plus,
  Refrigerator,
  ScanLine,
  Trash,
} from "lucide-react";
import EmptyState from "../../components/common/EmptyState";
import { apiRequest } from "../../services/apiClient";
import { fetchCurrentUser } from "../auth/authSlice";
import FridgeItemCard from "./FridgeItemCard";
import ReceiptScannerModal from "./ReceiptScannerModal";
import ShareFreeModal from "./ShareFreeModal";
import { formatCategory, formatStorage } from "../../utils/labels";
import {
  addFridgeItemManual,
  clearActiveDraft,
  clearFridgeMessages,
  confirmOcrDraft,
  fetchFridgeAlerts,
  fetchFridgeItems,
  fetchFridgeNotifications,
  fetchShelfLifeReference,
  markAllFridgeNotificationsRead,
  markFridgeNotificationRead,
  performFridgeAction,
  purgeFridgeRecords,
  scanReceiptOcr,
} from "./smartFridgeSlice";

const STATUS_FILTERS = [
  { id: "", label: "All Items" },
  { id: "monitoring", label: "Tracking" },
  { id: "consumed", label: "Eaten" },
  { id: "donated", label: "Shared Free" },
  { id: "discarded", label: "Tossed" },
];

export default function SmartFridgePage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, notifications, reference, activeDraft, scanning, error, toast } =
    useSelector((state) => state.smartFridge);

  const [showScanner, setShowScanner] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [shareTarget, setShareTarget] = useState(null); // { itemId, itemName, storageNotes }
  const [statusFilter, setStatusFilter] = useState("");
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
      dispatch(fetchFridgeItems(""));
      dispatch(fetchFridgeAlerts());
      dispatch(fetchFridgeNotifications());
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleAction = async (itemId, actionType, payload) => {
    if (actionType === "offer-donation") {
      const matchedItem = items.find((it) => it.id === itemId);
      setShareTarget({
        itemId,
        itemName: matchedItem?.name || "fridge item",
        storageNotes:
          payload?.storage_notes ||
          (matchedItem
            ? `Stored in ${formatStorage(matchedItem.storage_location).toLowerCase()}; still unopened.`
            : "Stored safely; still unopened."),
      });
      return;
    }
    const res = await dispatch(performFridgeAction({ itemId, actionType, payload }));
    if (!res.error) loadAll();
  };

  const handleExport = async () => {
    try {
      const data = await apiRequest("/smart-fridge/items/export/");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `my_fridge_${user?.username || "home"}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      window.alert(err.message || "Could not export your list.");
    }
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

  const unreadNotifications = notifications.filter((n) => !n.is_read);
  const filteredItems = statusFilter
    ? items.filter((it) => it.status === statusFilter)
    : items;

  const monitoringCount = items.filter((it) => it.status === "monitoring").length;
  const consumedCount = items.filter((it) => it.status === "consumed").length;

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 className="row-gap">
            <Refrigerator size={26} color="var(--info)" /> My Smart Fridge
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Scan grocery receipts, track what you eat or keep, and get a reminder whenever
            an item has been in your fridge for more than 2 days.
          </p>
        </div>

        {user ? (
          <div className="row-gap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowScanner(true)}
            >
              <ScanLine size={16} /> Scan a Receipt
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowManual((v) => !v)}
            >
              <Plus size={16} /> Add Manually
            </button>
            <button type="button" className="btn btn-sm" onClick={handleExport}>
              <Download size={14} /> Download My List
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm("Remove all items and scan history from your fridge?")) {
                  dispatch(purgeFridgeRecords());
                }
              }}
            >
              <Trash size={14} /> Clear My List
            </button>
          </div>
        ) : (
          <Link to="/auth" className="btn btn-primary">
            Sign In
          </Link>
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

      {user && unreadNotifications.length > 0 && (
        <section
          className="banner banner-warn"
          style={{ flexDirection: "column", alignItems: "stretch" }}
        >
          <div className="row-between">
            <strong className="row-gap">
              <BellRing size={18} color="var(--urgent)" />
              Reminders: {unreadNotifications.length}{" "}
              {unreadNotifications.length === 1 ? "item has" : "items have"} been in your fridge
              over 2 days
            </strong>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => dispatch(markAllFridgeNotificationsRead())}
            >
              <CheckCheck size={14} /> Mark all read
            </button>
          </div>
          <div className="grid-2" style={{ gap: "0.6rem", marginTop: "0.55rem" }}>
            {unreadNotifications.map((notif) => (
              <div
                key={notif.id}
                style={{
                  background: "#fff",
                  padding: "0.7rem 0.85rem",
                  borderRadius: 10,
                  border: "1px solid #efd06b",
                }}
              >
                <div className="row-between" style={{ marginBottom: "0.25rem" }}>
                  <strong>{notif.item_name}</strong>
                  <span className="mono badge badge-urgent">
                    {notif.days_in_fridge} days in fridge
                  </span>
                </div>
                <div className="muted" style={{ fontSize: "0.82rem", marginBottom: "0.5rem" }}>
                  {notif.message}
                </div>
                <div className="row-gap">
                  {notif.item_status === "monitoring" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleAction(notif.fridge_item, "consume")}
                      >
                        Ate It
                      </button>
                      <button
                        type="button"
                        className="btn btn-yellow btn-sm"
                        onClick={() =>
                          handleAction(notif.fridge_item, "offer-donation", {
                            confirm_sealed_or_safe: true,
                          })
                        }
                      >
                        Share Free
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => dispatch(markFridgeNotificationRead(notif.id))}
                  >
                    Got it
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {showManual && user && (
        <form className="card" style={{ marginBottom: "1.2rem" }} onSubmit={handleManualAdd}>
          <h3>Add an Item to Your Fridge</h3>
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
              <label htmlFor="m-qty">How many?</label>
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
              <label htmlFor="m-loc">Stored in</label>
              <select
                id="m-loc"
                className="select"
                value={manualForm.storage_location}
                onChange={(e) =>
                  setManualForm({ ...manualForm, storage_location: e.target.value })
                }
              >
                <option value="fridge">Fridge</option>
                <option value="freezer">Freezer</option>
                <option value="pantry">Pantry</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="m-date">Date Bought</label>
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
              Unopened / still sealed (can be shared free with neighbors)
            </label>
            <button type="submit" className="btn btn-primary btn-sm">
              Add Item
            </button>
          </div>
        </form>
      )}

      {!user ? (
        <EmptyState
          icon={Refrigerator}
          title="Sign in to track your groceries"
          description="Snap a receipt or add items from home to get reminders when food stays in your fridge over 2 days."
          action={
            <Link to="/auth" className="btn btn-primary">
              Sign In
            </Link>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ScanLine}
          title="Your fridge list is empty"
          description="Scan a grocery receipt or add an item manually to start getting friendly reminders."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowScanner(true)}
            >
              Scan Your First Receipt
            </button>
          }
        />
      ) : (
        <>
          <div className="row-between" style={{ marginBottom: "0.9rem" }}>
            <div className="row-gap">
              {STATUS_FILTERS.map((sf) => (
                <button
                  key={sf.id || "all"}
                  type="button"
                  className={`btn btn-sm ${statusFilter === sf.id ? "btn-primary" : ""}`}
                  onClick={() => setStatusFilter(sf.id)}
                >
                  {sf.label}
                </button>
              ))}
            </div>
            <div className="muted" style={{ fontSize: "0.85rem" }}>
              <strong>{monitoringCount}</strong> tracking ·{" "}
              <strong>{consumedCount}</strong> eaten
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="card muted" style={{ marginBottom: "1.5rem" }}>
              No items in this category yet.
            </div>
          ) : (
            <section className="grid-3" style={{ marginBottom: "1.5rem" }}>
              {filteredItems.map((item) => (
                <FridgeItemCard key={item.id} item={item} onAction={handleAction} />
              ))}
            </section>
          )}
        </>
      )}

      {reference && (
        <section className="card" style={{ marginTop: "1rem" }}>
          <div className="row-between" style={{ marginBottom: "0.5rem" }}>
            <h3>How Long Common Foods Usually Last</h3>
            <span className="muted" style={{ fontSize: "0.82rem" }}>
              We send reminders after 2 days in your fridge
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Food</th>
                  <th>Type</th>
                  <th>Best Stored In</th>
                  <th>Usually Lasts</th>
                </tr>
              </thead>
              <tbody>
                {reference.shelf_life_table.slice(0, 12).map((row) => (
                  <tr key={row.keyword}>
                    <td><strong>{row.normalized_name}</strong></td>
                    <td>{formatCategory(row.category)}</td>
                    <td>{formatStorage(row.storage_location)}</td>
                    <td className="mono">{row.shelf_life_days} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {shareTarget && (
        <ShareFreeModal
          itemName={shareTarget.itemName}
          defaultWhatsapp={user?.phone || ""}
          defaultStorageNotes={shareTarget.storageNotes}
          onClose={() => setShareTarget(null)}
          onConfirm={async (payload) => {
            const res = await dispatch(
              performFridgeAction({
                itemId: shareTarget.itemId,
                actionType: "offer-donation",
                payload,
              })
            );
            if (!res.error) {
              setShareTarget(null);
              if (!user?.phone && payload.contact_whatsapp) {
                dispatch(fetchCurrentUser());
              }
              loadAll();
            }
          }}
        />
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
