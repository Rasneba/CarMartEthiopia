"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";

export function SignOutButton() {
  const [loading, setLoading] = useState(false);
  async function signOut() {
    setLoading(true);
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) { setLoading(false); return; }
    window.location.assign("/");
  }
  return <button type="button" className="button button-outline" onClick={signOut} disabled={loading}><LogOut size={17} aria-hidden="true" />{loading ? "Signing out" : "Sign out"}</button>;
}
