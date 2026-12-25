import { VehicleCardSkeleton } from "./VehicleCard";

export function LoadingState({ count = 6, label = "Loading cars" }: { count?: number; label?: string }) {
  return <div className="vehicle-grid" role="status" aria-label={label}>{Array.from({ length: count }, (_, index) => <VehicleCardSkeleton key={index} />)}</div>;
}
