import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Contrast,
  Leaf,
  LogIn,
  LogOut,
  Refrigerator,
  ShoppingBag,
  Tag,
  WifiOff,
} from "lucide-react";
import { logout } from "../../features/auth/authSlice";
import { toggleHighContrast, toggleLowBandwidth } from "../../app/uiSlice";
import { formatRole } from "../../utils/labels";

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { lowBandwidth, highContrast } = useSelector((state) => state.ui);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Leaf size={18} />
          </span>
          <span>HarvestLoop</span>
        </NavLink>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/marketplace" className="nav-link">
            <ShoppingBag size={16} /> Nearby Food
          </NavLink>
          <NavLink to="/yellow-tag" className="nav-link">
            <Tag size={16} /> Shop Deals
          </NavLink>
          <NavLink to="/smart-fridge" className="nav-link">
            <Refrigerator size={16} /> My Fridge
          </NavLink>
        </nav>

        <div className="nav-controls">
          <button
            type="button"
            className={`btn btn-sm ${lowBandwidth ? "btn-primary" : ""}`}
            onClick={() => dispatch(toggleLowBandwidth())}
            title="Use less mobile data by hiding extra images"
            aria-pressed={lowBandwidth}
          >
            <WifiOff size={14} /> {lowBandwidth ? "Data Saver On" : "Data Saver"}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${highContrast ? "btn-primary" : ""}`}
            onClick={() => dispatch(toggleHighContrast())}
            title="Make text easier to read with stronger contrast"
            aria-pressed={highContrast}
          >
            <Contrast size={14} />
          </button>

          {user ? (
            <div className="row-gap">
              <NavLink
                to="/profile"
                className="badge badge-green"
                title="View your profile and food quality ratings"
                style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
              >
                {user.display_name} · {formatRole(user.role)}
              </NavLink>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  dispatch(logout());
                  navigate("/auth");
                }}
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          ) : (
            <NavLink to="/auth" className="btn btn-primary btn-sm">
              <LogIn size={14} /> Sign in
            </NavLink>
          )}
        </div>
      </div>
    </header>
  );
}
