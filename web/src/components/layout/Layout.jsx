import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { fetchCurrentUser, logout, setBanned } from "../../features/auth/authSlice";
import BannedScreen from "../../features/auth/BannedScreen";
import Navbar from "./Navbar";

export default function Layout({ children }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { lowBandwidth, highContrast } = useSelector((state) => state.ui);
  const { user, access, bannedInfo } = useSelector((state) => state.auth);

  useEffect(() => {
    document.body.classList.toggle("low-bandwidth", lowBandwidth);
    document.body.classList.toggle("high-contrast", highContrast);
  }, [lowBandwidth, highContrast]);

  // Listen for mid-session account bans returned by any API call
  useEffect(() => {
    const handleBanned = (event) => {
      dispatch(setBanned(event.detail));
    };
    window.addEventListener("hl:account-banned", handleBanned);
    return () => window.removeEventListener("hl:account-banned", handleBanned);
  }, [dispatch]);

  // Refresh profile once on mount if signed in so bans apply immediately on revisit
  useEffect(() => {
    if (access && !bannedInfo) {
      dispatch(fetchCurrentUser());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, access]);

  // Completely lock out banned users from using any feature on the website
  if (bannedInfo || user?.is_banned) {
    return (
      <BannedScreen
        bannedInfo={
          bannedInfo || {
            detail: user?.ban_reason,
            average_rating: user?.average_rating,
            rating_count: user?.rating_count,
          }
        }
        onSignOut={() => {
          dispatch(logout());
          navigate("/auth");
        }}
      />
    );
  }

  return (
    <div>
      <Navbar />
      <main className="container">{children}</main>
    </div>
  );
}
