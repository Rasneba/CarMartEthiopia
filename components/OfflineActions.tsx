"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";

export function OfflineActions() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  return <><p className="offline-status" role="status">{online ? <Wifi size={17} /> : <WifiOff size={17} />}{online ? "You appear to be back online." : "You are currently offline."}</p><button type="button" className="button button-primary" onClick={() => window.location.reload()}><RefreshCw size={18} /> Try again</button></>;
}
