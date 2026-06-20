import { createFileRoute, Link } from '@tanstack/react-router';
import { SensorDashboard } from '@/components/SensorDashboard';
import { RealMap } from '@/components/RealMap';
import { useState, useMemo, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import type { VibrationPoint } from '@/components/VibrationHeatmap';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { watchPosition, type Coords } from '@/lib/geo';

export const Route = createFileRoute('/sensor')({
  component: SensorRoute,
});

function useVibrations() {
  return useQuery({
    queryKey: ['vibrations_sensor_page'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vibration_readings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
}

function SensorRoute() {
  const { data: vibrationData = [], refetch } = useVibrations();
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [position, setPosition] = useState<Coords | null>(null);

  // Single GPS watcher for the entire sensor page.
  // The position is shared with both the map AND the SensorDashboard.
  useEffect(() => {
    const stop = watchPosition(
      (c) => setPosition(c),
      (err) => console.warn('Sensor page GPS error:', err.message),
    );
    return stop;
  }, []);

  // Setup realtime subscription for this page
  useEffect(() => {
    const channel = supabase
      .channel('schema-db-changes-sensor')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'vibration_readings',
        },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetch]);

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

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <div className="p-4 border-b border-white/10 bg-slate-900/50 flex items-center justify-between">
        <Link to="/">
          <Button variant="ghost" className="text-white hover:bg-white/10">
            <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para o Início
          </Button>
        </Link>
        <h1 className="text-white font-bold text-lg hidden sm:block">Testes do Sensor</h1>
        <div />
      </div>
      
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-2 gap-0 overflow-hidden">
        {/* Left Side: Sensor Dashboard — receives live GPS position */}
        <div className="overflow-y-auto border-r border-white/10">
          <SensorDashboard livePosition={position} className="min-h-0 bg-transparent" />
        </div>

        {/* Right Side: Map */}
        <div className="relative h-[50vh] xl:h-auto bg-slate-900">
          <div className="absolute top-4 left-4 z-[400] bg-slate-950/80 backdrop-blur-md px-3 py-1 rounded border border-white/10 text-white text-sm font-semibold shadow-xl">
            Mapa de Vibrações (Tempo Real)
          </div>
          <RealMap 
            position={position} 
            obstacles={[]} 
            vibrations={vibrations}
            showHeatmap={showHeatmap}
            onToggleHeatmap={() => setShowHeatmap(!showHeatmap)}
          />
        </div>
      </div>
    </div>
  );
}
