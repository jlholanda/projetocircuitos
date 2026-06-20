import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  CircleMarker,
  Circle,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Coords } from "@/lib/geo";
import { VibrationHeatmap, type VibrationPoint } from "./VibrationHeatmap";

type MapObstacle = {
  id: string;
  type: string;
  title: string;
  latitude: number;
  longitude: number;
  onRoute?: boolean;
};

const typeColors: Record<string, [string, string]> = {
  Buraco: ["#f43f5e", "#be123c"],
  Calçada: ["#f59e0b", "#b45309"],
  Rampa: ["#3b82f6", "#1d4ed8"],
  Inclinação: ["#8b5cf6", "#6d28d9"],
  Obstrução: ["#ef4444", "#991b1b"],
  Piso: ["#fb923c", "#c2410c"],
};

const makeIcon = (type: string, highlight = false) => {
  const [c1, c2] = typeColors[type] ?? ["#a855f7", "#7c3aed"];
  const size = highlight ? 36 : 30;
  const ring = highlight ? "box-shadow:0 0 0 4px rgba(168,85,247,.35),0 4px 12px rgba(0,0,0,.35);" : "box-shadow:0 4px 12px rgba(0,0,0,.35);";
  return L.divIcon({
    className: "",
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      background:linear-gradient(135deg,${c1},${c2});
      border:2px solid white;${ring}
      display:flex;align-items:center;justify-content:center;">
      <div style="width:9px;height:9px;background:white;border-radius:50%;transform:rotate(45deg);"></div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 2],
  });
};

const pinIcon = (color: string, label: string) =>
  L.divIcon({
    className: "",
    html: `<div style="
      width:34px;height:34px;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      background:${color};
      border:3px solid white;box-shadow:0 4px 14px rgba(0,0,0,.4);
      display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:13px;">
      <span style="transform:rotate(45deg);">${label}</span>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -32],
  });

const navigationUserIcon = (heading: number) =>
  L.divIcon({
    className: "",
    html: `<div style="position:relative;width:48px;height:48px;display:grid;place-items:center;">
      <div style="position:absolute;width:44px;height:44px;border-radius:50%;background:rgba(14,165,233,.18);box-shadow:0 0 0 10px rgba(14,165,233,.12);"></div>
      <div style="width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-bottom:30px solid #06b6d4;filter:drop-shadow(0 3px 4px rgba(15,23,42,.45));transform:rotate(${heading}deg);transform-origin:50% 62%;"></div>
    </div>`,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  });

const bearingDegrees = (from: Coords, to: [number, number]) => {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to[0]);
  const dLon = toRad(to[1] - from.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};

const pointAhead = (route: [number, number][], meters = 45) => {
  if (route.length < 2) return null;
  let walked = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = L.latLng(route[i][0], route[i][1]);
    const b = L.latLng(route[i + 1][0], route[i + 1][1]);
    const segment = a.distanceTo(b);
    if (walked + segment >= meters) return route[i + 1];
    walked += segment;
  }
  return route[route.length - 1];
};

function Recenter({
  position,
  route,
  navigating,
}: {
  position: Coords | null;
  route?: [number, number][];
  navigating?: boolean;
}) {
  const map = useMap();
  // Quando navegando, segue o usuário em tempo real (zoom próximo).
  useEffect(() => {
    if (navigating && position) {
      const ahead = route ? pointAhead(route) : null;
      const focus: [number, number] = ahead
        ? [
            position.latitude + (ahead[0] - position.latitude) * 0.42,
            position.longitude + (ahead[1] - position.longitude) * 0.42,
          ]
        : [position.latitude, position.longitude];
      map.setView(focus, 18, { animate: true });
      if (typeof window !== "undefined") {
        window.requestAnimationFrame(() => map.invalidateSize());
      }
    }
  }, [navigating, position?.latitude, position?.longitude, route, map]);

  // Quando NÃO navegando, enquadra a rota inteira (uma vez) ou centraliza no usuário.
  useEffect(() => {
    if (navigating) return;
    if (route && route.length > 1) {
      map.fitBounds(L.latLngBounds(route), { padding: [30, 30], animate: true });
      return;
    }
    if (position) {
      map.setView([position.latitude, position.longitude], map.getZoom() || 16, {
        animate: true,
      });
    }
  }, [navigating, route, map, position?.latitude, position?.longitude]);
  return null;
}

export function RealMap({
  position,
  obstacles,
  routeCoords,
  origin,
  destination,
  onVote,
  navigating,
  vibrations,
  showHeatmap,
  onToggleHeatmap,
}: {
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
}) {
  const center: [number, number] = useMemo(() => {
    if (position) return [position.latitude, position.longitude];
    if (origin) return [origin.latitude, origin.longitude];
    if (obstacles.length > 0) return [obstacles[0].latitude, obstacles[0].longitude];
    return [-23.55052, -46.633308];
  }, [position, origin, obstacles]);

  const heading = useMemo(() => {
    if (!position || !routeCoords || routeCoords.length < 2) return 0;
    return bearingDegrees(position, routeCoords[Math.min(1, routeCoords.length - 1)]);
  }, [position, routeCoords]);

  return (
    <div
      className={
        navigating
          ? "relative h-[calc(100dvh-8.5rem)] min-h-[540px] overflow-hidden rounded-2xl border border-border/60 shadow-soft"
          : "relative aspect-[16/9] rounded-xl overflow-hidden border border-border/60 shadow-soft"
      }
    >
      <MapContainer
        center={center}
        zoom={navigating && position ? 18 : position ? 16 : 13}
        scrollWheelZoom
        className="absolute inset-0 h-full w-full"
        style={{ background: "#eef2ff" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter position={position} route={routeCoords} navigating={navigating} />

        {routeCoords && routeCoords.length > 1 && (
          <>
            <Polyline
              positions={routeCoords}
              pathOptions={{ color: navigating ? "#1f1235" : "#ffffff", weight: navigating ? 12 : 8, opacity: 0.9 }}
            />
            <Polyline
              positions={routeCoords}
              pathOptions={{ color: "#7c3aed", weight: navigating ? 8 : 5, opacity: 0.95 }}
            />
          </>
        )}

        {origin && !navigating && (
          <Marker position={[origin.latitude, origin.longitude]} icon={pinIcon("#10b981", "A")}>
            <Popup>Origem</Popup>
          </Marker>
        )}
        {destination && (
          <Marker position={[destination.latitude, destination.longitude]} icon={pinIcon("#ef4444", "B")}>
            <Popup>Destino</Popup>
          </Marker>
        )}

        {position && (
          <>
            {navigating ? (
              <Marker
                position={[position.latitude, position.longitude]}
                icon={navigationUserIcon(heading)}
                zIndexOffset={1000}
              />
            ) : (
              <CircleMarker
                center={[position.latitude, position.longitude]}
                radius={9}
                pathOptions={{
                  color: "#1e40af",
                  fillColor: "#3b82f6",
                  fillOpacity: 1,
                  weight: 3,
                }}
              >
                <Popup>
                  Você está aqui
                  {position.accuracy != null && (
                    <>
                      <br />
                      <span style={{ fontSize: 12, color: "#475569" }}>
                        Precisão: ±{Math.round(position.accuracy)}m
                      </span>
                    </>
                  )}
                </Popup>
              </CircleMarker>
            )}
            {position.accuracy != null && (
              <Circle
                center={[position.latitude, position.longitude]}
                radius={position.accuracy}
                pathOptions={{
                  color: "#3b82f6",
                  fillColor: "#3b82f6",
                  fillOpacity: 0.12,
                  weight: 1,
                }}
              />
            )}
          </>
        )}

        {obstacles.map((o) => (
          <Marker
            key={o.id}
            position={[o.latitude, o.longitude]}
            icon={makeIcon(o.type, o.onRoute)}
          >
            <Popup>
              <div style={{ minWidth: 200 }}>
                <strong>{o.title}</strong>
                <br />
                <span style={{ color: "#7c3aed", fontSize: 12 }}>{o.type}</span>
                {o.onRoute && (
                  <>
                    <br />
                    <span style={{ color: "#a16207", fontSize: 11, fontWeight: 600 }}>
                      ⚠️ No seu trajeto
                    </span>
                  </>
                )}
                <br />
                <span style={{ fontSize: 11, color: "#64748b" }}>
                  {o.latitude.toFixed(6)}, {o.longitude.toFixed(6)}
                </span>
                {onVote && (
                  <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                    <button
                      onClick={() => onVote(o.id, true)}
                      style={{
                        flex: 1, padding: "6px 8px", borderRadius: 6,
                        background: "#10b981", color: "white", border: "none",
                        fontSize: 12, fontWeight: 600, cursor: "pointer",
                      }}
                    >
                      Ainda tem
                    </button>
                    <button
                      onClick={() => onVote(o.id, false)}
                      style={{
                        flex: 1, padding: "6px 8px", borderRadius: 6,
                        background: "#ef4444", color: "white", border: "none",
                        fontSize: 12, fontWeight: 600, cursor: "pointer",
                      }}
                    >
                      Foi removido
                    </button>
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        <VibrationHeatmap vibrations={vibrations ?? []} visible={showHeatmap ?? false} />
      </MapContainer>

      {onToggleHeatmap && (
        <button
          onClick={onToggleHeatmap}
          title={showHeatmap ? "Ocultar mapa de vibração" : "Mostrar mapa de vibração"}
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            zIndex: 500,
            width: 38,
            height: 38,
            borderRadius: "50%",
            border: "2px solid white",
            background: showHeatmap
              ? "linear-gradient(135deg, #ef4444, #f97316)"
              : "rgba(255,255,255,0.92)",
            color: showHeatmap ? "white" : "#64748b",
            boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
            cursor: "pointer",
            display: "grid",
            placeItems: "center",
            fontSize: 18,
            lineHeight: 1,
            transition: "all 0.2s ease",
          }}
        >
          🌡️
        </button>
      )}

      {!position && !routeCoords && (
        <div className="absolute bottom-3 left-3 right-3 z-[400] text-center text-xs font-medium text-primary bg-card/90 backdrop-blur-sm rounded-lg py-2 border border-border/60 pointer-events-none">
          Ative o GPS ou trace um trajeto para começar
        </div>
      )}
    </div>
  );
}
