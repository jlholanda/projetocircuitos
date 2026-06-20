import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import type { Coords } from "@/lib/geo";
import type { VibrationPoint } from "./VibrationHeatmap";

type MapObstacle = {
  id: string;
  type: string;
  title: string;
  latitude: number;
  longitude: number;
  onRoute?: boolean;
};
type RealMapProps = {
  position: Coords | null;
  obstacles: MapObstacle[];
  routeCoords?: [number, number][];
  origin?: Coords | null;
  destination?: Coords | null;
  onVote?: (id: string, stillThere: boolean) => void;
  navigating?: boolean;
  vibrations?: VibrationPoint[];
  showHeatmap?: boolean;
  onToggleHeatmap?: () => void;
};

const LeafletRealMap = lazy(() =>
  import("./LeafletRealMap").then((m) => ({ default: m.RealMap })),
);

function Fallback({ navigating }: { navigating?: boolean }) {
  return (
    <div
      className={
        navigating
          ? "relative h-[calc(100dvh-8.5rem)] min-h-[540px] overflow-hidden rounded-2xl border border-border/60 shadow-soft"
          : "relative aspect-[16/9] rounded-xl overflow-hidden border border-border/60 shadow-soft"
      }
    >
      <div className="absolute inset-0 grid place-items-center bg-secondary/60 text-sm font-semibold text-muted-foreground">
        Carregando mapa...
      </div>
    </div>
  );
}

export function RealMap(props: RealMapProps) {
  return (
    <ClientOnly fallback={<Fallback navigating={props.navigating} />}>
      <Suspense fallback={<Fallback navigating={props.navigating} />}>
        <LeafletRealMap {...props} />
      </Suspense>
    </ClientOnly>
  );
}
