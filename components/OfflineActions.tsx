"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export function OfflineActions() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  return <><p role="status">{online ? "Your device is connected now." : "Your device has no connection."}</p><div className="button-row"><button type="button" className="button button-primary" onClick={() => window.location.reload()}>Try again</button><Link href="/" className="button button-outline">Go to the homepage</Link></div></>;
}
