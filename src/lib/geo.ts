// Browser geolocation helpers — client-only.

export type Coords = { latitude: number; longitude: number; accuracy?: number };

// ── Cached last-known position ──────────────────────────────────────────
// Shared across all callers so that any part of the app can grab the
// latest GPS reading instantly without starting a new geolocation request.
let _lastKnown: Coords | null = null;

export function getLastKnownPosition(): Coords | null {
  return _lastKnown;
}

export function setLastKnownPosition(c: Coords) {
  _lastKnown = c;
}

// ── getCurrentPosition ──────────────────────────────────────────────────
// Single-shot. Uses generous timeout + accepts cached readings to avoid
// blocking on slow GPS chips.  Always updates the shared cache.
export function getCurrentPosition(options?: PositionOptions): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      // If we already have a cached position, return it instead of failing
      if (_lastKnown) return resolve(_lastKnown);
      reject(new Error("Geolocalização não suportada pelo navegador"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c: Coords = {
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy,
        };
        _lastKnown = c;
        resolve(c);
      },
      (err) => {
        // On failure, return cached if available
        if (_lastKnown) {
          console.warn("getCurrentPosition failed, using cache:", err.message);
          resolve(_lastKnown);
        } else {
          reject(new Error(geoErrorMessage(err)));
        }
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000, ...options },
    );
  });
}

// ── getBestPosition ─────────────────────────────────────────────────────
// Watches for up to `timeoutMs` and returns the reading with the best
// accuracy. Always resolves (never rejects) if there is at least one
// reading OR a cached position.
export function getBestPosition(
  timeoutMs = 15000,
  targetAccuracy = 30,
): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      if (_lastKnown) return resolve(_lastKnown);
      reject(new Error("Geolocalização não suportada pelo navegador"));
      return;
    }
    let best: Coords | null = null;
    let resolved = false;

    const finish = (c: Coords) => {
      if (resolved) return;
      resolved = true;
      _lastKnown = c;
      navigator.geolocation.clearWatch(id);
      clearTimeout(timer);
      resolve(c);
    };

    const id = navigator.geolocation.watchPosition(
      (p) => {
        const c: Coords = {
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy,
        };
        _lastKnown = c;
        if (!best || (c.accuracy ?? Infinity) < (best.accuracy ?? Infinity)) {
          best = c;
        }
        if ((c.accuracy ?? Infinity) <= targetAccuracy) {
          finish(best!);
        }
      },
      (err) => {
        console.warn("getBestPosition watch error:", err.message);
        // Don't reject — wait for timer
      },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: timeoutMs },
    );

    const timer = setTimeout(() => {
      if (resolved) return;
      resolved = true;
      navigator.geolocation.clearWatch(id);
      if (best) {
        _lastKnown = best;
        resolve(best);
      } else if (_lastKnown) {
        resolve(_lastKnown);
      } else {
        reject(new Error("Tempo esgotado ao obter localização"));
      }
    }, timeoutMs);
  });
}

// ── watchPosition ───────────────────────────────────────────────────────
// Continuous tracking.  Uses lenient settings so mobile browsers don't
// kill it.  maximumAge allows cached positions so we get an initial
// reading immediately instead of waiting for a fresh fix.
export function watchPosition(
  onUpdate: (c: Coords) => void,
  onError?: (e: Error) => void,
): () => void {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    onError?.(new Error("Geolocalização não suportada"));
    return () => {};
  }

  // Immediately emit cached position if we have one
  if (_lastKnown) {
    try { onUpdate(_lastKnown); } catch {}
  }

  const id = navigator.geolocation.watchPosition(
    (p) => {
      const c: Coords = {
        latitude: p.coords.latitude,
        longitude: p.coords.longitude,
        accuracy: p.coords.accuracy,
      };
      _lastKnown = c;
      onUpdate(c);
    },
    (err) => {
      // Only report non-timeout errors; timeouts are normal on mobile
      if (err.code !== err.TIMEOUT) {
        onError?.(new Error(geoErrorMessage(err)));
      }
    },
    { enableHighAccuracy: true, maximumAge: 30_000, timeout: 30_000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

function geoErrorMessage(err: GeolocationPositionError) {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return "Permissão de localização negada";
    case err.POSITION_UNAVAILABLE:
      return "Localização indisponível";
    case err.TIMEOUT:
      return "Tempo esgotado ao obter localização";
    default:
      return err.message || "Erro de geolocalização";
  }
}

// Haversine — distância em metros entre dois pontos.
export function distanceMeters(a: Coords, b: Coords): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatDistance(m: number): string {
  if (m < 1000) return `a ${Math.round(m)}m`;
  return `a ${(m / 1000).toFixed(1)}km`;
}

// Reverse geocoding via OpenStreetMap Nominatim (gratuito, sem chave).
// Usado apenas opcionalmente ao reportar — não bloqueia o envio.
export async function reverseGeocode(c: Coords): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${c.latitude}&lon=${c.longitude}&zoom=18&addressdetails=1&accept-language=pt-BR`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { display_name?: string; address?: Record<string, string> };
    if (data.address) {
      const a = data.address;
      const road = a.road || a.pedestrian || a.footway || "";
      const num = a.house_number ? `, ${a.house_number}` : "";
      const hood = a.suburb || a.neighbourhood || a.city_district || "";
      const city = a.city || a.town || a.village || "";
      const parts = [road + num, hood, city].filter(Boolean);
      if (parts.length) return parts.join(" - ");
    }
    return data.display_name ?? null;
  } catch {
    return null;
  }
}

// Geocodifica um endereço/local em coordenadas via Nominatim (OSM, gratuito).
export async function geocodeAddress(query: string): Promise<Coords | null> {
  const q = query.trim();
  if (!q) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!data.length) return null;
    return {
      latitude: parseFloat(data[0].lat),
      longitude: parseFloat(data[0].lon),
    };
  } catch {
    return null;
  }
}

// Roteamento gratuito via OSRM público (perfil "foot" — bom para pedestres
// e cadeirantes). Retorna a polyline em [lat, lon], distância (m) e duração (s).
export type RouteResult = {
  coords: [number, number][];
  distance: number;
  duration: number;
};

export async function fetchRoute(
  start: Coords,
  end: Coords,
): Promise<RouteResult> {
  // Apenas servidores com perfil REAL de pedestre. Sem fallback de carro
  // (o demo do project-osrm.org só roteia como veículo e gerava trajetos
  // por avenidas).
  const endpoints = [
    // OSRM público da OpenStreetMap.de — mesmo usado pelo openstreetmap.org
    `https://routing.openstreetmap.de/routed-foot/route/v1/foot/` +
      `${start.longitude},${start.latitude};${end.longitude},${end.latitude}` +
      `?overview=full&geometries=geojson&steps=false`,
    // Fallback: GraphHopper público (perfil foot) via OSRM-compatible
    `https://api.openrouteservice.org/v2/directions/foot-walking?` +
      `start=${start.longitude},${start.latitude}&end=${end.longitude},${end.latitude}`,
  ];

  // Apenas o primeiro endpoint precisa ser tentado normalmente; o segundo
  // exige API key — só ativamos se o primeiro retornar erro de rede real.
  try {
    const res = await fetch(endpoints[0]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }>;
    };
    const r = data.routes?.[0];
    if (!r) throw new Error("Nenhuma rota a pé encontrada entre os pontos");
    return {
      coords: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
      distance: r.distance,
      duration: r.duration,
    };
  } catch (e) {
    throw new Error(
      `Falha ao calcular rota a pé: ${(e as Error).message}. Tente novamente em alguns segundos.`,
    );
  }
}

// Distância mínima (em metros) de um ponto até uma polyline.
export function distanceToPolyline(
  point: Coords,
  polyline: [number, number][],
): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) {
    return distanceMeters(point, {
      latitude: polyline[0][0],
      longitude: polyline[0][1],
    });
  }
  // Projeção local plana em metros — boa o suficiente em escala urbana.
  const cosLat = Math.cos((point.latitude * Math.PI) / 180);
  const toXY = (lat: number, lon: number) => ({
    x: lon * 111000 * cosLat,
    y: lat * 111000,
  });
  const p = toXY(point.latitude, point.longitude);
  let min = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = toXY(polyline[i][0], polyline[i][1]);
    const b = toXY(polyline[i + 1][0], polyline[i + 1][1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + t * dx;
    const cy = a.y + t * dy;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < min) min = d;
  }
  return min;
}

export function formatDuration(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}min`;
}

// Distância restante (m) ao longo da polyline a partir do ponto mais próximo
// do `point` até o último ponto da rota. Atualiza progresso conforme o
// usuário caminha.
export function remainingOnRoute(
  point: Coords,
  polyline: [number, number][],
): number {
  if (polyline.length < 2) return 0;
  const cosLat = Math.cos((point.latitude * Math.PI) / 180);
  const toXY = (lat: number, lon: number) => ({
    x: lon * 111000 * cosLat,
    y: lat * 111000,
  });
  const p = toXY(point.latitude, point.longitude);
  let bestIdx = 0;
  let bestT = 0;
  let bestDist = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = toXY(polyline[i][0], polyline[i][1]);
    const b = toXY(polyline[i + 1][0], polyline[i + 1][1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + t * dx;
    const cy = a.y + t * dy;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
      bestT = t;
    }
  }
  const a = toXY(polyline[bestIdx][0], polyline[bestIdx][1]);
  const b = toXY(polyline[bestIdx + 1][0], polyline[bestIdx + 1][1]);
  const segLen = Math.hypot(b.x - a.x, b.y - a.y);
  let total = segLen * (1 - bestT);
  for (let i = bestIdx + 1; i < polyline.length - 1; i++) {
    const p1 = toXY(polyline[i][0], polyline[i][1]);
    const p2 = toXY(polyline[i + 1][0], polyline[i + 1][1]);
    total += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  return total;
}

// Retorna apenas o trecho restante da rota, começando pelo ponto projetado
// mais próximo da posição atual. Em navegação ativa isso evita mostrar o
// trajeto planejado inteiro e mantém o mapa focado no caminho à frente.
export function routeAheadFromPoint(
  point: Coords,
  polyline: [number, number][],
): [number, number][] {
  if (polyline.length < 2) return polyline;
  const cosLat = Math.cos((point.latitude * Math.PI) / 180);
  const toXY = (lat: number, lon: number) => ({
    x: lon * 111000 * cosLat,
    y: lat * 111000,
  });
  const p = toXY(point.latitude, point.longitude);
  let bestIdx = 0;
  let bestDist = Infinity;
  let projected: [number, number] = polyline[0];
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = toXY(polyline[i][0], polyline[i][1]);
    const b = toXY(polyline[i + 1][0], polyline[i + 1][1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + t * dx;
    const cy = a.y + t * dy;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
      projected = [cy / 111000, cx / (111000 * cosLat)];
    }
  }
  return [projected, ...polyline.slice(bestIdx + 1)];
}

// Snap a GPS coordinate to the nearest road/path using OSRM's /nearest API.
// Perfect for "Waze-like" behavior where points stick to the streets.
// NEVER throws — silently falls back to raw coordinate on any failure.
export async function snapToRoad(c: Coords): Promise<Coords> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const url = `https://routing.openstreetmap.de/nearest/v1/foot/${c.longitude},${c.latitude}?number=1`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return c; // Fallback to raw coordinate if API fails
    
    const data = await res.json() as {
      code: string;
      waypoints?: Array<{ location: [number, number] }>;
    };
    
    if (data.code === 'Ok' && data.waypoints && data.waypoints.length > 0) {
      return {
        latitude: data.waypoints[0].location[1],
        longitude: data.waypoints[0].location[0],
        accuracy: c.accuracy // Preserve original accuracy or set a new one
      };
    }
  } catch (err) {
    // Silently ignore — network errors, timeouts, etc.
    console.warn("Snap to road failed (using raw coords):", (err as Error).message);
  }
  return c; // Fallback to raw coordinate
}
