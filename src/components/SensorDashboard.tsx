import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RealTimeChart, SensorDataPoint } from './RealTimeChart';
import { CalibrationControls, ThresholdSettings } from './CalibrationControls';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AlertCircle, CheckCircle2, WifiOff, Save, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { getLastKnownPosition, snapToRoad, type Coords } from '@/lib/geo';
import { supabase } from '@/integrations/supabase/client';

const MAX_DATA_POINTS = 50;

type SensorDashboardProps = {
  /** Live GPS position tracked by the parent — preferred source of truth */
  livePosition?: Coords | null;
  /** Legacy prop kept for backwards compat */
  fallbackPosition?: { latitude: number; longitude: number } | null;
  className?: string;
};

export function SensorDashboard({ livePosition, fallbackPosition, className }: SensorDashboardProps) {
  const [wsIp, setWsIp] = useState('192.168.0.100');
  const [isConnected, setIsConnected] = useState(false);
  const [deviceId, setDeviceId] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sensor.deviceId') || '';
    }
    return '';
  });
  const [sessionSaveCount, setSessionSaveCount] = useState(0);
  
  const [scoreData, setScoreData] = useState<SensorDataPoint[]>([]);
  const [accelData, setAccelData] = useState<SensorDataPoint[]>([]);
  const [gyroData, setGyroData] = useState<SensorDataPoint[]>([]);
  
  const [isBadMovement, setIsBadMovement] = useState(false);
  
  const [settings, setSettings] = useState<ThresholdSettings>({
    gravityValue: 9.8,
    joltThreshold: 30,
    accelWeight: 60,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const settingsRef = useRef(settings);
  const lastSaveRef = useRef<number>(0);
  const deviceIdRef = useRef(deviceId);

  // Keep a ref that always has the freshest position available.
  // Priority: livePosition (from parent) > fallbackPosition > geo cache.
  const positionRef = useRef<Coords | null>(null);
  useEffect(() => {
    positionRef.current = livePosition ?? fallbackPosition ?? getLastKnownPosition();
  }, [livePosition, fallbackPosition]);

  // Also update on an interval to pick up cached GPS fixes from watchPosition
  useEffect(() => {
    const iv = setInterval(() => {
      const fresh = livePosition ?? fallbackPosition ?? getLastKnownPosition();
      if (fresh) positionRef.current = fresh;
    }, 2000);
    return () => clearInterval(iv);
  }, [livePosition, fallbackPosition]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    deviceIdRef.current = deviceId;
    localStorage.setItem('sensor.deviceId', deviceId);
  }, [deviceId]);

  useEffect(() => {
    const saved = localStorage.getItem('sensorSettingsV2');
    if (saved) {
      try {
        setSettings(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  const handleSettingsChange = (newSettings: ThresholdSettings) => {
    setSettings(newSettings);
    localStorage.setItem('sensorSettingsV2', JSON.stringify(newSettings));
  };

  // ── Save a jolt to Supabase ───────────────────────────────────────────
  // Extracted so it's easy to follow.  Uses the *already-cached* position.
  const saveJolt = useCallback(async (
    joltScore: number,
    accelMag: number,
    gyroMag: number,
  ) => {
    console.log('[saveJolt] Iniciando salvamento...', { joltScore, accelMag, gyroMag });
    const currentThreshold = settingsRef.current.joltThreshold;
    const ratio = joltScore / currentThreshold;
    const severity: 'critical' | 'high' | 'moderate' =
      ratio >= 2.0 ? 'critical' : ratio >= 1.5 ? 'high' : 'moderate';

    // 1. Grab position — instant, no async GPS call
    const pos = positionRef.current;
    if (!pos) {
      console.warn('[saveJolt] Abortando: Jolt detectado mas não há posição GPS (positionRef.current está null).');
      toast.error('Sem localização GPS — vibração NÃO salva.');
      return;
    }
    
    console.log('[saveJolt] Posição obtida:', pos);

    // 2. Optionally snap to road (with 3s timeout, never blocks)
    let finalPos: Coords;
    try {
      console.log('[saveJolt] Tentando snapToRoad...');
      finalPos = await snapToRoad(pos);
      console.log('[saveJolt] snapToRoad sucesso:', finalPos);
    } catch (err) {
      console.warn('[saveJolt] snapToRoad falhou, usando coords brutas:', err);
      finalPos = pos; // silently use raw coords
    }

    const payload = {
      device_id: deviceIdRef.current || 'unknown-device',
      latitude: finalPos.latitude,
      longitude: finalPos.longitude,
      accuracy: finalPos.accuracy ?? null,
      jolt_score: joltScore,
      jolt_threshold: currentThreshold,
      accel_magnitude: accelMag,
      gyro_magnitude: gyroMag,
      severity,
    };
    
    console.log('[saveJolt] Enviando para o Supabase...', payload);

    // 3. Insert into Supabase
    const { data, error } = await supabase.from('vibration_readings').insert(payload).select();

    if (error) {
      console.error('[saveJolt] Erro do Supabase (RLS ou BD):', error);
      toast.error('Erro ao salvar leitura: ' + (error.message || 'desconhecido'));
    } else {
      console.log('[saveJolt] Salvo com sucesso no Supabase!', data);
      setSessionSaveCount((c) => c + 1);
      const severityColors: Record<string, string> = {
        critical: '#ef4444',
        high: '#f59e0b',
        moderate: '#3b82f6',
      };
      toast(`Vibração ${severity} registrada no mapa`, {
        style: { borderLeft: `4px solid ${severityColors[severity]}` },
      });
    }
  }, []);

  const connectWebSocket = useCallback(() => {
    if (!deviceIdRef.current.trim()) {
      toast.warning('Informe o ID do dispositivo antes de conectar.');
      return;
    }
    if (wsRef.current) wsRef.current.close();

    try {
      const wsUrl = wsIp.includes(':') ? `ws://${wsIp}` : `ws://${wsIp}:81`;
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        setIsConnected(true);
        toast.success("Conectado ao ESP32");
      };

      ws.onclose = () => {
        setIsConnected(false);
        toast.error("Desconectado do ESP32");
      };

      ws.onerror = (error) => {
        setIsConnected(false);
        console.error("WebSocket Error:", error);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const time = new Date().toLocaleTimeString('pt-BR', { second: '2-digit', fractionalSecondDigits: 1 } as any);
          
          // 1. Calculate Magnitudes
          const accelMag = Math.sqrt(data.ax*data.ax + data.ay*data.ay + data.az*data.az);
          const netAccel = Math.abs(accelMag - settingsRef.current.gravityValue);
          const gyroMag = Math.sqrt(data.gx*data.gx + data.gy*data.gy + data.gz*data.gz);

          // 3. Combine into a single Jolt Score directly
          const accelWeight = settingsRef.current.accelWeight / 100;
          const gyroWeight = 1 - accelWeight;
          const joltScore = (netAccel * accelWeight) + (gyroMag * gyroWeight);

          // 4. Check if Jolt exceeds threshold
          if (joltScore > settingsRef.current.joltThreshold) {
            setIsBadMovement(true);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => setIsBadMovement(false), 500);

            // Debounce: only save once every 3 seconds
            const now = Date.now();
            if (now - lastSaveRef.current >= 3000) {
              lastSaveRef.current = now;
              // Fire and forget — saveJolt handles errors internally
              saveJolt(joltScore, accelMag, gyroMag);
            }
          }

          setScoreData(prev => {
            const newData = [...prev, { time, x: joltScore, y: settingsRef.current.joltThreshold, z: 0 }]; // y is the threshold line!
            if (newData.length > MAX_DATA_POINTS) newData.shift();
            return newData;
          });

          setAccelData(prev => {
            const newData = [...prev, { time, x: data.ax, y: data.ay, z: data.az }];
            if (newData.length > MAX_DATA_POINTS) newData.shift();
            return newData;
          });

          setGyroData(prev => {
            const newData = [...prev, { time, x: data.gx, y: data.gy, z: data.gz }];
            if (newData.length > MAX_DATA_POINTS) newData.shift();
            return newData;
          });

        } catch (e) {
          console.error("Erro ao fazer parse dos dados do ESP:", e);
        }
      };

      wsRef.current = ws;
    } catch (e) {
      toast.error("Erro ao tentar conectar. Verifique o IP.");
    }
  }, [wsIp, settings, saveJolt]);

  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // Show current GPS status
  const hasPosition = !!(livePosition ?? fallbackPosition ?? getLastKnownPosition());

  return (
    <div className={`p-6 transition-colors duration-300 ${isBadMovement ? 'bg-red-950' : 'bg-slate-950'} ${className || 'min-h-screen'}`}>
      <div className="max-w-6xl mx-auto space-y-6">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/5 p-4 rounded-xl backdrop-blur-md border border-white/10 shadow-2xl">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              Sensor Dashboard
              {isConnected ? (
                <Badge variant="default" className="bg-green-500 hover:bg-green-600"><CheckCircle2 className="w-3 h-3 mr-1" /> Conectado</Badge>
              ) : (
                <Badge variant="destructive"><WifiOff className="w-3 h-3 mr-1" /> Desconectado</Badge>
              )}
              {hasPosition ? (
                <Badge variant="outline" className="border-green-500/50 text-green-400 gap-1">
                  <MapPin className="w-3 h-3" /> GPS OK
                </Badge>
              ) : (
                <Badge variant="outline" className="border-red-500/50 text-red-400 gap-1">
                  <MapPin className="w-3 h-3" /> Sem GPS
                </Badge>
              )}
            </h1>
            <p className="text-white/60 text-sm">Fusão de Acelerômetro e Giroscópio com Score Único</p>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            <Input 
              placeholder="ID do dispositivo (ex: cadeira-joao)" 
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="w-48 bg-black/20 text-white border-white/20"
            />
            <Input 
              placeholder="IP do ESP32 (ex: 192.168.0.100)" 
              value={wsIp}
              onChange={(e) => setWsIp(e.target.value)}
              className="w-48 bg-black/20 text-white border-white/20"
            />
            <Button onClick={connectWebSocket} variant={isConnected ? "secondary" : "default"}>
              {isConnected ? "Reconectar" : "Conectar"}
            </Button>
            {sessionSaveCount > 0 && (
              <Badge variant="outline" className="border-emerald-500/50 text-emerald-400 gap-1">
                <Save className="w-3 h-3" />
                {sessionSaveCount} salvo{sessionSaveCount !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        </div>

        <div className={`transition-opacity duration-300 ${isBadMovement ? 'opacity-100' : 'opacity-0'}`}>
          <div className="bg-red-500/20 border border-red-500/50 text-red-200 p-4 rounded-xl flex items-center gap-3 animate-pulse">
            <AlertCircle className="w-6 h-6 text-red-500" />
            <div>
              <p className="font-bold">Movimento Brusco Detectado!</p>
              <p className="text-sm opacity-80">A intensidade do balanço passou do limite estabelecido.</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <CalibrationControls settings={settings} onChange={handleSettingsChange} />
          </div>
          
          <div className="lg:col-span-2 space-y-6">
            <RealTimeChart 
              title="Intensidade do Movimento (Score)" 
              data={scoreData} 
              yAxisDomain={['auto', 'auto']}
              colors={{ x: '#ef4444', y: '#64748b', z: 'transparent' }} // x is Score, y is Threshold line
            />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 opacity-70 hover:opacity-100 transition-opacity">
              <RealTimeChart 
                title="Aceleração Bruta (g)" 
                data={accelData} 
                yAxisDomain={['auto', 'auto']}
              />
              <RealTimeChart 
                title="Giro Bruto (deg/s)" 
                data={gyroData} 
                yAxisDomain={['auto', 'auto']}
                colors={{ x: '#f59e0b', y: '#8b5cf6', z: '#ec4899' }}
              />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
