"use client";

import { useEffect } from "react";

export function ViewCounter({ id }: { id: string }) {
  useEffect(() => { fetch(`/api/listings/${id}/view`, { method: "POST", keepalive: true }).catch(() => undefined); }, [id]);
  return null;
}
