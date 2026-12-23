"use client";

import { Heart } from "lucide-react";
import { useFavorites } from "./FavoritesProvider";
import { cn } from "@/lib/utils";

export function FavoriteButton({ vehicleId, vehicleName, className, showLabel = false }: { vehicleId: string; vehicleName: string; className?: string; showLabel?: boolean }) {
  const { isFavorite, toggleFavorite, ready } = useFavorites();
  const active = ready && isFavorite(vehicleId);
  return (
    <button
      type="button"
      className={cn("favorite-button", active && "is-active", showLabel && "favorite-with-label", className)}
      aria-label={active ? `Remove ${vehicleName} from favorites` : `Save ${vehicleName} to favorites`}
      aria-pressed={active}
      disabled={!ready}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleFavorite(vehicleId);
      }}
    >
      <Heart size={20} strokeWidth={active ? 2.4 : 1.8} fill={active ? "currentColor" : "none"} aria-hidden="true" />
      {showLabel && <span>{active ? "Saved" : "Save"}</span>}
    </button>
  );
}
