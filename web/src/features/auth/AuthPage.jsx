import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { KeyRound, UserPlus } from "lucide-react";
import { ENV } from "../../config/env";
import { clearAuthError, loginUser, registerUser } from "./authSlice";

export default function AuthPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);

  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    username: "",
    password: "",
    email: "",
    role: "consumer",
    organization_name: "",
    neighborhood: "JP Nagar 2nd Phase",
    address_private: "",
    latitude: ENV.DEFAULT_LAT,
    longitude: ENV.DEFAULT_LON,
    service_radius_km: ENV.DEFAULT_RADIUS_KM,
  });

  useEffect(() => {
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
    <div style={{ maxWidth: 480, margin: "1.5rem auto 0" }}>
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

        <p className="muted" style={{ marginTop: 0, marginBottom: "1rem", fontSize: "0.9rem" }}>
          {mode === "login"
            ? "Welcome back! Sign in to reserve nearby food, manage deals, or track your fridge."
            : "Join your neighborhood to save fresh food and reduce waste."}
        </p>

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
    </div>
  );
}
