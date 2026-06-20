import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export interface SensorDataPoint {
  time: string;
  x: number;
  y: number;
  z: number;
}

interface RealTimeChartProps {
  data: SensorDataPoint[];
  title: string;
  colors?: { x: string; y: string; z: string };
  yAxisDomain?: [number, number] | ['auto', 'auto'];
}

export function RealTimeChart({
  data,
  title,
  colors = { x: '#ef4444', y: '#22c55e', z: '#3b82f6' },
  yAxisDomain = ['auto', 'auto'],
}: RealTimeChartProps) {
  return (
    <Card className="w-full bg-white/5 backdrop-blur-lg border-white/10 shadow-xl">
      <CardHeader>
        <CardTitle className="text-white/90">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
              <XAxis dataKey="time" opacity={0.5} tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.5)' }} />
              <YAxis domain={yAxisDomain} opacity={0.5} tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.5)' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderRadius: '8px', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend />
              <Line type="monotone" dataKey="x" stroke={colors.x} strokeWidth={3} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="y" stroke={colors.y} strokeWidth={3} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="z" stroke={colors.z} strokeWidth={3} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
