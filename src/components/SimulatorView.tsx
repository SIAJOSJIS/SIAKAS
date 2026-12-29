import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Ticket } from '../types';
import { simulateImpact } from '../utils/analytics';

interface SimulatorViewProps {
  tickets: Ticket[];
}

interface ScenarioPreset {
  id: string;
  label: string;
  staffCount: number;
  slaTargetHours: number;
  weeklyIncoming: number;
  autoEscalateThreshold: number;
}

const SCENARIO_PRESETS: ScenarioPreset[] = [
  { id: 'balanced', label: 'Normal', staffCount: 6, slaTargetHours: 36, weeklyIncoming: 8, autoEscalateThreshold: 25 },
  { id: 'exam', label: 'Lonjakan UTS', staffCount: 6, slaTargetHours: 24, weeklyIncoming: 18, autoEscalateThreshold: 15 },
  { id: 'fast', label: 'Respon Cepat', staffCount: 12, slaTargetHours: 18, weeklyIncoming: 10, autoEscalateThreshold: 20 },
  { id: 'lean', label: 'Minim SDM', staffCount: 3, slaTargetHours: 48, weeklyIncoming: 9, autoEscalateThreshold: 30 },
];

export function SimulatorView({ tickets }: SimulatorViewProps) {
  const [activePreset, setActivePreset] = useState<string>('balanced');
  const [staffCount, setStaffCount] = useState(6);
  const [slaTargetHours, setSlaTargetHours] = useState(36);
  const [autoEscalateThreshold, setAutoEscalateThreshold] = useState(25);
  const [weeklyIncoming, setWeeklyIncoming] = useState(8);

  const baseline = simulateImpact(tickets, {
    staffCount: 6,
    slaTargetHours: 36,
    autoEscalateThreshold: 25,
    weeklyIncoming: 8,
  });

  const result = simulateImpact(tickets, {
    staffCount,
    slaTargetHours,
    autoEscalateThreshold,
    weeklyIncoming,
  });

  const resolutionDelta = result.projectedResolutionRate - baseline.projectedResolutionRate;
  const backlogDelta = result.projectedBacklog - baseline.projectedBacklog;

  const applyPreset = (preset: ScenarioPreset) => {
    setActivePreset(preset.id);
    setStaffCount(preset.staffCount);
    setSlaTargetHours(preset.slaTargetHours);
    setWeeklyIncoming(preset.weeklyIncoming);
    setAutoEscalateThreshold(preset.autoEscalateThreshold);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl font-bold tracking-tight" style={{ color: 'var(--sk-text)' }}>
            Simulator Dampak SLA
          </h1>
          <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
            Uji skenario kapasitas petugas dan target waktu tanggap terhadap antrean laporan kampus.
          </p>
        </div>

        {/* One-click scenario presets */}
        <div
          className="flex flex-wrap items-center gap-1 p-1 self-start md:self-auto"
          style={{
            backgroundColor: 'var(--sk-surface)',
            border: '1px solid var(--sk-border)',
            borderRadius: 'var(--sk-radius)',
          }}
          role="group"
          aria-label="Preset skenario simulasi"
        >
          {SCENARIO_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                aria-pressed={active}
                className="px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--sk-accent)' : 'transparent',
                  color: active ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
                  borderRadius: '4px',
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
        {/* Controls */}
        <section className="sk-card p-6 space-y-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--sk-text)' }} />
            <h2 className="text-base font-semibold" style={{ color: 'var(--sk-text)' }}>
              Parameter Simulasi
            </h2>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <label htmlFor="sim-staff" style={{ color: 'var(--sk-text-muted)' }}>
                Jumlah Petugas Aktif
              </label>
              <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--sk-accent)' }}>
                {staffCount} orang
              </span>
            </div>
            <input
              id="sim-staff"
              type="range"
              min={2}
              max={16}
              value={staffCount}
              onChange={(e) => {
                setActivePreset('custom');
                setStaffCount(Number(e.target.value));
              }}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--sk-accent)' }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <label htmlFor="sim-sla" style={{ color: 'var(--sk-text-muted)' }}>
                Target SLA Rata-rata
              </label>
              <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--sk-accent)' }}>
                {slaTargetHours} jam
              </span>
            </div>
            <input
              id="sim-sla"
              type="range"
              min={12}
              max={72}
              step={6}
              value={slaTargetHours}
              onChange={(e) => {
                setActivePreset('custom');
                setSlaTargetHours(Number(e.target.value));
              }}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--sk-accent)' }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <label htmlFor="sim-incoming" style={{ color: 'var(--sk-text-muted)' }}>
                Estimasi Tiket Masuk / Minggu
              </label>
              <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--sk-accent)' }}>
                {weeklyIncoming} tiket
              </span>
            </div>
            <input
              id="sim-incoming"
              type="range"
              min={2}
              max={24}
              value={weeklyIncoming}
              onChange={(e) => {
                setActivePreset('custom');
                setWeeklyIncoming(Number(e.target.value));
              }}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--sk-accent)' }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <label htmlFor="sim-esc" style={{ color: 'var(--sk-text-muted)' }}>
                Ambang Dukungan Eskalasi Otomatis
              </label>
              <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--sk-accent)' }}>
                {autoEscalateThreshold} dukungan
              </span>
            </div>
            <input
              id="sim-esc"
              type="range"
              min={10}
              max={60}
              step={5}
              value={autoEscalateThreshold}
              onChange={(e) => {
                setActivePreset('custom');
                setAutoEscalateThreshold(Number(e.target.value));
              }}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--sk-accent)' }}
            />
          </div>

          <button
            type="button"
            onClick={() => applyPreset(SCENARIO_PRESETS[0])}
            className="sk-btn-secondary w-full py-2 text-xs font-medium cursor-pointer"
          >
            Kembalikan ke Default
          </button>
        </section>

        {/* Results */}
        <section className="xl:col-span-2 space-y-6">
          <div
            className="sk-rule-y grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x"
            style={{ borderColor: 'var(--sk-border)' }}
          >
            <div className="px-4 py-5 text-center" style={{ borderColor: 'var(--sk-border)' }}>
              <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>Proyeksi Selesai</div>
              <div className="text-3xl font-serif font-bold tabular-nums mt-1.5" style={{ color: 'var(--sk-emerald)' }}>
                {result.projectedResolutionRate}%
              </div>
              {resolutionDelta !== 0 && (
                <div className="text-[11px] font-mono tabular-nums mt-1" style={{ color: resolutionDelta > 0 ? 'var(--sk-emerald)' : 'var(--sk-rose)' }}>
                  {resolutionDelta > 0 ? `+${resolutionDelta}%` : `${resolutionDelta}%`} vs normal
                </div>
              )}
            </div>
            <div className="px-4 py-5 text-center" style={{ borderColor: 'var(--sk-border)' }}>
              <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>Sisa Antrean (M6)</div>
              <div className="text-3xl font-serif font-bold tabular-nums mt-1.5" style={{ color: result.projectedBacklog > 6 ? 'var(--sk-rose)' : 'var(--sk-text)' }}>
                {result.projectedBacklog}
              </div>
              {backlogDelta !== 0 && (
                <div className="text-[11px] font-mono tabular-nums mt-1" style={{ color: backlogDelta < 0 ? 'var(--sk-emerald)' : 'var(--sk-rose)' }}>
                  {backlogDelta > 0 ? `+${backlogDelta}` : backlogDelta} tiket vs normal
                </div>
              )}
            </div>
            <div className="px-4 py-5 text-center" style={{ borderColor: 'var(--sk-border)' }}>
              <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>Rata-rata Respons</div>
              <div className="text-3xl font-serif font-bold tabular-nums mt-1.5" style={{ color: 'var(--sk-text)' }}>
                {result.projectedAvgResponseHours}j
              </div>
            </div>
            <div className="px-4 py-5 text-center" style={{ borderColor: 'var(--sk-border)' }}>
              <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>Indeks Layanan</div>
              <div className="text-3xl font-serif font-bold tabular-nums mt-1.5" style={{ color: 'var(--sk-text)' }}>
                {result.projectedHealthIndex}%
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--sk-text)' }}>
                Simulasi Antrean vs Penyelesaian (6 Minggu)
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--sk-text-muted)' }}>
                Berdasarkan kondisi aktual {tickets.filter((t) => t.status !== 'Selesai').length} tiket aktif saat ini.
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={result.series} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--sk-grid)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: 'var(--sk-text-muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--sk-border-strong)' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--sk-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--sk-surface)',
                      border: '1px solid var(--sk-border-strong)',
                      borderRadius: 'var(--sk-radius)',
                      color: 'var(--sk-text)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="linear"
                    dataKey="resolved"
                    name="Kumulatif Selesai"
                    stroke="var(--sk-emerald)"
                    fill="var(--sk-emerald-soft)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Area
                    type="linear"
                    dataKey="backlog"
                    name="Sisa Antrean"
                    stroke="var(--sk-rose)"
                    fill="var(--sk-rose-soft)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
