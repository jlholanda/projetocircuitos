import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Shield,
  Trash2,
  MapPin,
  Activity,
  RefreshCw,
  LogOut,
  Home,
  Wifi,
  AlertTriangle,
  Filter,
  Lock,
  Eye,
  EyeOff,
  Smartphone,
  Clock,
  Hash,
} from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';

export const Route = createFileRoute('/admin')({
  component: AdminPage,
});

// ─── Types ────────────────────────────────────────────────────────────────────

type Obstacle = Tables<'obstacles'>;
type VibrationReading = Tables<'vibration_readings'>;

interface DeviceInfo {
  device_id: string;
  count: number;
  severityBreakdown: Record<string, number>;
  lastReading: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ADMIN_PASSWORD = 'admin123';
const SESSION_KEY = 'admin_authenticated';

const SEVERITY_COLORS: Record<string, string> = {
  low: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  medium: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  critical: 'bg-red-500/20 text-red-400 border-red-500/30',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  confirmed: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  resolved: 'bg-sky-500/20 text-sky-400 border-sky-500/30',
  removed: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

const OBSTACLE_TYPES = [
  'Todos',
  'buraco',
  'calçada_irregular',
  'rampa_faltando',
  'obra',
  'poste',
  'outro',
];

const STATUS_OPTIONS = ['Todos', 'pending', 'confirmed', 'resolved', 'removed'];
const SEVERITY_OPTIONS = ['Todos', 'low', 'medium', 'high', 'critical'];

// ─── Utility functions ────────────────────────────────────────────────────────

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function truncate(str: string | null, len: number): string {
  if (!str) return '—';
  return str.length > len ? str.slice(0, len) + '…' : str;
}

// ─── Main Component ──────────────────────────────────────────────────────────

function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(SESSION_KEY) === 'true';
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = () => {
    setLoginLoading(true);
    setTimeout(() => {
      if (password === ADMIN_PASSWORD) {
        setIsAuthenticated(true);
        if (typeof window !== 'undefined') sessionStorage.setItem(SESSION_KEY, 'true');
        toast.success('Login realizado com sucesso!');
      } else {
        toast.error('Senha incorreta');
      }
      setLoginLoading(false);
    }, 600);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPassword('');
    if (typeof window !== 'undefined') sessionStorage.removeItem(SESSION_KEY);
    toast.info('Logout realizado');
  };

  if (!isAuthenticated) {
    return <LoginGate
      password={password}
      setPassword={setPassword}
      showPassword={showPassword}
      setShowPassword={setShowPassword}
      loading={loginLoading}
      onLogin={handleLogin}
    />;
  }

  return <AdminDashboard password={ADMIN_PASSWORD} onLogout={handleLogout} />;
}

// ─── Login Gate ───────────────────────────────────────────────────────────────

function LoginGate({
  password,
  setPassword,
  showPassword,
  setShowPassword,
  loading,
  onLogin,
}: {
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  loading: boolean;
  onLogin: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      {/* Ambient background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-600/10 rounded-full blur-[120px]" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-600/10 rounded-full blur-[120px]" />
      </div>

      <Card className="w-full max-w-md bg-white/5 backdrop-blur-xl border-white/10 shadow-2xl relative z-10">
        <CardHeader className="text-center space-y-4 pb-2">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center shadow-lg shadow-purple-500/25">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-white">Painel Administrativo</CardTitle>
          <CardDescription className="text-slate-400">
            Insira a senha de administrador para continuar
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-4">
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              type={showPassword ? 'text' : 'password'}
              placeholder="Senha de acesso"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onLogin()}
              className="pl-10 pr-10 bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus:border-purple-500/50 focus:ring-purple-500/20 h-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <Button
            onClick={onLogin}
            disabled={loading || !password}
            className="w-full h-12 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-semibold text-base shadow-lg shadow-purple-600/25 transition-all duration-300 cursor-pointer"
          >
            {loading ? (
              <RefreshCw className="w-5 h-5 animate-spin mr-2" />
            ) : (
              <Shield className="w-5 h-5 mr-2" />
            )}
            {loading ? 'Verificando...' : 'Entrar'}
          </Button>
          <div className="text-center">
            <Link to="/" className="text-sm text-slate-500 hover:text-slate-300 transition-colors inline-flex items-center gap-1.5">
              <Home className="w-3.5 h-3.5" />
              Voltar para o início
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Admin Dashboard ──────────────────────────────────────────────────────────

function AdminDashboard({ password, onLogout }: { password: string; onLogout: () => void }) {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Ambient background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-60 -right-60 w-[500px] h-[500px] bg-purple-600/8 rounded-full blur-[150px]" />
        <div className="absolute -bottom-60 -left-60 w-[500px] h-[500px] bg-blue-600/8 rounded-full blur-[150px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/5 rounded-full blur-[200px]" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center shadow-md shadow-purple-500/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
              Painel Administrativo
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer">
                <Home className="w-4 h-4 mr-1.5" />
                <span className="hidden sm:inline">Início</span>
              </Button>
            </Link>
            <Link to="/sensor">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer">
                <Wifi className="w-4 h-4 mr-1.5" />
                <span className="hidden sm:inline">Sensor</span>
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={onLogout}
              className="text-red-400 hover:text-red-300 hover:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 relative z-10">
        <Tabs defaultValue="obstacles" className="space-y-6">
          <TabsList className="bg-white/5 border border-white/10 backdrop-blur-md p-1 h-auto flex-wrap">
            <TabsTrigger
              value="obstacles"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-600/80 data-[state=active]:to-blue-600/80 data-[state=active]:text-white data-[state=active]:shadow-lg text-slate-400 px-4 py-2"
            >
              <AlertTriangle className="w-4 h-4 mr-1.5" />
              Obstáculos
            </TabsTrigger>
            <TabsTrigger
              value="vibrations"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-600/80 data-[state=active]:to-blue-600/80 data-[state=active]:text-white data-[state=active]:shadow-lg text-slate-400 px-4 py-2"
            >
              <Activity className="w-4 h-4 mr-1.5" />
              Vibrações
            </TabsTrigger>
            <TabsTrigger
              value="devices"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-600/80 data-[state=active]:to-blue-600/80 data-[state=active]:text-white data-[state=active]:shadow-lg text-slate-400 px-4 py-2"
            >
              <Smartphone className="w-4 h-4 mr-1.5" />
              Dispositivos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="obstacles">
            <ObstaclesTab password={password} />
          </TabsContent>
          <TabsContent value="vibrations">
            <VibrationsTab password={password} />
          </TabsContent>
          <TabsContent value="devices">
            <DevicesTab password={password} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

// ─── Obstacles Tab ────────────────────────────────────────────────────────────

function ObstaclesTab({ password }: { password: string }) {
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [clearingPending, setClearingPending] = useState(false);

  const fetchObstacles = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('obstacles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Erro ao carregar obstáculos: ' + error.message);
    } else {
      setObstacles(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchObstacles();

    const channel = supabase
      .channel('admin-obstacles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'obstacles' }, () => {
        fetchObstacles();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchObstacles]);

  const filteredObstacles = useMemo(() => {
    return obstacles.filter((o) => {
      if (typeFilter !== 'Todos' && o.type !== typeFilter) return false;
      if (statusFilter !== 'Todos' && o.status !== statusFilter) return false;
      return true;
    });
  }, [obstacles, typeFilter, statusFilter]);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    const { error } = await supabase.rpc('admin_delete_obstacle', { _id: id, _password: password });
    if (error) {
      toast.error('Erro ao excluir: ' + error.message);
    } else {
      toast.success('Obstáculo excluído');
      setObstacles((prev) => prev.filter((o) => o.id !== id));
    }
    setDeleting(null);
  };

  const handleClearPending = async () => {
    setClearingPending(true);
    const { data, error } = await supabase.rpc('admin_clear_pending_obstacles', { _password: password });
    if (error) {
      toast.error('Erro ao limpar: ' + error.message);
    } else {
      toast.success(`${data} obstáculos pendentes removidos`);
      fetchObstacles();
    }
    setClearingPending(false);
  };

  return (
    <div className="space-y-4">
      {/* Stats & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-sm px-3 py-1">
            <Hash className="w-3.5 h-3.5 mr-1" />
            {filteredObstacles.length} de {obstacles.length}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchObstacles}
            disabled={loading}
            className="text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <Button
          variant="destructive"
          size="sm"
          onClick={handleClearPending}
          disabled={clearingPending}
          className="bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/20 cursor-pointer"
        >
          {clearingPending ? <RefreshCw className="w-4 h-4 animate-spin mr-1.5" /> : <Trash2 className="w-4 h-4 mr-1.5" />}
          Limpar pendentes
        </Button>
      </div>

      {/* Filters */}
      <Card className="bg-white/5 backdrop-blur-lg border-white/10">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-48 bg-white/5 border-white/10 text-white">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-white/10">
                {OBSTACLE_TYPES.map((t) => (
                  <SelectItem key={t} value={t} className="text-white hover:bg-white/10 focus:bg-white/10">
                    {t === 'Todos' ? '🔍 Todos os tipos' : t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48 bg-white/5 border-white/10 text-white">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-white/10">
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s} className="text-white hover:bg-white/10 focus:bg-white/10">
                    {s === 'Todos' ? '🔍 Todos os status' : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 text-purple-400 animate-spin" />
        </div>
      ) : filteredObstacles.length === 0 ? (
        <Card className="bg-white/5 backdrop-blur-lg border-white/10">
          <CardContent className="p-12 text-center">
            <AlertTriangle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-lg">Nenhum obstáculo encontrado</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filteredObstacles.map((o) => (
            <Card key={o.id} className="bg-white/5 backdrop-blur-lg border-white/10 hover:bg-white/[0.07] transition-colors group">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-white text-sm">{truncate(o.title, 40)}</h3>
                      <Badge className={`text-xs ${STATUS_COLORS[o.status] || 'bg-slate-500/20 text-slate-400'}`}>
                        {o.status}
                      </Badge>
                      <Badge variant="outline" className="text-xs border-white/10 text-slate-300">
                        {o.type}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      {o.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {truncate(o.address, 35)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(o.created_at)}
                      </span>
                      {o.latitude && o.longitude && (
                        <span className="hidden md:inline-flex items-center gap-1 font-mono">
                          {o.latitude.toFixed(4)}, {o.longitude.toFixed(4)}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(o.id)}
                    disabled={deleting === o.id}
                    className="text-red-400/70 hover:text-red-400 hover:bg-red-500/10 opacity-70 group-hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                  >
                    {deleting === o.id ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Vibrations Tab ───────────────────────────────────────────────────────────

function VibrationsTab({ password }: { password: string }) {
  const [vibrations, setVibrations] = useState<VibrationReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState('Todos');
  const [deviceFilter, setDeviceFilter] = useState('Todos');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [clearingDevice, setClearingDevice] = useState(false);
  const [selectedDeviceToClear, setSelectedDeviceToClear] = useState('');

  const fetchVibrations = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('vibration_readings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      toast.error('Erro ao carregar vibrações: ' + error.message);
    } else {
      setVibrations(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchVibrations();

    const channel = supabase
      .channel('admin-vibrations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vibration_readings' }, () => {
        fetchVibrations();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchVibrations]);

  const deviceIds = useMemo(() => {
    const ids = new Set(vibrations.map((v) => v.device_id));
    return ['Todos', ...Array.from(ids)];
  }, [vibrations]);

  const filteredVibrations = useMemo(() => {
    return vibrations.filter((v) => {
      if (severityFilter !== 'Todos' && v.severity !== severityFilter) return false;
      if (deviceFilter !== 'Todos' && v.device_id !== deviceFilter) return false;
      return true;
    });
  }, [vibrations, severityFilter, deviceFilter]);

  const severityBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    vibrations.forEach((v) => {
      counts[v.severity] = (counts[v.severity] || 0) + 1;
    });
    return counts;
  }, [vibrations]);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    const { error } = await supabase.rpc('admin_delete_vibration', { _id: id, _password: password });
    if (error) {
      toast.error('Erro ao excluir: ' + error.message);
    } else {
      toast.success('Leitura excluída');
      setVibrations((prev) => prev.filter((v) => v.id !== id));
    }
    setDeleting(null);
  };

  const handleClearAll = async () => {
    setClearingAll(true);
    const { data, error } = await supabase.rpc('admin_clear_all_vibrations', { _password: password });
    if (error) {
      toast.error('Erro ao limpar: ' + error.message);
    } else {
      toast.success(`${data} leituras removidas`);
      fetchVibrations();
    }
    setClearingAll(false);
  };

  const handleClearDevice = async () => {
    if (!selectedDeviceToClear) {
      toast.error('Selecione um dispositivo');
      return;
    }
    setClearingDevice(true);
    const { data, error } = await supabase.rpc('admin_delete_device_readings', {
      _device_id: selectedDeviceToClear,
      _password: password,
    });
    if (error) {
      toast.error('Erro ao limpar: ' + error.message);
    } else {
      toast.success(`${data} leituras do dispositivo removidas`);
      setSelectedDeviceToClear('');
      fetchVibrations();
    }
    setClearingDevice(false);
  };

  return (
    <div className="space-y-4">
      {/* Stats & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-sm px-3 py-1">
            <Hash className="w-3.5 h-3.5 mr-1" />
            {filteredVibrations.length} de {vibrations.length}
          </Badge>
          {Object.entries(severityBreakdown).map(([sev, count]) => (
            <Badge key={sev} className={`text-xs ${SEVERITY_COLORS[sev] || 'bg-slate-500/20 text-slate-400'}`}>
              {sev}: {count}
            </Badge>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchVibrations}
            disabled={loading}
            className="text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Action buttons */}
      <Card className="bg-white/5 backdrop-blur-lg border-white/10">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Limpar por dispositivo</label>
              <div className="flex gap-2">
                <Select value={selectedDeviceToClear} onValueChange={setSelectedDeviceToClear}>
                  <SelectTrigger className="flex-1 bg-white/5 border-white/10 text-white">
                    <SelectValue placeholder="Selecionar dispositivo" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-white/10">
                    {deviceIds.filter((d) => d !== 'Todos').map((d) => (
                      <SelectItem key={d} value={d} className="text-white hover:bg-white/10 focus:bg-white/10 font-mono text-xs">
                        {d.length > 20 ? d.slice(0, 8) + '…' + d.slice(-8) : d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  onClick={handleClearDevice}
                  disabled={clearingDevice || !selectedDeviceToClear}
                  className="bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 border border-orange-500/20 shrink-0 cursor-pointer"
                >
                  {clearingDevice ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleClearAll}
              disabled={clearingAll}
              className="bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/20 cursor-pointer"
            >
              {clearingAll ? <RefreshCw className="w-4 h-4 animate-spin mr-1.5" /> : <Trash2 className="w-4 h-4 mr-1.5" />}
              Limpar todas
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card className="bg-white/5 backdrop-blur-lg border-white/10">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-full sm:w-48 bg-white/5 border-white/10 text-white">
                <SelectValue placeholder="Severidade" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-white/10">
                {SEVERITY_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s} className="text-white hover:bg-white/10 focus:bg-white/10">
                    {s === 'Todos' ? '🔍 Todas severidades' : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={deviceFilter} onValueChange={setDeviceFilter}>
              <SelectTrigger className="w-full sm:w-56 bg-white/5 border-white/10 text-white">
                <SelectValue placeholder="Dispositivo" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-white/10">
                {deviceIds.map((d) => (
                  <SelectItem key={d} value={d} className="text-white hover:bg-white/10 focus:bg-white/10 font-mono text-xs">
                    {d === 'Todos' ? '🔍 Todos dispositivos' : d.length > 20 ? d.slice(0, 8) + '…' + d.slice(-8) : d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 text-purple-400 animate-spin" />
        </div>
      ) : filteredVibrations.length === 0 ? (
        <Card className="bg-white/5 backdrop-blur-lg border-white/10">
          <CardContent className="p-12 text-center">
            <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-lg">Nenhuma leitura encontrada</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filteredVibrations.map((v) => (
            <Card key={v.id} className="bg-white/5 backdrop-blur-lg border-white/10 hover:bg-white/[0.07] transition-colors group">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={`text-xs ${SEVERITY_COLORS[v.severity] || 'bg-slate-500/20 text-slate-400'}`}>
                        {v.severity}
                      </Badge>
                      <span className="text-xs text-slate-300 font-mono">
                        Jolt: {v.jolt_score.toFixed(2)}
                      </span>
                      <span className="text-xs text-slate-500">
                        (limiar: {v.jolt_threshold.toFixed(2)})
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Smartphone className="w-3 h-3" />
                        <span className="font-mono">
                          {v.device_id.length > 16 ? v.device_id.slice(0, 8) + '…' : v.device_id}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(v.created_at)}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(v.id)}
                    disabled={deleting === v.id}
                    className="text-red-400/70 hover:text-red-400 hover:bg-red-500/10 opacity-70 group-hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                  >
                    {deleting === v.id ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Devices Tab ──────────────────────────────────────────────────────────────

function DevicesTab({ password }: { password: string }) {
  const [vibrations, setVibrations] = useState<VibrationReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingDevice, setDeletingDevice] = useState<string | null>(null);

  const fetchVibrations = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('vibration_readings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Erro ao carregar dispositivos: ' + error.message);
    } else {
      setVibrations(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchVibrations();

    const channel = supabase
      .channel('admin-devices')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vibration_readings' }, () => {
        fetchVibrations();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchVibrations]);

  const devices: DeviceInfo[] = useMemo(() => {
    const map = new Map<string, { count: number; severities: Record<string, number>; lastDate: string }>();

    vibrations.forEach((v) => {
      const existing = map.get(v.device_id);
      if (!existing) {
        map.set(v.device_id, {
          count: 1,
          severities: { [v.severity]: 1 },
          lastDate: v.created_at,
        });
      } else {
        existing.count++;
        existing.severities[v.severity] = (existing.severities[v.severity] || 0) + 1;
        if (v.created_at > existing.lastDate) {
          existing.lastDate = v.created_at;
        }
      }
    });

    return Array.from(map.entries())
      .map(([device_id, info]) => ({
        device_id,
        count: info.count,
        severityBreakdown: info.severities,
        lastReading: info.lastDate,
      }))
      .sort((a, b) => b.count - a.count);
  }, [vibrations]);

  const handleDeleteDevice = async (deviceId: string) => {
    setDeletingDevice(deviceId);
    const { data, error } = await supabase.rpc('admin_delete_device_readings', {
      _device_id: deviceId,
      _password: password,
    });
    if (error) {
      toast.error('Erro ao excluir: ' + error.message);
    } else {
      toast.success(`${data} leituras do dispositivo removidas`);
      fetchVibrations();
    }
    setDeletingDevice(null);
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="flex items-center gap-3">
        <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-sm px-3 py-1">
          <Smartphone className="w-3.5 h-3.5 mr-1" />
          {devices.length} dispositivo{devices.length !== 1 ? 's' : ''}
        </Badge>
        <Button
          variant="ghost"
          size="sm"
          onClick={fetchVibrations}
          disabled={loading}
          className="text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Device Cards */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 text-purple-400 animate-spin" />
        </div>
      ) : devices.length === 0 ? (
        <Card className="bg-white/5 backdrop-blur-lg border-white/10">
          <CardContent className="p-12 text-center">
            <Smartphone className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-lg">Nenhum dispositivo encontrado</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((d) => (
            <Card key={d.device_id} className="bg-white/5 backdrop-blur-lg border-white/10 hover:bg-white/[0.07] transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1 min-w-0">
                    <CardTitle className="text-sm font-semibold text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-purple-400 shrink-0" />
                      <span className="font-mono truncate">
                        {d.device_id.length > 16 ? d.device_id.slice(0, 8) + '…' + d.device_id.slice(-6) : d.device_id}
                      </span>
                    </CardTitle>
                    <CardDescription className="text-slate-500 text-xs flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Última: {formatDate(d.lastReading)}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteDevice(d.device_id)}
                    disabled={deletingDevice === d.device_id}
                    className="text-red-400/70 hover:text-red-400 hover:bg-red-500/10 shrink-0 cursor-pointer"
                  >
                    {deletingDevice === d.device_id ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                <div className="flex items-center gap-2">
                  <Badge className="bg-white/5 text-slate-300 border-white/10 text-sm">
                    <Hash className="w-3 h-3 mr-1" />
                    {d.count} leitura{d.count !== 1 ? 's' : ''}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(d.severityBreakdown).map(([sev, count]) => (
                    <Badge key={sev} className={`text-xs ${SEVERITY_COLORS[sev] || 'bg-slate-500/20 text-slate-400'}`}>
                      {sev}: {count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
