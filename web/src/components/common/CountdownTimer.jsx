import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export default function CountdownTimer({ deadline }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const target = new Date(deadline).getTime();
  const diffMs = target - now;

  if (Number.isNaN(target)) return null;
  if (diffMs <= 0) {
    return (
      <span className="badge badge-urgent mono">
        <Clock size={12} /> Deadline passed
      </span>
    );
  }

  const totalMin = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  const urgent = totalMin <= 120;

  return (
    <span className={`badge mono ${urgent ? "badge-urgent" : "badge-info"}`}>
      <Clock size={12} /> {hours}h {mins}m left
    </span>
  );
}
