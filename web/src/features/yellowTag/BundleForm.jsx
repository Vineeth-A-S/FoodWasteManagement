import React, { useState } from "react";
import { PlusCircle, ShieldAlert } from "lucide-react";

function defaultDeadlineValue() {
  const dt = new Date(Date.now() + 4 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export default function BundleForm({ onPublish, disabled }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "bakery",
    total_quantity: 3,
    unit: "bundles",
    unit_weight_kg: 1.0,
    allergens: "Wheat (Gluten), Dairy",
    storage_notes: "Kept refrigerated at 4 C; consume within collection day.",
    collection_deadline: defaultDeadlineValue(),
    pre_discount_value: 400,
    sale_price: 120,
    route: "sale_or_donation",
    donation_eligible: true,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const isoDeadline = new Date(form.collection_deadline).toISOString();
    await onPublish({
      ...form,
      total_quantity: Number(form.total_quantity),
      unit_weight_kg: Number(form.unit_weight_kg),
      pre_discount_value: Number(form.pre_discount_value),
      sale_price: form.route === "donation" ? 0 : Number(form.sale_price),
      donation_eligible: form.route === "donation" || form.donation_eligible,
      collection_deadline: isoDeadline,
    });
    setForm((prev) => ({ ...prev, title: "", description: "" }));
  };

  return (
    <form className="card card-yellow" onSubmit={handleSubmit}>
      <div className="row-between" style={{ marginBottom: "0.75rem" }}>
        <h3>Publish Yellow Tag Magic-Bag Bundle</h3>
        <span className="badge badge-yellow">No per-SKU entry required</span>
      </div>

      <div className="grid-2" style={{ gap: "0.75rem" }}>
        <div className="field">
          <label htmlFor="yt-title">Bundle Title *</label>
          <input
            id="yt-title"
            className="input"
            required
            placeholder="e.g., Closing-Time Artisan Pastry Bag"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-category">Food Category *</label>
          <select
            id="yt-category"
            className="select"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="bakery">Bakery & Pastries</option>
            <option value="prepared_food">Prepared Food / Hotel Buffet</option>
            <option value="dairy">Dairy & Chilled</option>
            <option value="produce">Fresh Produce</option>
            <option value="mixed_bundle">Mixed Surplus Bundle</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="yt-desc">Approximate Bundle Contents</label>
        <textarea
          id="yt-desc"
          className="textarea"
          style={{ minHeight: 64 }}
          placeholder="Describe typical items inside this surplus bundle..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>

      <div className="grid-4">
        <div className="field">
          <label htmlFor="yt-qty">Quantity</label>
          <input
            id="yt-qty"
            type="number"
            min="1"
            step="1"
            className="input"
            value={form.total_quantity}
            onChange={(e) => setForm({ ...form, total_quantity: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-unit">Unit</label>
          <input
            id="yt-unit"
            className="input"
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-weight">Weight / Unit (kg)</label>
          <input
            id="yt-weight"
            type="number"
            min="0.1"
            step="0.1"
            className="input"
            value={form.unit_weight_kg}
            onChange={(e) => setForm({ ...form, unit_weight_kg: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-deadline">Collection Deadline *</label>
          <input
            id="yt-deadline"
            type="datetime-local"
            className="input"
            required
            value={form.collection_deadline}
            onChange={(e) => setForm({ ...form, collection_deadline: e.target.value })}
          />
        </div>
      </div>

      <div className="grid-3">
        <div className="field">
          <label htmlFor="yt-route">Redistribution Route</label>
          <select
            id="yt-route"
            className="select"
            value={form.route}
            onChange={(e) => setForm({ ...form, route: e.target.value })}
          >
            <option value="sale_or_donation">Discounted Sale + Donation Eligible</option>
            <option value="sale">Discounted Sale Only</option>
            <option value="donation">Direct Donation Only</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="yt-preval">Pre-Discount Value (₹)</label>
          <input
            id="yt-preval"
            type="number"
            min="0"
            className="input"
            value={form.pre_discount_value}
            onChange={(e) => setForm({ ...form, pre_discount_value: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-price">Yellow Tag Price (₹)</label>
          <input
            id="yt-price"
            type="number"
            min="0"
            className="input"
            disabled={form.route === "donation"}
            value={form.route === "donation" ? 0 : form.sale_price}
            onChange={(e) => setForm({ ...form, sale_price: e.target.value })}
          />
        </div>
      </div>

      <div className="grid-2" style={{ gap: "0.75rem" }}>
        <div className="field">
          <label htmlFor="yt-allergens">Allergens Declaration</label>
          <input
            id="yt-allergens"
            className="input"
            placeholder="e.g., Gluten, Dairy, Peanuts"
            value={form.allergens}
            onChange={(e) => setForm({ ...form, allergens: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-storage">Mandatory Storage & Handling Notes</label>
          <input
            id="yt-storage"
            className="input"
            placeholder="Leave blank to test automatic safety pause..."
            value={form.storage_notes}
            onChange={(e) => setForm({ ...form, storage_notes: e.target.value })}
          />
        </div>
      </div>

      <div className="banner banner-warn" style={{ fontSize: "0.82rem", marginBottom: "0.75rem" }}>
        <span>
          <ShieldAlert size={14} style={{ verticalAlign: "text-bottom" }} />{" "}
          <strong>Safety Rule:</strong> Listings missing storage notes are auto-paused for review,
          and collection deadlines cannot be extended after publishing.
        </span>
      </div>

      <button type="submit" className="btn btn-yellow" disabled={disabled}>
        <PlusCircle size={16} /> Publish Yellow Tag Bundle
      </button>
    </form>
  );
}
