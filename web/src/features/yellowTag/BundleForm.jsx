import React, { useEffect, useState } from "react";
import { MessageCircle, PlusCircle, ShieldAlert } from "lucide-react";
import { isValidWhatsAppNumber } from "../../utils/contact";

function defaultDeadlineValue() {
  const dt = new Date(Date.now() + 4 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export default function BundleForm({ onPublish, disabled, defaultWhatsapp = "" }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "bakery",
    total_quantity: 3,
    unit: "bundles",
    unit_weight_kg: 1.0,
    allergens: "Wheat (Gluten), Dairy",
    storage_notes: "Kept refrigerated at 4 C; consume within collection day.",
    contact_whatsapp: defaultWhatsapp,
    collection_deadline: defaultDeadlineValue(),
    pre_discount_value: 400,
    sale_price: 120,
    route: "sale_or_donation",
    donation_eligible: true,
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (defaultWhatsapp) {
      setForm((prev) =>
        prev.contact_whatsapp ? prev : { ...prev, contact_whatsapp: defaultWhatsapp }
      );
    }
  }, [defaultWhatsapp]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedWa = form.contact_whatsapp.trim();
    if (!isValidWhatsAppNumber(cleanedWa)) {
      setFormError(
        "Please enter a valid WhatsApp number (8 to 15 digits, e.g. +91 98765 43210) so receivers can reach you."
      );
      return;
    }
    setFormError("");
    const isoDeadline = new Date(form.collection_deadline).toISOString();
    await onPublish({
      ...form,
      contact_whatsapp: cleanedWa,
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
        <h3>Post a Surprise Bag Deal</h3>
        <span className="badge badge-yellow">Quick 1-minute listing</span>
      </div>

      {formError && (
        <div className="banner banner-error" style={{ fontSize: "0.84rem" }}>
          <span>{formError}</span>
        </div>
      )}

      <div className="grid-2" style={{ gap: "0.75rem" }}>
        <div className="field">
          <label htmlFor="yt-title">Deal Title *</label>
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
          <label htmlFor="yt-category">Food Type *</label>
          <select
            id="yt-category"
            className="select"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="bakery">Bakery</option>
            <option value="prepared_food">Cooked Meals / Buffet</option>
            <option value="dairy">Dairy & Chilled</option>
            <option value="produce">Fruits & Veggies</option>
            <option value="mixed_bundle">Mixed Surprise Bag</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="yt-desc">What&apos;s roughly inside?</label>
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
          <label htmlFor="yt-route">How to Share It</label>
          <select
            id="yt-route"
            className="select"
            value={form.route}
            onChange={(e) => setForm({ ...form, route: e.target.value })}
          >
            <option value="sale_or_donation">Discounted or Free for Charities</option>
            <option value="sale">Discounted Sale Only</option>
            <option value="donation">Free Donation Only</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="yt-preval">Regular Price (₹)</label>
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
          <label htmlFor="yt-price">Deal Price (₹)</label>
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
          <label htmlFor="yt-allergens">Allergy Info</label>
          <input
            id="yt-allergens"
            className="input"
            placeholder="e.g., Gluten, Dairy, Peanuts"
            value={form.allergens}
            onChange={(e) => setForm({ ...form, allergens: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="yt-storage">How to Store It *</label>
          <input
            id="yt-storage"
            className="input"
            placeholder="e.g., Keep in the fridge and eat today"
            value={form.storage_notes}
            onChange={(e) => setForm({ ...form, storage_notes: e.target.value })}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="yt-whatsapp">WhatsApp Number for Pickup *</label>
        <input
          id="yt-whatsapp"
          type="tel"
          required
          className="input"
          placeholder="e.g., +91 98765 43210"
          value={form.contact_whatsapp}
          onChange={(e) => {
            setForm({ ...form, contact_whatsapp: e.target.value });
            if (formError) setFormError("");
          }}
        />
        <div className="muted" style={{ fontSize: "0.78rem", marginTop: 3 }}>
          <MessageCircle size={12} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
          Kept private until a receiver reserves this bag, so they can message you on WhatsApp.
        </div>
      </div>

      <div className="banner banner-warn" style={{ fontSize: "0.82rem", marginBottom: "0.75rem" }}>
        <span>
          <ShieldAlert size={14} style={{ verticalAlign: "text-bottom" }} />{" "}
          <strong>Food Safety:</strong> Deals without storage instructions are held for a
          quick check, and pickup times can&apos;t be pushed later once posted.
        </span>
      </div>

      <button type="submit" className="btn btn-yellow" disabled={disabled}>
        <PlusCircle size={16} /> Post Deal
      </button>
    </form>
  );
}
