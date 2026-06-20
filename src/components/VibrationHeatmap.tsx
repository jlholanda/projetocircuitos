import { useMemo } from "react";
import { CircleMarker, Popup } from "react-leaflet";

export type VibrationPoint = {
  id: string;
  latitude: number;
  longitude: number;
  severity: "moderate" | "high" | "critical";
  jolt_score: number;
  device_id: string;
  created_at: string;
};

type Props = {
  vibrations: VibrationPoint[];
  visible: boolean;
};

const severityOrder: Record<VibrationPoint["severity"], number> = {
  moderate: 0,
  high: 1,
  critical: 2,
};

const severityColor: Record<VibrationPoint["severity"], string> = {
  moderate: "#f59e0b",
  high: "#f97316",
  critical: "#ef4444",
};

const severityOpacity: Record<VibrationPoint["severity"], number> = {
  moderate: 0.4,
  high: 0.55,
  critical: 0.7,
};

type GridCell = {
  key: string;
  lat: number;
  lng: number;
  count: number;
  worstSeverity: VibrationPoint["severity"];
  deviceIds: Set<string>;
  minDate: string;
  maxDate: string;
};

export function VibrationHeatmap({ vibrations, visible }: Props) {
  const cells = useMemo(() => {
    if (!visible || vibrations.length === 0) return [];

    const grid = new Map<string, GridCell>();

    for (const v of vibrations) {
      // Round to 4 decimal places (~11m grid)
      const rlat = Math.round(v.latitude * 10000) / 10000;
      const rlng = Math.round(v.longitude * 10000) / 10000;
      const key = `${rlat},${rlng}`;

      const existing = grid.get(key);
      if (existing) {
        existing.count++;
        if (severityOrder[v.severity] > severityOrder[existing.worstSeverity]) {
          existing.worstSeverity = v.severity;
        }
        existing.deviceIds.add(v.device_id);
        if (v.created_at < existing.minDate) existing.minDate = v.created_at;
        if (v.created_at > existing.maxDate) existing.maxDate = v.created_at;
      } else {
        grid.set(key, {
          key,
          lat: rlat,
          lng: rlng,
          count: 1,
          worstSeverity: v.severity,
          deviceIds: new Set([v.device_id]),
          minDate: v.created_at,
          maxDate: v.created_at,
        });
      }
    }

    return Array.from(grid.values());
  }, [vibrations, visible]);

  if (!visible) return null;

  return (
    <>
      {cells.map((cell) => {
        const color = severityColor[cell.worstSeverity];
        const fillOpacity = severityOpacity[cell.worstSeverity];
        const radius = Math.min(8 + cell.count * 2, 20);

        return (
          <CircleMarker
            key={cell.key}
            center={[cell.lat, cell.lng]}
            radius={radius}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity,
              weight: 0,
            }}
          >
            <Popup>
              <div style={{ minWidth: 180, fontSize: 13 }}>
                <strong style={{ fontSize: 14 }}>
                  🔴 {cell.count} leitura{cell.count > 1 ? "s" : ""}
                </strong>
                <br />
                <span
                  style={{
                    display: "inline-block",
                    marginTop: 4,
                    padding: "2px 8px",
                    borderRadius: 6,
                    background: color,
                    color: "white",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {cell.worstSeverity.toUpperCase()}
                </span>
                <br />
                <span style={{ color: "#64748b", fontSize: 11, marginTop: 4, display: "block" }}>
                  Dispositivos: {Array.from(cell.deviceIds).join(", ")}
                </span>
                <span style={{ color: "#64748b", fontSize: 11 }}>
                  {new Date(cell.minDate).toLocaleDateString("pt-BR")}
                  {cell.minDate !== cell.maxDate &&
                    ` — ${new Date(cell.maxDate).toLocaleDateString("pt-BR")}`}
                </span>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </>
  );
}
