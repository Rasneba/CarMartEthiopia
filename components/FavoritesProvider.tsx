"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type FavoritesUser = { subject: string; role: string } | null;
type FavoritesContextValue = {
  favorites: string[];
  ready: boolean;
  synced: boolean;
  storageLabel: string;
  toggleFavorite: (id: string) => void;
  clearFavorites: () => void;
  isFavorite: (id: string) => boolean;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);
const STORAGE_KEY = "carmart-public-favorites";
const OWNER_KEY = "carmart-public-favorites-owner";

function storeLocal(ids: string[], owner: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    localStorage.setItem(OWNER_KEY, owner);
  } catch { /* Storage can be unavailable. */ }
}

function readLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    const ids = Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string").slice(0, 100) : [];
    return { ids, owner: localStorage.getItem(OWNER_KEY) };
  } catch {
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(OWNER_KEY); } catch { /* Storage can be unavailable. */ }
    return { ids: [], owner: null };
  }
}

export function FavoritesProvider({ children, initialUser = null }: { children: React.ReactNode; initialUser?: FavoritesUser }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [synced, setSynced] = useState(false);
  const userKey = initialUser?.subject || "";
  const favoritesRef = useRef<string[]>([]);
  const localRef = useRef<string[]>([]);
  favoritesRef.current = favorites;

  useEffect(() => {
    let active = true;
    setReady(false);
    setSynced(false);

    async function initialize() {
      const stored = readLocal();
      // Legacy arrays had no owner and are treated as anonymous favorites. An
      // identified account's local copy must never leak into another identity.
      const belongsToAnotherAccount = Boolean(stored.owner && stored.owner !== "anonymous" && stored.owner !== userKey);
      localRef.current = belongsToAnotherAccount ? [] : stored.ids;
      if (belongsToAnotherAccount || !stored.owner) storeLocal(localRef.current, userKey || "anonymous");
      if (!userKey) {
        if (active) { setFavorites(localRef.current); setReady(true); }
        return;
      }
      try {
        const response = await fetch("/api/favorites", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: localRef.current }) });
        if (!response.ok) throw new Error("Account sync unavailable");
        const data = await response.json() as { favorites: string[] };
        if (!active) return;
        localRef.current = data.favorites;
        setFavorites(data.favorites);
        setSynced(true);
        storeLocal(data.favorites, userKey);
      } catch {
        if (active) setFavorites(localRef.current);
      } finally {
        if (active) setReady(true);
      }
    }
    void initialize();
    return () => { active = false; };
  }, [userKey]);

  function persistLocal(next: string[]) {
    localRef.current = next;
    storeLocal(next, userKey || "anonymous");
  }

  const toggleFavorite = useCallback((id: string) => {
    const previous = favoritesRef.current;
    const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
    favoritesRef.current = next;
    setFavorites(next);
    persistLocal(next);
    if (!userKey) return;
    void fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, favorite: next.includes(id) }) }).then(async (response) => {
      if (!response.ok) throw new Error("Favorite sync failed");
      setSynced(true);
    }).catch(() => {
      favoritesRef.current = previous;
      setFavorites(previous);
      persistLocal(previous);
      setSynced(false);
    });
  }, [userKey]);

  const clearFavorites = useCallback(() => {
    const previous = favoritesRef.current;
    favoritesRef.current = [];
    setFavorites([]);
    persistLocal([]);
    if (!userKey) return;
    void fetch("/api/favorites", { method: "DELETE" }).then((response) => {
      if (!response.ok) throw new Error("Favorite sync failed");
      setSynced(true);
    }).catch(() => {
      favoritesRef.current = previous;
      setFavorites(previous);
      persistLocal(previous);
      setSynced(false);
    });
  }, [userKey]);

  const value = useMemo(() => ({
    favorites, ready, synced,
    storageLabel: synced ? "Synced to your account" : userKey ? "Saved on this device only. Your account could not be reached." : "Saved on this device",
    toggleFavorite, clearFavorites, isFavorite: (id: string) => favorites.includes(id),
  }), [favorites, ready, synced, userKey, toggleFavorite, clearFavorites]);

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error("useFavorites must be used inside FavoritesProvider");
  return context;
}
