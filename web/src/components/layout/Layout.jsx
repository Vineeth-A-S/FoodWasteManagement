import React, { useEffect } from "react";
import { useSelector } from "react-redux";
import Navbar from "./Navbar";

export default function Layout({ children }) {
  const { lowBandwidth, highContrast } = useSelector((state) => state.ui);

  useEffect(() => {
    document.body.classList.toggle("low-bandwidth", lowBandwidth);
    document.body.classList.toggle("high-contrast", highContrast);
  }, [lowBandwidth, highContrast]);

  return (
    <div>
      <Navbar />
      <main className="container">{children}</main>
    </div>
  );
}
