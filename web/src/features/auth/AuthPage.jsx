import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import {
  clearAuthError,
  demoLogin,
  fetchDemoAccounts,
  loginUser,
  registerUser,
} from "./authSlice";
import { formatRole } from "../../utils/labels";

export default function AuthPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { demoAccounts, loading, error, user } = useSelector((state) => state.auth);

  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    username: "",
    password: "",
    email: "",
    role: "consumer",
    organization_name: "",
    neighborhood: "JP Nagar 2nd Phase",
    address_private: "",
    latitude: 12.9063,
    longitude: 77.5857,
    service_radius_km: 3.0,
  });

  useEffect(() => {
    dispatch(fetchDemoAccounts());
    return () => {
      dispatch(clearAuthError());
    };
  }, [dispatch]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const action =
      mode === "login"
        ? await dispatch(loginUser({ username: form.username, password: form.password }))
        : await dispatch(registerUser(form));
    if (!action.error) {
      navigate("/");
    }
  };

  return (
    <div className="grid-2">
      <div className="card">
        <div className="row-between" style={{ marginBottom: "1rem" }}>
          <h2>{mode === "login" ? "Sign In" : "Create an Account"}</h2>
          <div className="row-gap">
            <button
              type="button"
              className={`btn btn-sm ${mode === "login" ? "btn-primary" : ""}`}
              onClick={() => setMode("login")}
            >
              <KeyRound size={14} /> Sign In
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === "register" ? "btn-primary" : ""}`}
              onClick={() => setMode("register")}
            >
              <UserPlus size={14} /> Sign Up
            </button>
          </div>
        </div>

        {error && (
          <div className="banner banner-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              className="input"
              required
              placeholder="Enter your username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              required
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          {mode === "register" && (
            <>
              <div className="field">
                <label htmlFor="auth-role">How will you use HarvestLoop?</label>
                <select
                  id="auth-role"
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="consumer">Shopper — Find discounted & free food nearby</option>
                  <option value="retailer">Local Shop / Bakery / Cafe — Post surplus deals</option>
                  <option value="household">Home — Track my fridge & share extras</option>
                  <option value="ngo">Charity / Community Kitchen — Collect donations</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="auth-org">Your Name or Shop Name</label>
                <input
                  id="auth-org"
                  className="input"
                  placeholder="e.g., Green Leaf Bakery or Priya Sharma"
                  value={form.organization_name}
                  onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                />
              </div>
              <div className="grid-2" style={{ gap: "0.75rem" }}>
                <div className="field">
                  <label htmlFor="auth-neighborhood">Area / Neighborhood</label>
                  <input
                    id="auth-neighborhood"
                    className="input"
                    value={form.neighborhood}
                    onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-radius">How far to look (km)</label>
                  <input
                    id="auth-radius"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="5"
                    className="input"
                    value={form.service_radius_km}
                    onChange={(e) =>
                      setForm({ ...form, service_radius_km: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="auth-address">
                  Pickup Address (kept private until someone reserves)
                </label>
                <input
                  id="auth-address"
                  className="input"
                  placeholder="Door/Flat number & street"
                  value={form.address_private}
                  onChange={(e) => setForm({ ...form, address_private: e.target.value })}
                />
              </div>
            </>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Signing in..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Try a Sample Account</h3>
        <p className="muted">
          Want to look around first? Tap any account below to jump straight in — no
          sign-up needed.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
          {demoAccounts.map((acc) => (
            <div
              key={acc.id}
              className="row-between"
              style={{
                padding: "0.85rem",
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: user?.username === acc.username ? "var(--primary-soft)" : "var(--surface-alt)",
              }}
            >
              <div>
                <div className="row-gap">
                  <strong>{acc.display_name}</strong>
                  <span className="badge badge-green">{formatRole(acc.role)}</span>
                  {acc.verified && <ShieldCheck size={14} color="var(--success)" />}
                </div>
                <div className="muted" style={{ fontSize: "0.82rem" }}>
                  {acc.neighborhood} · Within {acc.service_radius_km} km
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  const res = await dispatch(demoLogin(acc.username));
                  if (!res.error) navigate("/");
                }}
              >
                Continue
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
