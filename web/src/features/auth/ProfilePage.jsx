import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  LocateFixed,
  MapPin,
  Save,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import { getCurrentLocationWithAddress } from "../../utils/geolocation";
import { formatRole } from "../../utils/labels";
import { fetchCurrentUser, fetchMyRatings, updateProfile } from "./authSlice";

function StarRow({ value, size = 16 }) {
  const rounded = Math.round(Number(value) || 0);
  return (
    <span style={{ display: "inline-flex", gap: 2, verticalAlign: "text-bottom" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          color={n <= rounded ? "#d9a714" : "#c5cdc2"}
          fill={n <= rounded ? "#f4c430" : "none"}
        />
      ))}
    </span>
  );
}

export default function ProfilePage() {
  const dispatch = useDispatch();
  const { user, myRatings, ratingsLoading, ratingsError } = useSelector(
    (state) => state.auth
  );

  const [form, setForm] = useState({
    organization_name: "",
    neighborhood: "",
    address_private: "",
    phone: "",
    service_radius_km: 3.0,
    latitude: null,
    longitude: null,
  });
  const isDirtyRef = useRef(false);
  const lastUserIdRef = useRef(null);
  const [locating, setLocating] = useState(false);
  const [locNote, setLocNote] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [saveErr, setSaveErr] = useState("");

  useEffect(() => {
    if (user) {
      dispatch(fetchCurrentUser());
      dispatch(fetchMyRatings());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, user?.id]);

  useEffect(() => {
    if (!user) {
      lastUserIdRef.current = null;
      isDirtyRef.current = false;
      return;
    }
    const switchedUser = lastUserIdRef.current !== user.id;
    if (switchedUser || !isDirtyRef.current) {
      lastUserIdRef.current = user.id;
      isDirtyRef.current = false;
      setForm({
        organization_name: user.organization_name || "",
        neighborhood: user.neighborhood || "",
        address_private: user.address_private || "",
        phone: user.phone || "",
        service_radius_km: user.service_radius_km ?? 3.0,
        latitude: Number.isFinite(Number(user.latitude)) ? Number(user.latitude) : null,
        longitude: Number.isFinite(Number(user.longitude)) ? Number(user.longitude) : null,
      });
    }
  }, [user]);

  const updateField = (key, value) => {
    isDirtyRef.current = true;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setLocNote(null);
    setSavedMsg("");
    try {
      const result = await getCurrentLocationWithAddress();
      isDirtyRef.current = true;
      setForm((prev) => ({
        ...prev,
        address_private: result.address,
        neighborhood: result.neighborhood || prev.neighborhood,
        latitude: result.lat,
        longitude: result.lon,
      }));
      if (result.usedFallbackLabel) {
        setLocNote({
          type: "info",
          text: "Location found, though we couldn't look up the street name. Please type your street and flat number, then click Save Changes.",
        });
      } else if (result.source === "network") {
        setLocNote({
          type: "info",
          text: "Approximate address filled from your internet connection. Please check and add your flat or door number, then click Save Changes.",
        });
      } else {
        setLocNote({
          type: "success",
          text: "Address filled from your current location. Please add your flat or door number if needed, then click Save Changes.",
        });
      }
    } catch (err) {
      setLocNote({
        type: "warn",
        text:
          err?.message ||
          "Could not get your current location. Please type your pickup address manually.",
      });
    } finally {
      setLocating(false);
    }
  };

  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 480, margin: "2rem auto", textAlign: "center" }}>
        <h2>Sign in to view your profile</h2>
        <p className="muted">
          See your account details, food quality ratings, and reviews from neighbors.
        </p>
        <Link to="/auth" className="btn btn-primary">
          Sign In
        </Link>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setSaveErr("");
    const payload = {
      organization_name: form.organization_name,
      neighborhood: form.neighborhood,
      address_private: form.address_private,
      phone: form.phone,
      service_radius_km: Number(form.service_radius_km),
    };
    if (form.latitude !== null && Number.isFinite(form.latitude)) {
      payload.latitude = form.latitude;
    }
    if (form.longitude !== null && Number.isFinite(form.longitude)) {
      payload.longitude = form.longitude;
    }
    const res = await dispatch(updateProfile(payload));
    setSaving(false);
    if (res.error) {
      setSaveErr(res.error.message || "Could not update your profile.");
    } else {
      isDirtyRef.current = false;
      setLocNote(null);
      setSavedMsg("Profile updated!");
    }
  };

  const avg = myRatings?.average_rating ?? user.average_rating;
  const count = myRatings?.rating_count ?? user.rating_count ?? 0;
  const reviews = myRatings?.ratings || [];
  const initials = (user.display_name || user.username || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("");

  return (
    <div>
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div className="row-between" style={{ alignItems: "center" }}>
          <div className="row-gap" style={{ gap: "1rem" }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "var(--primary)",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                fontFamily: "var(--font-display)",
                fontSize: "1.4rem",
                fontWeight: 700,
              }}
            >
              {initials}
            </div>
            <div>
              <div className="row-gap">
                <h1 style={{ fontSize: "1.55rem", margin: 0 }}>{user.display_name}</h1>
                <span className="badge badge-green">{formatRole(user.role)}</span>
                {user.verified && (
                  <span className="badge badge-info">
                    <ShieldCheck size={12} /> Verified
                  </span>
                )}
              </div>
              <div className="muted" style={{ fontSize: "0.86rem", marginTop: 4 }}>
                <User size={13} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />@
                {user.username}
                {" · "}
                <MapPin size={13} style={{ verticalAlign: "text-bottom", marginRight: 3 }} />
                {user.neighborhood}
              </div>
            </div>
          </div>

          <span className="badge badge-green" style={{ fontSize: "0.82rem", padding: "0.35rem 0.75rem" }}>
            <CheckCircle2 size={14} /> Good Standing
          </span>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        {/* Ratings summary & reviews */}
        <section className="card card-yellow">
          <h3 className="row-gap" style={{ marginBottom: "0.75rem" }}>
            <Star size={19} color="#9e6d00" fill="#f4c430" /> My Food Quality Ratings
          </h3>

          <div
            style={{
              background: "var(--surface-alt)",
              borderRadius: 12,
              padding: "1rem",
              marginBottom: "1rem",
            }}
          >
            {count > 0 && avg !== null && avg !== undefined ? (
              <div className="row-between">
                <div>
                  <div className="kpi-value" style={{ color: "var(--primary)" }}>
                    {Number(avg).toFixed(1)}{" "}
                    <span style={{ fontSize: "1.1rem", color: "var(--text-muted)" }}>/ 5</span>
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <StarRow value={avg} size={18} />
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 700, fontSize: "1rem" }}>
                    {count} {count === 1 ? "Review" : "Reviews"}
                  </div>
                  <div className="muted" style={{ fontSize: "0.8rem" }}>
                    Average from shared free food
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>No ratings yet</div>
                <div className="muted" style={{ fontSize: "0.85rem" }}>
                  When neighbors pick up food you share for free, their 5-star ratings will
                  appear here.
                </div>
              </div>
            )}
          </div>

          <div className="banner banner-info" style={{ fontSize: "0.8rem" }}>
            <span>
              <strong>Community trust rule:</strong> Accounts whose average food quality
              rating drops below <strong>2.5 stars</strong> are automatically banned to keep
              everyone safe.
            </span>
          </div>

          <h4 style={{ marginTop: "0.5rem", marginBottom: "0.6rem" }}>Reviews Received</h4>

          {ratingsLoading ? (
            <p className="muted">Loading your ratings...</p>
          ) : ratingsError ? (
            <div className="banner banner-error">{ratingsError}</div>
          ) : reviews.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              Nobody has rated your shared food yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    padding: "0.75rem 0.85rem",
                    background: "var(--surface)",
                  }}
                >
                  <div className="row-between" style={{ marginBottom: 4 }}>
                    <div className="row-gap">
                      <StarRow value={rev.rating} size={15} />
                      <strong className="mono" style={{ fontSize: "0.82rem" }}>
                        {rev.rating}/5
                      </strong>
                    </div>
                    <span className="muted mono" style={{ fontSize: "0.75rem" }}>
                      {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                    {rev.listing_title}
                  </div>
                  <div className="muted" style={{ fontSize: "0.8rem" }}>
                    Rated by {rev.reviewer_name}
                  </div>
                  {rev.comment && (
                    <div style={{ fontSize: "0.85rem", marginTop: 6 }}>
                      &ldquo;{rev.comment}&rdquo;
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Edit profile */}
        <section className="card">
          <h3 style={{ marginBottom: "0.75rem" }}>Account Details</h3>

          {savedMsg && <div className="banner banner-success">{savedMsg}</div>}
          {saveErr && <div className="banner banner-error">{saveErr}</div>}

          <form onSubmit={handleSave}>
            <div className="field">
              <label htmlFor="prof-org">Name or Shop Name</label>
              <input
                id="prof-org"
                className="input"
                value={form.organization_name}
                onChange={(e) => updateField("organization_name", e.target.value)}
              />
            </div>

            <div className="grid-2" style={{ gap: "0.75rem" }}>
              <div className="field">
                <label htmlFor="prof-neighborhood">Area / Neighborhood</label>
                <input
                  id="prof-neighborhood"
                  className="input"
                  maxLength={120}
                  value={form.neighborhood}
                  onChange={(e) => updateField("neighborhood", e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="prof-radius">Search Distance (km)</label>
                <input
                  id="prof-radius"
                  type="number"
                  min="0.5"
                  max="5"
                  step="0.5"
                  className="input"
                  value={form.service_radius_km}
                  onChange={(e) => updateField("service_radius_km", e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="prof-phone">
                WhatsApp Number (shared with receivers after they reserve)
              </label>
              <input
                id="prof-phone"
                type="tel"
                className="input"
                placeholder="e.g., +91 98765 43210"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
              />
              <div className="muted" style={{ fontSize: "0.78rem", marginTop: 3 }}>
                Pre-filled automatically whenever you donate or post food, and kept private
                until someone reserves it.
              </div>
            </div>

            <div className="field">
              <div
                className="row-between"
                style={{ alignItems: "center", gap: "0.5rem", marginBottom: "0.35rem" }}
              >
                <label htmlFor="prof-address" style={{ marginBottom: 0 }}>
                  Pickup Address (kept private until someone reserves)
                </label>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleUseCurrentLocation}
                  disabled={locating}
                >
                  <LocateFixed size={14} />
                  {locating ? "Finding location..." : "Use Current Location"}
                </button>
              </div>
              <input
                id="prof-address"
                className="input"
                maxLength={255}
                placeholder="Street, area, and flat or door number"
                value={form.address_private}
                onChange={(e) => updateField("address_private", e.target.value)}
              />
              {locNote && (
                <div
                  className={`banner ${
                    locNote.type === "success"
                      ? "banner-success"
                      : locNote.type === "warn"
                      ? "banner-warn"
                      : "banner-info"
                  }`}
                  style={{ fontSize: "0.8rem", marginTop: "0.5rem", marginBottom: 0 }}
                >
                  <span>{locNote.text}</span>
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} /> {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
