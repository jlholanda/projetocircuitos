import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  MapPin,
  Plus,
  Route as RouteIcon,
  User,
  Navigation,
  AlertTriangle,
  Construction,
  Footprints,
  TrendingUp,
  Ban,
  Mountain,
  Camera,
  CheckCircle2,
  Award,
  Users,
  Activity,
  Bell,
  Clock,
  Loader2,
  Crosshair,
  RefreshCw,
  X,
  ArrowRight,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  getCurrentPosition,
  getBestPosition,
  reverseGeocode,
  geocodeAddress,
  fetchRoute,
  distanceToPolyline,
  formatDuration,
  distanceMeters,
  formatDistance,
  watchPosition,
  remainingOnRoute,
  routeAheadFromPoint,
  type Coords,
  type RouteResult,
} from "@/lib/geo";
import { RealMap } from "@/components/RealMap";
import { InstallButton } from "@/components/InstallPWA";
import { Link } from "@tanstack/react-router";
import type { VibrationPoint } from "@/components/VibrationHeatmap";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Acessibilidade Urbana — Mapeie e melhore sua cidade" },
      {
        name: "description",
        content:
          "Plataforma colaborativa de análise de acessibilidade urbana com GPS real, rotas e mapeamento de obstáculos.",
      },
      { property: "og:title", content: "Acessibilidade Urbana" },
      {
        property: "og:description",
        content:
          "Plataforma colaborativa de análise de acessibilidade urbana.",
      },
    ],
  }),
  component: App,
});

type View = "rota" | "perfil";
type ObstacleType =
  | "buraco"
  | "calcada"
  | "rampa"
  | "inclinacao"
  | "obstrucao"
  | "piso";

type Obstacle = {
  id: string;
  type: ObstacleType;
  title: string;
  description: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  reporter_name: string | null;
  status: "em_analise" | "verificado";
  created_at: string;
  confirmations_yes: number;
  confirmations_no: number;
};

const obstacleTypes: {
  id: ObstacleType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bg: string;
}[] = [
  { id: "buraco", label: "Buraco", icon: Ban, color: "text-rose-500", bg: "bg-rose-50" },
  { id: "calcada", label: "Calçada", icon: Footprints, color: "text-amber-500", bg: "bg-amber-50" },
  { id: "rampa", label: "Rampa", icon: TrendingUp, color: "text-blue-500", bg: "bg-blue-50" },
  { id: "inclinacao", label: "Inclinação", icon: Mountain, color: "text-violet-500", bg: "bg-violet-50" },
  { id: "obstrucao", label: "Obstrução", icon: AlertTriangle, color: "text-red-500", bg: "bg-red-50" },
  { id: "piso", label: "Piso", icon: Construction, color: "text-orange-500", bg: "bg-orange-50" },
];

const typeLabel = (t: ObstacleType) =>
  obstacleTypes.find((o) => o.id === t)?.label ?? t;
const typeMeta = (t: ObstacleType) =>
  obstacleTypes.find((o) => o.id === t) ?? obstacleTypes[0];

function App() {
  const [view, setView] = useState<View>("rota");
  const [reportOpen, setReportOpen] = useState(false);
  const [position, setPosition] = useState<Coords | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [liveNavigating, setLiveNavigating] = useState(false);

  const requestLocation = async () => {
    setGeoLoading(true);
    setGeoError(null);
    try {
      const c = await getBestPosition(15000, 25);
      setPosition(c);
      toast.success(
        `Localização obtida (precisão ±${Math.round(c.accuracy ?? 0)}m)`,
      );
    } catch (e) {
      setGeoError((e as Error).message);
      toast.error((e as Error).message);
    } finally {
      setGeoLoading(false);
    }
  };

  useEffect(() => {
    // tenta uma vez no primeiro carregamento, silenciosamente
    getCurrentPosition({ timeout: 20000, maximumAge: 60_000 })
      .then((c) => setPosition(c))
      .catch((err) => setGeoError(err.message));
  }, []);

  return (
    <div className="min-h-dvh">
      <Toaster position="top-center" />
      {!liveNavigating && (
        <Header
          view={view}
          setView={setView}
          onReport={() => setReportOpen(true)}
        />
      )}
      <main className={liveNavigating ? "mx-auto max-w-6xl px-0 pb-0 pt-0 sm:px-4 sm:pt-4" : "mx-auto max-w-6xl px-4 pb-16 pt-6"}>
        {view === "rota" ? (
          <RouteView
            position={position}
            geoError={geoError}
            geoLoading={geoLoading}
            onRequestLocation={requestLocation}
            onPositionUpdate={setPosition}
            onNavigationChange={setLiveNavigating}
          />
        ) : (
          <ProfileView onSwitch={() => setView("rota")} />
        )}
      </main>
      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        position={position}
      />
    </div>
  );
}

function Header({
  view,
  setView,
  onReport,
}: {
  view: View;
  setView: (v: View) => void;
  onReport: () => void;
}) {
  return (
    <header className="bg-card/80 backdrop-blur-md border-b border-border/60 sticky top-0 z-30">
      <div className="mx-auto max-w-6xl px-4 py-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
          <h1 className="truncate text-2xl sm:text-3xl font-black text-gradient-primary">
            Acessibilidade Urbana
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            <InstallButton className="hidden md:inline-flex" />
            <Button variant="outline" onClick={onReport} className="gap-2">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Reportar Problema</span>
              <span className="sm:hidden">Reportar</span>
            </Button>
            <Button
              onClick={() => setView("rota")}
              className={
                view === "rota"
                  ? "bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-soft"
                  : ""
              }
              variant={view === "rota" ? "default" : "outline"}
            >
              <RouteIcon className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Minha Rota</span>
            </Button>
            <Button
              onClick={() => setView("perfil")}
              className={
                view === "perfil"
                  ? "bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-soft"
                  : ""
              }
              variant={view === "perfil" ? "default" : "outline"}
            >
              <User className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Perfil</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}

function useObstacles() {
  const queryClient = useQueryClient();
  // Realtime: sincroniza reports entre dispositivos automaticamente.
  useEffect(() => {
    const channel = supabase
      .channel("obstacles-stream")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "obstacles" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["obstacles"] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ["obstacles"],
    queryFn: async (): Promise<Obstacle[]> => {
      const { data, error } = await supabase
        .from("obstacles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      // remove obstáculos com 2+ confirmações de "removido"
      return ((data ?? []) as Obstacle[]).filter(
        (o) => (o.confirmations_no ?? 0) < 2,
      );
    },
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    refetchInterval: 45_000,
  });
}

function useVibrations() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel("vibrations-stream")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vibration_readings" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["vibrations"] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ["vibrations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vibration_readings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    refetchInterval: 45_000,
  });
}

function RouteView({
  position,
  geoError,
  geoLoading,
  onRequestLocation,
  onPositionUpdate,
  onNavigationChange,
}: {
  position: Coords | null;
  geoError: string | null;
  geoLoading: boolean;
  onRequestLocation: () => void;
  onPositionUpdate: (c: Coords) => void;
  onNavigationChange: (active: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { data: obstacles = [], isLoading } = useObstacles();
  const { data: vibrationData = [] } = useVibrations();
  const [showHeatmap, setShowHeatmap] = useState(true);

  const vibrations: VibrationPoint[] = useMemo(
    () =>
      vibrationData
        .filter((v: any) => v.latitude != null && v.longitude != null)
        .map((v: any) => ({
          id: v.id,
          latitude: v.latitude,
          longitude: v.longitude,
          severity: v.severity ?? "moderate",
          jolt_score: v.jolt_score ?? 0,
          device_id: v.device_id ?? "unknown",
          created_at: v.created_at,
        })),
    [vibrationData],
  );

  const [originText, setOriginText] = useState("");
  const [destText, setDestText] = useState("");
  const [originCoords, setOriginCoords] = useState<Coords | null>(null);
  const [destCoords, setDestCoords] = useState<Coords | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [planning, setPlanning] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [departOpen, setDepartOpen] = useState(false);
  const [liveProgress, setLiveProgress] = useState<{
    remaining: number;
    eta: number;
    offRoute: boolean;
  } | null>(null);

  useEffect(() => {
    onNavigationChange(navigating);
    return () => onNavigationChange(false);
  }, [navigating, onNavigationChange]);

  const activeRouteCoords = useMemo(() => {
    if (!route) return undefined;
    if (navigating && position) return routeAheadFromPoint(position, route.coords);
    return route.coords;
  }, [navigating, position, route]);

  // Obstáculos sobre a calçada do trajeto a pé (< 8m da polyline).
  // Raio estreito: pedestres seguem a calçada; raios largos geram
  // alertas falsos de obstáculos em vias paralelas pelas quais não passam.
  const routeObstacles = useMemo(() => {
    if (!route) return [];
    return obstacles
      .filter((o) => o.latitude != null && o.longitude != null)
      .map((o) => ({
        obstacle: o,
        distance: distanceToPolyline(
          { latitude: o.latitude!, longitude: o.longitude! },
          route.coords,
        ),
      }))
      .filter(({ distance }) => distance < 8)
      .sort((a, b) => a.distance - b.distance);
  }, [route, obstacles]);

  const routeObstacleIds = useMemo(
    () => new Set(routeObstacles.map((r) => r.obstacle.id)),
    [routeObstacles],
  );

  // Lista para o painel "Obstáculos Próximos": prioriza os do trajeto;
  // se não houver rota, mostra os mais próximos do usuário.
  const nearby = useMemo(() => {
    if (route) return routeObstacles.slice(0, 8);
    if (!position)
      return obstacles
        .filter((o) => o.latitude != null && o.longitude != null)
        .slice(0, 5)
        .map((o) => ({ obstacle: o, distance: 0 }));
    return obstacles
      .filter((o) => o.latitude != null && o.longitude != null)
      .map((o) => ({
        obstacle: o,
        distance: distanceMeters(position, {
          latitude: o.latitude!,
          longitude: o.longitude!,
        }),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 6);
  }, [route, routeObstacles, obstacles, position]);

  // ===== Plano de trajeto =====
  const planRoute = async () => {
    setPlanning(true);
    try {
      let oC: Coords | null = originCoords;
      let dC: Coords | null = destCoords;

      if (originText.trim().toLowerCase() === "minha localização" || (!originText.trim() && position)) {
        oC = position;
        if (!oC) throw new Error("Ative o GPS para usar sua localização");
      } else if (originText.trim()) {
        oC = await geocodeAddress(originText);
        if (!oC) throw new Error(`Não encontrei o endereço de origem: "${originText}"`);
      }
      if (!oC) throw new Error("Informe um endereço de origem");

      if (destText.trim()) {
        dC = await geocodeAddress(destText);
        if (!dC) throw new Error(`Não encontrei o endereço de destino: "${destText}"`);
      }
      if (!dC) throw new Error("Informe um endereço de destino");

      const r = await fetchRoute(oC, dC);
      setOriginCoords(oC);
      setDestCoords(dC);
      setRoute(r);
      toast.success(
        `Rota traçada: ${(r.distance / 1000).toFixed(2)}km · ${formatDuration(r.duration)}`,
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPlanning(false);
    }
  };

  const clearRoute = () => {
    setRoute(null);
    setOriginCoords(null);
    setDestCoords(null);
    setNavigating(false);
    setLiveProgress(null);
  };

  const useMyLocationAsOrigin = () => {
    if (!position) {
      onRequestLocation();
      return;
    }
    setOriginText("Minha localização");
    setOriginCoords(position);
  };

  // ===== Votação (ainda existe?) =====
  const voteMutation = useMutation({
    mutationFn: async ({ id, still }: { id: string; still: boolean }) => {
      const { error } = await supabase.rpc("vote_obstacle", {
        _obstacle_id: id,
        _still_there: still,
      });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["obstacles"] });
      toast.success(
        vars.still
          ? "Obrigado! Obstáculo confirmado no mapa."
          : "Obrigado! Obstáculo será removido após mais confirmações.",
      );
    },
    onError: (e) => toast.error((e as Error).message),
  });

  // ===== Alerta de proximidade durante navegação =====
  const [proximityAlert, setProximityAlert] = useState<Obstacle | null>(null);
  const promptedRef = useRef<Set<string>>(new Set());

  // Sempre que mudar a rota, reseta histórico de prompts.
  useEffect(() => {
    promptedRef.current = new Set();
  }, [route?.coords]);

  useEffect(() => {
    // Verificação de proximidade SEMPRE ativa (com ou sem navegação).
    // Quando navegando, também atualiza progresso em tempo real (distância
    // restante e ETA recalculadas a partir da posição atual).
    const stop = watchPosition(
      (c) => {
        // Atualiza posição global -> mapa segue em tempo real.
        onPositionUpdate(c);
        if (navigating && route) {
          const remaining = remainingOnRoute(c, route.coords);
          const speed = route.duration > 0 ? route.distance / route.duration : 1.3;
          const eta = remaining / Math.max(0.5, speed);
          const offRoute = distanceToPolyline(c, route.coords) > 30;
          setLiveProgress({ remaining, eta, offRoute });
          if (remaining < 20) {
            toast.success("Você chegou ao destino!");
            setNavigating(false);
          }
        }
        const candidates = navigating && route ? routeObstacles.map((r) => r.obstacle) : obstacles;
        for (const obstacle of candidates) {
          if (obstacle.latitude == null || obstacle.longitude == null) continue;
          if (promptedRef.current.has(obstacle.id)) continue;
          const d = distanceMeters(c, {
            latitude: obstacle.latitude,
            longitude: obstacle.longitude,
          });
          if (d < 12) {
            promptedRef.current.add(obstacle.id);
            setProximityAlert(obstacle);
            break;
          }
        }
      },
      (err) => toast.error(err.message),
    );
    return stop;
  }, [navigating, route, routeObstacles, obstacles]);

  const handleProximityVote = (still: boolean) => {
    if (!proximityAlert) return;
    voteMutation.mutate({ id: proximityAlert.id, still });
    setProximityAlert(null);
  };

  const handleMapVote = useCallback(
    (id: string, still: boolean) => {
      voteMutation.mutate({ id, still });
    },
    [voteMutation],
  );

  // ===== UI =====
  const distanceLabel = route
    ? `${(route.distance / 1000).toFixed(2)} km`
    : "—";
  const durationLabel = route ? formatDuration(route.duration) : null;

  return (
    <div className={navigating ? "grid gap-4 animate-in fade-in duration-500" : "grid gap-6 lg:grid-cols-2 animate-in fade-in duration-500"}>
      <section className={navigating ? "hidden" : "rounded-2xl bg-card shadow-soft border border-border/60 p-6"}>
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-xl font-bold">Planeje seu trajeto</h2>
          <Button
            size="sm"
            variant="ghost"
            onClick={onRequestLocation}
            disabled={geoLoading}
            className="gap-1 text-primary"
          >
            {geoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Crosshair className="h-4 w-4" />
            )}
            {position ? "Atualizar GPS" : "Ativar GPS"}
          </Button>
        </div>

        {/* Formulário de trajeto */}
        <div className="space-y-3 mb-5">
          <div>
            <Label htmlFor="origin" className="text-xs font-bold tracking-wider text-primary mb-1 block">
              ORIGEM
            </Label>
            <div className="flex gap-2">
              <Input
                id="origin"
                placeholder="Rua, número, bairro..."
                value={originText}
                onChange={(e) => setOriginText(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                title="Usar minha localização"
                onClick={useMyLocationAsOrigin}
              >
                <Crosshair className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div>
            <Label htmlFor="dest" className="text-xs font-bold tracking-wider text-primary mb-1 block">
              DESTINO
            </Label>
            <Input
              id="dest"
              placeholder="Para onde você quer ir?"
              value={destText}
              onChange={(e) => setDestText(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              onClick={planRoute}
              disabled={planning}
              className="flex-1 bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-soft font-semibold"
            >
              {planning ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Traçando...
                </>
              ) : (
                <>
                  <RouteIcon className="h-4 w-4 mr-2" /> Traçar trajeto
                </>
              )}
            </Button>
            {route && (
              <Button variant="outline" onClick={clearRoute} title="Limpar trajeto">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Resumo da rota */}
        <div className="rounded-xl bg-gradient-soft border border-border/60 p-5 mb-5">
          {route ? (
            <>
              <p className="text-sm font-medium text-primary mb-1 flex items-center gap-1">
                <ArrowRight className="h-4 w-4" /> {durationLabel} a pé · {routeObstacles.length} obstáculo(s) no caminho
              </p>
              <p className="text-4xl font-black tracking-tight">{distanceLabel}</p>
              <p className="text-sm text-muted-foreground mt-1">
                Rota a pé otimizada via OpenStreetMap
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-primary mb-1">
                {position ? "Pronto para traçar um trajeto" : "Ative o GPS para usar sua localização"}
              </p>
              <p className="text-4xl font-black tracking-tight">
                {position
                  ? `±${Math.round(position.accuracy ?? 0)}m`
                  : "—"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {position
                  ? `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`
                  : geoError || "Sua posição aparecerá aqui"}
              </p>
              {position && (position.accuracy ?? 0) > 30 && (
                <p className="text-xs text-amber-600 mt-1">
                  ⚠️ Precisão baixa — saia para área aberta e atualize o GPS.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold">
            {route ? "Obstáculos no Trajeto" : "Obstáculos Próximos"}
          </h3>
          <span className="text-xs text-muted-foreground">
            {obstacles.length} no total
          </span>
        </div>

        {isLoading ? (
          <ListSkeleton />
        ) : nearby.length === 0 ? (
          <EmptyState
            message={
              route
                ? "Nenhum obstáculo reportado nesse trajeto. Boa viagem!"
                : "Nenhum obstáculo reportado ainda. Seja o primeiro!"
            }
          />
        ) : (
          <ul className="space-y-2 mb-5">
            {nearby.map(({ obstacle, distance }) => {
              const meta = typeMeta(obstacle.type);
              const onRoute = routeObstacleIds.has(obstacle.id);
              return (
                <li
                  key={obstacle.id}
                  className={`flex items-center gap-3 rounded-xl border-l-4 ${
                    onRoute ? "border-amber-500 bg-amber-50/60" : "border-primary/70 bg-secondary/60"
                  } p-3 transition hover:translate-x-1 hover:shadow-soft`}
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-card">
                    <meta.icon className={`h-5 w-5 ${meta.color}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{obstacle.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {route
                        ? `${formatDistance(distance)} da rota`
                        : position
                          ? formatDistance(distance)
                          : obstacle.address || "Localização registrada"}
                    </p>
                  </div>
                  {onRoute && (
                    <Badge className="bg-amber-500 hover:bg-amber-500 text-white text-[10px] shrink-0">
                      no caminho
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {navigating && liveProgress && (
          <div className="mb-3 rounded-xl border-2 border-primary/30 bg-gradient-soft p-4 animate-in fade-in slide-in-from-top duration-300">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  Navegando · ao vivo
                </p>
                <p className="text-2xl font-black tabular-nums">
                  {formatDistance(liveProgress.remaining)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Chega em {formatDuration(liveProgress.eta)}
                  {liveProgress.offRoute && " · fora da rota"}
                </p>
              </div>
              <div className="relative">
                <span className="absolute inset-0 -m-2 rounded-full bg-primary/20 animate-ping" />
                <div className="relative grid h-12 w-12 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow">
                  <Navigation className="h-5 w-5" />
                </div>
              </div>
            </div>
          </div>
        )}

        <Button
          className="w-full h-12 bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow text-base font-semibold mt-3"
          onClick={() => {
            if (!route) {
              toast.error("Trace um trajeto primeiro");
              return;
            }
            if (navigating) {
              setNavigating(false);
              setLiveProgress(null);
              toast.success("Navegação encerrada");
              return;
            }
            if (!position) {
              toast.error("Ative o GPS para iniciar a navegação");
              onRequestLocation();
              return;
            }
            setDepartOpen(true);
          }}
        >
          <Navigation className="h-5 w-5 mr-2" />
          {navigating ? "Encerrar navegação" : "Iniciar Navegação"}
        </Button>
      </section>

      <section className={navigating ? "relative lg:col-span-2 rounded-2xl bg-card shadow-soft border border-border/60 overflow-hidden" : "relative rounded-2xl bg-card shadow-soft border border-border/60 p-6 overflow-hidden"}>
        {!navigating && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
            <h2 className="text-xl font-bold">Mapa da Rota</h2>
            <Link to="/sensor">
              <Button variant="outline" className="gap-2 bg-slate-950 text-white border-slate-800 hover:bg-slate-900 shadow-md">
                <Activity className="w-4 h-4 text-emerald-400" /> Ir para o Painel do Sensor
              </Button>
            </Link>
          </div>
        )}
        
        <RealMap
          position={position}
          origin={originCoords}
          destination={destCoords}
          routeCoords={activeRouteCoords}
          onVote={handleMapVote}
          navigating={navigating}
          vibrations={vibrations}
          showHeatmap={showHeatmap}
          onToggleHeatmap={() => setShowHeatmap((prev) => !prev)}
          obstacles={obstacles
            .filter((o) => o.latitude != null && o.longitude != null)
            .map((o) => ({
              id: o.id,
              type: typeLabel(o.type),
              title: o.title,
              latitude: o.latitude!,
              longitude: o.longitude!,
              onRoute: routeObstacleIds.has(o.id),
            }))}
        />
        {navigating && route && (
          <>
            <div className="pointer-events-none absolute left-0 right-0 top-0 z-[450] bg-foreground/95 text-background shadow-soft">
              <div className="px-4 py-4 sm:px-6">
                <p className="text-sm font-bold text-primary">em seguida</p>
                <div className="mt-1 flex items-center gap-3">
                  <ArrowRight className="h-10 w-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-2xl font-black leading-tight sm:text-3xl">
                      Siga pelo trajeto
                    </p>
                    <p className="truncate text-lg font-black text-primary sm:text-xl">
                      {destText || "Destino"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute bottom-0 left-0 right-0 z-[450] border-t border-border/70 bg-card/95 px-4 py-4 shadow-soft backdrop-blur-md sm:px-6">
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={onRequestLocation}
                  title="Recentralizar"
                  className="h-12 w-12 shrink-0 rounded-full"
                >
                  <Crosshair className="h-5 w-5" />
                </Button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-black">Navegando</p>
                  <p className="text-sm font-medium text-muted-foreground">
                    {formatDuration(liveProgress?.eta ?? route.duration)} • {formatDistance(liveProgress?.remaining ?? route.distance).replace(/^a\s/, "")}
                    {liveProgress?.offRoute ? " • fora da rota" : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setNavigating(false);
                    setLiveProgress(null);
                    toast.success("Navegação encerrada");
                  }}
                  className="shrink-0 rounded-full px-5 font-bold"
                >
                  Encerrar
                </Button>
              </div>
            </div>
          </>
        )}
        {!navigating && (
        <Tabs defaultValue="avisos" className="mt-5">
          <TabsList className="bg-transparent border-b border-border w-full justify-start rounded-none h-auto p-0 gap-6">
            <TabsTrigger
              value="avisos"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-1 pb-3 font-semibold"
            >
              Avisos ({nearby.length})
            </TabsTrigger>
            <TabsTrigger
              value="elevacao"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-1 pb-3 font-semibold"
            >
              Elevação
            </TabsTrigger>
          </TabsList>
          <TabsContent value="avisos" className="mt-5">
            {nearby.length === 0 ? (
              <EmptyState message="Sem avisos por enquanto." />
            ) : (
              <div className="space-y-2">
                {nearby.slice(0, 4).map(({ obstacle, distance }) => (
                  <div
                    key={obstacle.id}
                    className="flex gap-3 rounded-xl bg-amber-50 border border-amber-200 p-3"
                  >
                    <Bell className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-amber-900 truncate">
                        {typeLabel(obstacle.type)} · {formatDistance(distance)}{route ? " da rota" : ""}
                      </p>
                      <p className="text-sm text-amber-700 truncate">
                        {obstacle.title}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-amber-900 hover:bg-amber-100 shrink-0"
                      onClick={() => handleMapVote(obstacle.id, false)}
                      title="Marcar como removido"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="elevacao" className="mt-5">
            <ElevationChart />
          </TabsContent>
        </Tabs>
        )}
      </section>

      {/* Confirmação de partida — estilo Waze */}
      <AlertDialog open={departOpen} onOpenChange={setDepartOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Navigation className="h-5 w-5 text-primary" />
              Pronto para começar?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-1">
                <p>
                  Trajeto de <strong>{distanceLabel}</strong>
                  {durationLabel ? ` · ${durationLabel} a pé` : ""}.
                </p>
                <p className="text-muted-foreground">
                  Ir agora ativa o acompanhamento em tempo real e avisos de obstáculos no caminho.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Sair depois</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setNavigating(true);
                setDepartOpen(false);
                if (position) {
                  setLiveProgress({
                    remaining: route?.distance ?? 0,
                    eta: route?.duration ?? 0,
                    offRoute: false,
                  });
                }
                toast.success("Bom trajeto! Você receberá avisos ao longo do caminho.");
              }}
              className="bg-gradient-primary text-primary-foreground"
            >
              <Navigation className="h-4 w-4 mr-2" />
              Ir agora
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Alerta de proximidade */}
      <AlertDialog
        open={!!proximityAlert}
        onOpenChange={(o) => !o && setProximityAlert(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
              Obstáculo próximo!
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  <strong>{proximityAlert?.title}</strong>
                  <br />
                  <span className="text-muted-foreground">
                    Tipo: {proximityAlert ? typeLabel(proximityAlert.type) : ""}
                  </span>
                </p>
                <p className="font-semibold text-foreground">
                  O {proximityAlert ? typeLabel(proximityAlert.type).toLowerCase() : "obstáculo"} ainda está aqui?
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => handleProximityVote(false)} className="bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100">
              Não, foi removido
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => handleProximityVote(true)} className="bg-amber-600 hover:bg-amber-700">
              Sim, ainda está aqui
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MapVisual({
  position,
  obstacles,
}: {
  position: Coords | null;
  obstacles: Obstacle[];
}) {
  // Projeta obstáculos relativos à posição atual em uma viewport simulada.
  // Se não tem GPS, distribui em layout fixo.
  const points = useMemo(() => {
    if (!position) {
      return obstacles.slice(0, 4).map((o, i) => ({
        id: o.id,
        type: o.type,
        x: 25 + ((i * 137) % 60),
        y: 25 + ((i * 71) % 50),
      }));
    }
    const withDist = obstacles
      .filter((o) => o.latitude != null && o.longitude != null)
      .map((o) => {
        const dx = (o.longitude! - position.longitude) * 111000 * Math.cos((position.latitude * Math.PI) / 180);
        const dy = (o.latitude! - position.latitude) * 111000;
        return { o, dx, dy, dist: Math.hypot(dx, dy) };
      });
    const maxR = Math.max(50, ...withDist.map((p) => p.dist));
    return withDist.slice(0, 6).map(({ o, dx, dy }) => ({
      id: o.id,
      type: o.type,
      x: 50 + (dx / maxR) * 40,
      y: 50 - (dy / maxR) * 40,
    }));
  }, [position, obstacles]);

  return (
    <div className="relative aspect-[16/9] rounded-xl bg-gradient-to-br from-violet-100 via-blue-50 to-pink-50 overflow-hidden border border-border/60">
      <svg
        className="absolute inset-0 w-full h-full opacity-40"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.5"
              className="text-primary/30"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>

      {/* user position (center) */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: "50%", top: "50%" }}
      >
        <div className="relative">
          <span className="absolute inset-0 -m-3 rounded-full bg-primary/30 animate-ping" />
          <div className="relative grid h-12 w-12 place-items-center rounded-full bg-gradient-primary text-primary-foreground font-bold shadow-glow ring-4 ring-card">
            {position ? <Crosshair className="h-5 w-5" /> : "A"}
          </div>
        </div>
      </div>

      {/* obstacle markers */}
      {points.map((p) => {
        const meta = typeMeta(p.type as ObstacleType);
        return (
          <div
            key={p.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            title={meta.label}
          >
            <div className={`grid h-8 w-8 place-items-center rounded-full ${meta.bg} ring-2 ring-card shadow-soft`}>
              <meta.icon className={`h-4 w-4 ${meta.color}`} />
            </div>
          </div>
        );
      })}

      {!position && (
        <div className="absolute bottom-3 left-3 right-3 text-center text-xs font-medium text-primary bg-card/80 backdrop-blur-sm rounded-lg py-2 border border-border/60">
          Ative o GPS para ver obstáculos ao seu redor
        </div>
      )}
    </div>
  );
}

function ElevationChart() {
  return (
    <div className="relative">
      <svg viewBox="0 0 400 120" className="w-full h-32">
        <defs>
          <linearGradient id="elev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.7 0.15 270)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="oklch(0.7 0.15 270)" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <path
          d="M0,90 C40,85 80,80 120,70 C160,55 200,30 240,35 C280,40 320,55 360,60 L400,65 L400,120 L0,120 Z"
          fill="url(#elev)"
        />
        <path
          d="M0,90 C40,85 80,80 120,70 C160,55 200,30 240,35 C280,40 320,55 360,60 L400,65"
          fill="none"
          stroke="oklch(0.58 0.22 285)"
          strokeWidth="2"
        />
      </svg>
      <div className="flex justify-between text-xs text-muted-foreground mt-2 px-1">
        <span>Início</span>
        <span className="text-primary font-semibold">Destino</span>
      </div>
    </div>
  );
}

type UserProfile = {
  name: string;
  email: string;
  defaultLocation: string;
  mobility: string;
  preferences: string[];
  createdAt: string;
};

const PROFILE_KEY = "acessibilidade.profile.v1";
const defaultProfile: UserProfile = {
  name: "",
  email: "",
  defaultLocation: "",
  mobility: "Cadeira de rodas",
  preferences: [],
  createdAt: new Date().toISOString(),
};

function loadProfile(): UserProfile {
  if (typeof window === "undefined") return defaultProfile;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return defaultProfile;
    return { ...defaultProfile, ...JSON.parse(raw) };
  } catch {
    return defaultProfile;
  }
}

function ProfileView({ onSwitch }: { onSwitch: () => void }) {
  const { data: obstacles = [], isLoading } = useObstacles();
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [editing, setEditing] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const p = loadProfile();
    setProfile(p);
    setHydrated(true);
    if (!p.name) setEditing(true);
  }, []);

  const saveProfile = (next: UserProfile) => {
    setProfile(next);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    toast.success("Perfil salvo!");
    setEditing(false);
  };

  const stats = useMemo(() => {
    const reported = obstacles.length;
    const verified = obstacles.filter((o) => o.status === "verificado").length;
    const helped = verified * 7 + reported * 2;
    const km = (obstacles.length * 0.32).toFixed(1);
    const daysActive = profile.createdAt
      ? Math.max(
          1,
          Math.floor(
            (Date.now() - new Date(profile.createdAt).getTime()) /
              (1000 * 60 * 60 * 24),
          ),
        )
      : 1;
    return { reported, verified, helped, km, daysActive };
  }, [obstacles, profile.createdAt]);

  const tier =
    stats.reported >= 25
      ? { label: "Mapeador Gold", color: "bg-yellow-400 text-yellow-950" }
      : stats.reported >= 10
        ? { label: "Mapeador Silver", color: "bg-slate-300 text-slate-900" }
        : { label: "Mapeador Bronze", color: "bg-amber-400 text-amber-950" };

  const recent = obstacles.slice(0, 5);
  const displayName = profile.name?.trim() || "Sem nome";
  const initials =
    displayName
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?";

  return (
    <div className="rounded-2xl bg-card shadow-soft border border-border/60 p-6 animate-in fade-in duration-500 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">Meu Perfil</h2>
        {hydrated && profile.name && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Editar perfil
          </Button>
        )}
      </div>

      <div className="flex items-center gap-4 rounded-xl bg-secondary/60 p-4 mb-6">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-primary text-primary-foreground font-bold shadow-soft">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-lg truncate">{displayName}</p>
          <Badge className={`${tier.color} hover:${tier.color} font-semibold gap-1 mt-1`}>
            <Award className="h-3 w-3" /> {tier.label}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <StatCard label="IMPACTO" value={String(stats.helped)} sub="pessoas ajudadas" icon={Users} />
        <StatCard label="MAPEADOS" value={stats.km} unit="km" sub="vias cobertas" icon={MapPin} />
        <StatCard
          label="OBSTÁCULOS"
          value={String(stats.reported)}
          sub="reportados"
          icon={AlertTriangle}
          subColor="text-rose-500"
        />
        <StatCard
          label="DIAS ATIVO"
          value={String(stats.daysActive)}
          sub="na comunidade"
          icon={Activity}
          subColor="text-emerald-600"
        />
      </div>

      {editing ? (
        <ProfileForm
          initial={profile}
          onSave={saveProfile}
          onCancel={() => profile.name && setEditing(false)}
          showCancel={!!profile.name}
        />
      ) : (
        <>
          <div className="space-y-3 mb-6">
            <ProfileField label="Email" value={profile.email || "—"} />
            <ProfileField
              label="Localização Padrão"
              value={profile.defaultLocation || "—"}
            />
            <ProfileField label="Tipo de Mobilidade" value={profile.mobility} />
          </div>

          <h3 className="font-bold text-lg mb-3">Relatórios Recentes</h3>
          {isLoading ? (
            <ListSkeleton />
          ) : recent.length === 0 ? (
            <EmptyState message="Nenhum relatório ainda. Use o botão Reportar Problema." />
          ) : (
            <div className="space-y-2 mb-6">
              {recent.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-secondary/50 p-4 transition hover:bg-secondary"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{r.title}</p>
                      <p className="text-sm text-primary/80 truncate">
                        {r.address ||
                          (r.latitude != null
                            ? `${r.latitude.toFixed(4)}, ${r.longitude!.toFixed(4)}`
                            : "Sem endereço")}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {relativeTime(r.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button
            onClick={onSwitch}
            variant="secondary"
            className="w-full h-12 font-semibold"
          >
            Voltar à Rota
          </Button>
        </>
      )}
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 px-4 py-3">
      <p className="text-xs font-bold tracking-wider text-primary mb-0.5">
        {label.toUpperCase()}
      </p>
      <p className="text-sm font-medium truncate">{value}</p>
    </div>
  );
}

function ProfileForm({
  initial,
  onSave,
  onCancel,
  showCancel,
}: {
  initial: UserProfile;
  onSave: (p: UserProfile) => void;
  onCancel: () => void;
  showCancel: boolean;
}) {
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [defaultLocation, setDefaultLocation] = useState(initial.defaultLocation);
  const [mobility, setMobility] = useState(initial.mobility);

  const mobilityOptions = [
    "Cadeira de rodas",
    "Mobilidade reduzida",
    "Deficiência visual",
    "Carrinho de bebê",
    "Sem restrições",
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim().length < 2) {
          toast.error("Informe um nome válido");
          return;
        }
        onSave({
          ...initial,
          name: name.trim(),
          email: email.trim(),
          defaultLocation: defaultLocation.trim(),
          mobility,
          createdAt: initial.createdAt || new Date().toISOString(),
        });
      }}
      className="space-y-4"
    >
      <div>
        <Label htmlFor="p-name" className="mb-2 block font-semibold">
          Nome
        </Label>
        <Input
          id="p-name"
          placeholder="Seu nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
        />
      </div>
      <div>
        <Label htmlFor="p-email" className="mb-2 block font-semibold">
          Email
        </Label>
        <Input
          id="p-email"
          type="email"
          placeholder="voce@exemplo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={120}
        />
      </div>
      <div>
        <Label htmlFor="p-loc" className="mb-2 block font-semibold">
          Localização Padrão
        </Label>
        <Input
          id="p-loc"
          placeholder="Ex.: São Paulo, SP"
          value={defaultLocation}
          onChange={(e) => setDefaultLocation(e.target.value)}
          maxLength={120}
        />
      </div>
      <div>
        <Label htmlFor="p-mob" className="mb-2 block font-semibold">
          Tipo de Mobilidade
        </Label>
        <select
          id="p-mob"
          value={mobility}
          onChange={(e) => setMobility(e.target.value)}
          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {mobilityOptions.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2 pt-2">
        {showCancel && (
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            className="flex-1 h-12 font-semibold"
          >
            Fechar
          </Button>
        )}
        <Button
          type="submit"
          className="flex-1 h-12 bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-soft font-semibold"
        >
          Salvar Alterações
        </Button>
      </div>
    </form>
  );
}

function StatCard({
  label,
  value,
  unit,
  sub,
  icon: Icon,
  subColor = "text-primary/70",
}: {
  label: string;
  value: string;
  unit?: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  subColor?: string;
}) {
  return (
    <div className="rounded-xl bg-gradient-soft border border-border/60 p-4 text-center transition hover:shadow-soft hover:-translate-y-0.5">
      <div className="flex items-center justify-center gap-2 text-primary text-xs font-bold tracking-wider mb-2">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <p className="text-3xl font-black">
        {value}
        {unit && <span className="text-lg ml-0.5">{unit}</span>}
      </p>
      <p className={`text-sm mt-1 ${subColor}`}>{sub}</p>
    </div>
  );
}

function ReportDialog({
  open,
  onOpenChange,
  position,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  position: Coords | null;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ObstacleType | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [reporter, setReporter] = useState("");
  const [step, setStep] = useState<"form" | "success">("form");
  const [localCoords, setLocalCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);

  const effectiveCoords = localCoords ?? position;

  const captureLocation = async () => {
    setLocating(true);
    try {
      const c = await getBestPosition(10000, 10);
      setLocalCoords(c);
      const addr = await reverseGeocode(c);
      if (addr) setAddress(addr);
      toast.success(
        `Localização capturada (precisão ±${Math.round(c.accuracy ?? 0)}m)`,
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const reset = () => {
    setSelected(null);
    setTitle("");
    setDescription("");
    setAddress("");
    setReporter("");
    setLocalCoords(null);
    setStep("form");
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Selecione o tipo de obstáculo");
      if (title.trim().length < 3)
        throw new Error("Título precisa ter pelo menos 3 caracteres");
      const { error } = await supabase.from("obstacles").insert({
        type: selected,
        title: title.trim(),
        description: description.trim() || null,
        address: address.trim() || null,
        latitude: effectiveCoords?.latitude ?? null,
        longitude: effectiveCoords?.longitude ?? null,
        reporter_name: reporter.trim() || null,
        status: "em_analise",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["obstacles"] });
      setStep("success");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black text-gradient-primary">
            {step === "form" ? "Reportar Problema" : "Enviado!"}
          </DialogTitle>
        </DialogHeader>

        {step === "form" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            className="space-y-5"
          >
            <div>
              <Label className="mb-2 block font-semibold">Tipo de Obstáculo</Label>
              <div className="grid grid-cols-3 gap-2">
                {obstacleTypes.map((o) => {
                  const active = selected === o.id;
                  return (
                    <button
                      type="button"
                      key={o.id}
                      onClick={() => setSelected(o.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 transition ${
                        active
                          ? "border-primary bg-accent shadow-soft -translate-y-0.5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <div
                        className={`grid h-10 w-10 place-items-center rounded-lg ${o.bg}`}
                      >
                        <o.icon className={`h-5 w-5 ${o.color}`} />
                      </div>
                      <span className="text-xs font-semibold">{o.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="title" className="mb-2 block font-semibold">
                Título
              </Label>
              <Input
                id="title"
                placeholder="Ex.: Calçada sem rampa de acesso"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="loc" className="flex items-center gap-2 font-semibold">
                  <MapPin className="h-4 w-4 text-primary" /> Localização
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="gap-1 text-primary h-7"
                  onClick={captureLocation}
                  disabled={locating}
                >
                  {locating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Crosshair className="h-3 w-3" />
                  )}
                  Usar GPS
                </Button>
              </div>
              <Input
                id="loc"
                placeholder="Endereço ou ponto de referência"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={200}
              />
              {effectiveCoords && (
                <p className="text-xs text-muted-foreground mt-1">
                  GPS: {effectiveCoords.latitude.toFixed(5)},{" "}
                  {effectiveCoords.longitude.toFixed(5)}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="desc" className="mb-2 block font-semibold">
                Descrição
              </Label>
              <Textarea
                id="desc"
                placeholder="Descreva o obstáculo encontrado..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
              />
            </div>

            <div>
              <Label htmlFor="who" className="mb-2 block font-semibold">
                Seu nome <span className="text-muted-foreground font-normal">(opcional)</span>
              </Label>
              <Input
                id="who"
                placeholder="Anônimo"
                value={reporter}
                onChange={(e) => setReporter(e.target.value)}
                maxLength={60}
              />
            </div>

            <div>
              <Label className="mb-2 block font-semibold">Evidência</Label>
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-6 cursor-pointer hover:border-primary hover:bg-accent/50 transition">
                <Camera className="h-7 w-7 text-primary" />
                <span className="text-sm font-medium">Adicionar foto (em breve)</span>
                <span className="text-xs text-muted-foreground">
                  Storage de imagens será adicionado em uma próxima versão
                </span>
                <input type="file" accept="image/*" className="hidden" disabled />
              </label>
            </div>

            <Button
              type="submit"
              disabled={mutation.isPending}
              className="w-full h-12 bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow font-semibold"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Enviando...
                </>
              ) : (
                "Enviar Relatório"
              )}
            </Button>
          </form>
        ) : (
          <div className="py-6 text-center space-y-4">
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-glow animate-in zoom-in duration-300">
              <CheckCircle2 className="h-10 w-10 text-white" />
            </div>
            <div>
              <p className="font-bold text-lg">Obrigado pela contribuição!</p>
              <p className="text-sm text-muted-foreground mt-1">
                Seu relatório foi salvo no banco de dados e já está visível para
                toda a comunidade.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm">
              <Activity className="h-4 w-4 text-primary" />
              <span className="font-semibold text-primary">
                +10 pontos de impacto
              </span>
            </div>
            <Button
              onClick={() => {
                onOpenChange(false);
                reset();
              }}
              className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90"
            >
              Fechar
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                reset();
                mutation.reset();
              }}
              className="w-full"
            >
              Reportar outro problema
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-14 rounded-xl bg-secondary/40 animate-pulse"
        />
      ))}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-secondary/30 p-6 text-center">
      <RefreshCw className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function relativeTime(iso: string) {
  const d = new Date(iso).getTime();
  const diff = Date.now() - d;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Agora";
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const days = Math.floor(h / 24);
  if (days === 1) return "Ontem";
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}
