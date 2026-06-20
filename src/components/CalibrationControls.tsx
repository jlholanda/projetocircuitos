import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export interface ThresholdSettings {
  gravityValue: number;
  joltThreshold: number;
  accelWeight: number;
}

interface CalibrationControlsProps {
  settings: ThresholdSettings;
  onChange: (settings: ThresholdSettings) => void;
}

export function CalibrationControls({ settings, onChange }: CalibrationControlsProps) {
  return (
    <Card className="w-full bg-white/5 backdrop-blur-lg border-white/10 shadow-xl">
      <CardHeader>
        <CardTitle className="text-white/90">Calibração de Movimento</CardTitle>
        <CardDescription className="text-white/60">
          O algoritmo calcula uma pontuação única de "Intensidade" combinando a Aceleração e o Giro.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        
        <div className="space-y-4 pb-4 border-b border-white/10">
          <div className="flex items-center justify-between">
            <Label className="text-white/80">Limiar de Alarme (Score 0-100)</Label>
            <Input 
              type="number" 
              value={settings.joltThreshold} 
              onChange={(e) => onChange({ ...settings, joltThreshold: Number(e.target.value) })}
              className="w-20 bg-black/20 border-white/10 text-white font-bold text-red-400"
            />
          </div>
          <Slider
            value={[settings.joltThreshold]}
            min={0.1}
            max={500}
            step={0.1}
            onValueChange={([val]) => onChange({ ...settings, joltThreshold: val })}
            className="[&_[role=slider]]:bg-red-500"
          />
          <p className="text-xs text-white/50">
            Se o Score de Intensidade do movimento passar deste valor, o alerta dispara.
          </p>
        </div>

        <div className="space-y-4 pb-4 border-b border-white/10">
          <div className="flex items-center justify-between">
            <Label className="text-white/80">Peso: Giroscópio vs Acelerômetro</Label>
            <span className="text-white/80 text-sm font-mono">{settings.accelWeight}% Aceleração</span>
          </div>
          <Slider
            value={[settings.accelWeight]}
            min={0}
            max={100}
            step={5}
            onValueChange={([val]) => onChange({ ...settings, accelWeight: val })}
            className="[&_[role=slider]]:bg-purple-500"
          />
          <div className="flex justify-between text-xs text-white/50">
            <span>Mais Giro</span>
            <span>Mais Aceleração</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-white/80">Valor Base da Gravidade (G ou m/s²)</Label>
            <Input 
              type="number" 
              value={settings.gravityValue} 
              onChange={(e) => onChange({ ...settings, gravityValue: Number(e.target.value) })}
              className="w-20 bg-black/20 border-white/10 text-white"
            />
          </div>
          <p className="text-xs text-white/50">
            Este valor será subtraído da magnitude total da aceleração para isolar apenas o movimento bruto.
          </p>
        </div>

      </CardContent>
    </Card>
  );
}
