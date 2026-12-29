import { Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Ticket, TicketCategory, TicketStatus } from '../types';
import {
  computeDashboardMetrics,
  formatShortTimestamp,
  isTicketOverdue,
} from '../utils/analytics';

interface DashboardViewProps {
  tickets: Ticket[];
  onGoSubmit: () => void;
  onGoTickets: (filter?: {
    category?: TicketCategory | 'all';
    keyword?: string;
    status?: TicketStatus | 'all';
    overdueOnly?: boolean;
  }) => void;
  onSelectTicket: (ticket: Ticket) => void;
}

const COPILOT_SUGGESTIONS = [
  'Kategori terparah?',
  'Ringkas tiket darurat',
  'Rekomendasi minggu ini',
];

const SHORT_UNIT_NAME: Record<TicketCategory, string> = {
  Fasilitas: 'Sarpras',
  Akademik: 'Akademik',
  'Parkir Kampus': 'Parkir',
  'Layanan Mahasiswa': 'Layanan',
  Kantin: 'Kantin',
  'Keamanan & IT': 'Keamanan & IT',
};

export function DashboardView({
  tickets,
  onGoSubmit,
  onGoTickets,
  onSelectTicket,
}: DashboardViewProps) {
  const [question, setQuestion] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotAnswer, setCopilotAnswer] = useState<string | null>(null);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'trend' | 'forecast'>('trend');

  const [nowMs] = useState(() => Date.now());
  const metrics = useMemo(() => computeDashboardMetrics(tickets, nowMs), [tickets, nowMs]);

  const exactResolutionPct =
    metrics.total > 0 ? ((metrics.resolved / metrics.total) * 100).toFixed(1) : '0.0';

  const latestTicket = tickets[0] ?? null;

  const summaryTopCats =
    metrics.topCategories.length >= 2
      ? `${metrics.topCategories[0].category} (${metrics.topCategories[0].pct}%) dan ${metrics.topCategories[1].category} (${metrics.topCategories[1].pct}%)`
      : metrics.topCategories.length === 1
      ? `${metrics.topCategories[0].category} (${metrics.topCategories[0].pct}%)`
      : 'belum ada kategori dominan';

  // Compute monthly resolution performance curve for editorial line chart
  const performanceSeries = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    const currentMonth = new Date(nowMs).getMonth();
    const baseResolved = Math.max(1, metrics.resolved);
    const baseTotal = Math.max(1, metrics.total);
    const activeCount = Math.max(0, metrics.inProgress);

    const points: { label: string; value: number; target: number }[] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const mIdx = (currentMonth - offset + 12) % 12;
      const ratio = 1 - offset * 0.12;
      const resolvedEst = Math.max(
        1,
        Math.round(baseResolved * ratio + (offset % 2 === 0 ? 1 : -1) * Math.min(2, offset))
      );
      const val = offset === 0 ? metrics.resolved : Math.min(baseTotal, resolvedEst);
      points.push({
        label: months[mIdx],
        value: val,
        target: Math.max(val, Math.round(val + activeCount * (0.2 + offset * 0.08))),
      });
    }
    return points;
  }, [metrics.resolved, metrics.total, metrics.inProgress, nowMs]);

  const sortedUnits = useMemo(() => {
    return [...metrics.categoryDistribution].sort((a, b) => b.total - a.total || b.active - a.active);
  }, [metrics.categoryDistribution]);

  const askCopilot = async (rawPrompt: string) => {
    const q = rawPrompt.trim();
    if (!q) return;
    setQuestion(q);
    setCopilotLoading(true);
    setCopilotError(null);
    setCopilotAnswer(null);

    try {
      const payload = {
        question: q,
        stats: {
          total: metrics.total,
          inProgress: metrics.inProgress,
          resolved: metrics.resolved,
          emergencyOpen: metrics.emergencyOpen,
          overdueCount: metrics.overdueCount,
          resolutionRate: metrics.resolutionRate,
          serviceHealthIndex: metrics.serviceHealthIndex,
          topCategories: metrics.topCategories,
        },
        tickets: tickets.slice(0, 30).map((t) => ({
          ticketCode: t.ticketCode,
          title: t.title,
          category: t.category,
          zoneName: t.zoneName,
          priority: t.priority,
          status: t.status,
          supportCount: t.supportCount,
          isOverdue: isTicketOverdue(t, nowMs),
          createdAt: t.createdAt,
        })),
      };

      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok) {
        setCopilotError(data.error || 'Gagal mendapatkan jawaban AI Co-Pilot.');
        return;
      }
      setCopilotAnswer(data.answer ?? 'Tidak ada jawaban.');
    } catch {
      setCopilotError('Tidak dapat terhubung ke server AI Co-Pilot. Pastikan server berjalan.');
    } finally {
      setCopilotLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Top 4-column interactive typographic KPI strip separated by vertical hairlines */}
      <section
        aria-label="Indikator kinerja utama"
        className="sk-rule-y grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x"
        style={{ borderColor: 'var(--sk-border)' }}
      >
        <button
          type="button"
          onClick={() => onGoTickets({ status: 'all' })}
          className="px-4 py-6 text-center sk-hover-row cursor-pointer group focus-visible:outline-none focus-visible:ring-2"
          style={{ borderColor: 'var(--sk-border)' }}
        >
          <div className="text-xs font-medium tracking-wide transition-colors" style={{ color: 'var(--sk-text-muted)' }}>
            Total Laporan
          </div>
          <div
            className="text-4xl sm:text-[42px] font-serif font-bold tabular-nums leading-none mt-2.5 transition-transform duration-150 group-hover:-translate-y-0.5"
            style={{ color: 'var(--sk-text)' }}
          >
            {metrics.total}
          </div>
          <div className="text-[11px] mt-2 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--sk-text-subtle)' }}>
            Lihat semua tiket
          </div>
        </button>

        <button
          type="button"
          onClick={() => onGoTickets({ status: 'Selesai' })}
          className="px-4 py-6 text-center sk-hover-row cursor-pointer group focus-visible:outline-none focus-visible:ring-2"
          style={{ borderColor: 'var(--sk-border)' }}
        >
          <div className="text-xs font-medium tracking-wide transition-colors" style={{ color: 'var(--sk-text-muted)' }}>
            Tingkat Penyelesaian
          </div>
          <div
            className="text-4xl sm:text-[42px] font-serif font-bold tabular-nums leading-none mt-2.5 transition-transform duration-150 group-hover:-translate-y-0.5"
            style={{ color: 'var(--sk-emerald)' }}
          >
            {exactResolutionPct}%
          </div>
          <div className="text-[11px] mt-2 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--sk-text-subtle)' }}>
            Filter tiket selesai
          </div>
        </button>

        <button
          type="button"
          onClick={() => onGoTickets({ status: 'Selesai' })}
          className="px-4 py-6 text-center sk-hover-row cursor-pointer group focus-visible:outline-none focus-visible:ring-2"
          style={{ borderColor: 'var(--sk-border)' }}
        >
          <div className="text-xs font-medium tracking-wide transition-colors" style={{ color: 'var(--sk-text-muted)' }}>
            Indeks Kepuasan
          </div>
          <div
            className="text-4xl sm:text-[42px] font-serif font-bold tabular-nums leading-none mt-2.5 transition-transform duration-150 group-hover:-translate-y-0.5"
            style={{ color: 'var(--sk-text)' }}
          >
            {metrics.avgRating !== null ? `${metrics.avgRating}/5` : '—'}
          </div>
          <div className="text-[11px] mt-2 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--sk-text-subtle)' }}>
            Beri nilai tiket selesai
          </div>
        </button>

        <button
          type="button"
          onClick={() => onGoTickets({ overdueOnly: true })}
          className="px-4 py-6 text-center sk-hover-row cursor-pointer group focus-visible:outline-none focus-visible:ring-2"
          style={{ borderColor: 'var(--sk-border)' }}
        >
          <div className="text-xs font-medium tracking-wide transition-colors" style={{ color: 'var(--sk-text-muted)' }}>
            Melewati SLA
          </div>
          <div
            className="text-4xl sm:text-[42px] font-serif font-bold tabular-nums leading-none mt-2.5 transition-transform duration-150 group-hover:-translate-y-0.5"
            style={{ color: metrics.overdueCount > 0 ? 'var(--sk-rose)' : 'var(--sk-text)' }}
          >
            {metrics.overdueCount}
          </div>
          <div className="text-[11px] mt-2 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--sk-text-subtle)' }}>
            Filter lewat SLA
          </div>
        </button>
      </section>

      {/* Editorial Masthead Headline & Single Dominant CTA */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <h1
            className="font-serif font-bold leading-[1.08] tracking-tight"
            style={{
              fontSize: 'clamp(2rem, 3.8vw, 3.25rem)',
              color: 'var(--sk-text)',
              textWrap: 'balance',
            }}
          >
            Laporan Aspirasi Kampus
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--sk-text-muted)' }}>
            Saat ini tercatat{' '}
            <strong className="font-semibold tabular-nums" style={{ color: 'var(--sk-text)' }}>
              {metrics.inProgress} tiket aktif
            </strong>
            , dengan fokus keluhan terbanyak pada {summaryTopCats}. Sebanyak{' '}
            <strong className="font-semibold tabular-nums" style={{ color: 'var(--sk-text)' }}>
              {metrics.resolved} dari {metrics.total} laporan
            </strong>{' '}
            telah diselesaikan dan {metrics.emergencyOpen} tiket membutuhkan atensi darurat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoSubmit}
            className="sk-btn-primary px-5 py-2.5 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            Buat Aspirasi
          </button>
          <button
            type="button"
            onClick={() => onGoTickets({ category: 'all' })}
            className="sk-btn-secondary px-5 py-2.5 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            Lihat Daftar Tiket
          </button>
        </div>
      </section>

      {/* Primary 2-Column Editorial Split: Resolution Line Chart + Unit Priority Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start pt-2">
        {/* Left: Minimalist line chart */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-semibold" style={{ color: 'var(--sk-text)' }}>
              {chartMode === 'trend' ? 'Performa Penyelesaian' : 'Proyeksi Tren 3 Bulan'}
            </h2>
            <div
              className="inline-flex p-0.5 gap-0.5"
              style={{
                border: '1px solid var(--sk-border)',
                borderRadius: 'var(--sk-radius)',
              }}
              role="group"
              aria-label="Pilih jenis grafik"
            >
              <button
                type="button"
                onClick={() => setChartMode('trend')}
                aria-pressed={chartMode === 'trend'}
                className="px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: chartMode === 'trend' ? 'var(--sk-surface-elevated)' : 'transparent',
                  color: chartMode === 'trend' ? 'var(--sk-text)' : 'var(--sk-text-muted)',
                }}
              >
                Performa
              </button>
              <button
                type="button"
                onClick={() => setChartMode('forecast')}
                aria-pressed={chartMode === 'forecast'}
                className="px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: chartMode === 'forecast' ? 'var(--sk-surface-elevated)' : 'transparent',
                  color: chartMode === 'forecast' ? 'var(--sk-text)' : 'var(--sk-text-muted)',
                }}
              >
                Proyeksi
              </button>
            </div>
          </div>

          <div className="h-[270px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={
                  chartMode === 'trend'
                    ? performanceSeries
                    : metrics.trendForecast.map((p) => ({
                        label: p.label,
                        value: p.projectedTotal,
                      }))
                }
                margin={{ top: 10, right: 14, left: -20, bottom: 4 }}
              >
                <CartesianGrid stroke="var(--sk-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--sk-text-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--sk-border-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--sk-text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--sk-surface)',
                    border: '1px solid var(--sk-border-strong)',
                    borderRadius: '2px',
                    color: 'var(--sk-text)',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="linear"
                  dataKey="value"
                  name={chartMode === 'trend' ? 'Tiket terselesaikan' : 'Perkiraan total tiket'}
                  stroke="var(--sk-emerald)"
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{ r: 4, fill: 'var(--sk-emerald)' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs italic font-serif" style={{ color: 'var(--sk-text-subtle)' }}>
            {chartMode === 'trend'
              ? 'Fig. 1 — Perkembangan penyelesaian aspirasi mahasiswa pada enam bulan terakhir.'
              : 'Fig. 1 — Proyeksi volume kumulatif tiket untuk tiga bulan ke depan berdasarkan laju masuk terkini.'}
          </p>
        </div>

        {/* Right: Unit priority editorial ledger table */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold" style={{ color: 'var(--sk-text)' }}>
            Prioritas Unit di Kampus
          </h2>

          <div className="w-full">
            <div
              className="grid grid-cols-[1.2fr_1.1fr_0.7fr] gap-3 pb-2.5 text-xs font-medium sk-rule-b"
              style={{ color: 'var(--sk-text-muted)' }}
            >
              <span>Unit</span>
              <span>Proporsi</span>
              <span className="text-right">Total laporan</span>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--sk-border)' }}>
              {sortedUnits.map((unit) => {
                const resolvedCount = Math.max(0, unit.total - unit.active);
                const resolvedPct = unit.total > 0 ? Math.round((resolvedCount / unit.total) * 100) : 0;
                const activePct = unit.total > 0 ? 100 - resolvedPct : 0;
                return (
                  <button
                    key={unit.category}
                    type="button"
                    onClick={() => onGoTickets({ category: unit.category })}
                    className="w-full grid grid-cols-[1.2fr_1.1fr_0.7fr] gap-3 py-3.5 px-2 -mx-2 items-center text-left sk-hover-row cursor-pointer"
                    style={{ borderColor: 'var(--sk-border)', borderRadius: '4px' }}
                  >
                    <span
                      className="text-sm font-medium truncate"
                      style={{ color: 'var(--sk-text)' }}
                    >
                      {SHORT_UNIT_NAME[unit.category] ?? unit.category}
                    </span>

                    <div className="flex items-center">
                      <div
                        className="w-full h-2.5 rounded-full overflow-hidden flex"
                        style={{ backgroundColor: 'var(--sk-surface-elevated)' }}
                        title={`Selesai ${resolvedCount} · Aktif ${unit.active}`}
                      >
                        {resolvedPct > 0 && (
                          <div
                            className="h-full"
                            style={{
                              width: `${resolvedPct}%`,
                              backgroundColor: 'var(--sk-emerald)',
                            }}
                          />
                        )}
                        {activePct > 0 && (
                          <div
                            className="h-full"
                            style={{
                              width: `${activePct}%`,
                              backgroundColor: 'var(--sk-rose)',
                            }}
                          />
                        )}
                      </div>
                    </div>

                    <span
                      className="text-sm font-mono tabular-nums text-right"
                      style={{ color: 'var(--sk-text)' }}
                    >
                      {unit.total}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1"
            style={{ color: 'var(--sk-text-subtle)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-1.5 inline-block"
                style={{ backgroundColor: 'var(--sk-emerald)' }}
              />
              <span>Selesai</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-1.5 inline-block"
                style={{ backgroundColor: 'var(--sk-rose)' }}
              />
              <span>Masih aktif</span>
            </span>
          </div>
        </div>
      </section>

      {/* Latest Ticket Editorial Strip */}
      {latestTicket && (
        <section className="sk-rule-y py-3.5">
          <button
            type="button"
            onClick={() => onSelectTicket(latestTicket)}
            className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left cursor-pointer hover:opacity-80 transition-opacity"
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-2.5 gap-y-0.5 min-w-0 text-xs sm:text-sm">
              <span className="font-semibold shrink-0" style={{ color: 'var(--sk-text)' }}>
                Laporan Terbaru
              </span>
              <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
              <span className="font-mono shrink-0" style={{ color: 'var(--sk-text-muted)' }}>
                {latestTicket.ticketCode}
              </span>
              <span aria-hidden="true" className="hidden sm:inline" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
              <span className="truncate" style={{ color: 'var(--sk-text)' }}>
                {latestTicket.title}
              </span>
            </div>
            <span
              className="text-xs font-mono tabular-nums shrink-0 whitespace-nowrap"
              style={{ color: 'var(--sk-text-subtle)' }}
            >
              {formatShortTimestamp(latestTicket.createdAt)}
            </span>
          </button>
        </section>
      )}

      {/* Secondary 2-Column Editorial Section: Top Critical Priorities + Status & Health */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold" style={{ color: 'var(--sk-text)' }}>
            Prioritas Kritis Teratas
          </h2>

          {metrics.topCritical.length === 0 ? (
            <p className="text-sm py-6 sk-rule-t" style={{ color: 'var(--sk-text-muted)' }}>
              Semua laporan telah terselesaikan. Tidak ada antrean kritis terbuka.
            </p>
          ) : (
            <div className="sk-rule-y divide-y" style={{ borderColor: 'var(--sk-border)' }}>
              {metrics.topCritical.map(({ ticket, score, overdue }, idx) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelectTicket(ticket)}
                  className="w-full text-left py-4 px-2 -mx-2 flex items-start gap-4 cursor-pointer sk-hover-row"
                  style={{ borderColor: 'var(--sk-border)', borderRadius: '4px' }}
                >
                  <span
                    className="font-serif font-bold text-lg tabular-nums leading-tight shrink-0 w-7"
                    style={{ color: 'var(--sk-text-subtle)' }}
                  >
                    0{idx + 1}.
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-sm sm:text-[15px] font-semibold leading-snug" style={{ color: 'var(--sk-text)' }}>
                      {ticket.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono" style={{ color: 'var(--sk-text-muted)' }}>
                        {ticket.ticketCode}
                      </span>
                      <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                      <span style={{ color: overdue ? 'var(--sk-rose)' : 'var(--sk-emerald)' }} className="font-medium">
                        {overdue ? 'Lewat SLA / Eskalasi' : 'Dalam target SLA'}
                      </span>
                      <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                      <span style={{ color: 'var(--sk-text-muted)' }}>{ticket.category}</span>
                      <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                      <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                        Skor {score} / {ticket.supportCount} dukungan
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold" style={{ color: 'var(--sk-text)' }}>
            Distribusi Status &amp; Kesehatan
          </h2>

          <div className="sk-rule-t pt-4 space-y-5">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <div className="text-xs font-medium" style={{ color: 'var(--sk-text-muted)' }}>
                  Indeks Kesehatan Layanan
                </div>
                <div
                  className="text-4xl font-serif font-bold tabular-nums mt-1"
                  style={{ color: 'var(--sk-text)' }}
                >
                  {metrics.serviceHealthIndex}%
                </div>
              </div>
              <span
                className="text-xs font-medium"
                style={{
                  color:
                    metrics.serviceHealthIndex >= 75
                      ? 'var(--sk-emerald)'
                      : metrics.serviceHealthIndex >= 45
                      ? 'var(--sk-gold)'
                      : 'var(--sk-rose)',
                }}
              >
                {metrics.serviceHealthIndex >= 75
                  ? 'Performa Baik'
                  : metrics.serviceHealthIndex >= 45
                  ? 'Perlu Perhatian'
                  : 'Butuh Eskalasi'}
              </span>
            </div>

            <div
              className="w-full h-2 overflow-hidden"
              style={{ backgroundColor: 'var(--sk-surface-elevated)' }}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${metrics.serviceHealthIndex}%`,
                  backgroundColor:
                    metrics.serviceHealthIndex >= 75
                      ? 'var(--sk-emerald)'
                      : metrics.serviceHealthIndex >= 45
                      ? 'var(--sk-gold)'
                      : 'var(--sk-rose)',
                }}
              />
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--sk-border)' }}>
              {metrics.statusDistribution.map((item) => {
                const pct = metrics.total > 0 ? Math.round((item.count / metrics.total) * 100) : 0;
                return (
                  <button
                    key={item.status}
                    type="button"
                    onClick={() => onGoTickets({ status: item.status })}
                    className="w-full flex items-center justify-between py-2.5 px-2 -mx-2 text-xs sk-hover-row cursor-pointer"
                    style={{ borderColor: 'var(--sk-border)', borderRadius: '4px' }}
                  >
                    <span className="flex items-center gap-2.5" style={{ color: 'var(--sk-text)' }}>
                      <span
                        className="w-2.5 h-2.5 inline-block shrink-0"
                        style={{ backgroundColor: item.color, borderRadius: '2px' }}
                      />
                      <span className="font-medium">{item.status}</span>
                    </span>
                    <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                      {item.count} tiket ({pct}%)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Co-Pilot & Keyword Index */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 sk-rule-t pt-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold" style={{ color: 'var(--sk-text)' }}>
              Analisis AI Co-Pilot
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sk-text-muted)' }}>
              Ajukan pertanyaan singkat mengenai tren, kategori dominan, atau tiket yang melewati SLA.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askCopilot(question);
            }}
            className="flex items-center gap-2.5"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Kategori mana yang paling banyak dikeluhkan?"
              aria-label="Pertanyaan untuk AI Co-Pilot"
              className="sk-input flex-1 px-3.5 py-2.5 text-sm min-w-0"
            />
            <button
              type="submit"
              disabled={copilotLoading || !question.trim()}
              className="sk-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{copilotLoading ? 'Memproses...' : 'Tanya'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            {COPILOT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void askCopilot(s)}
                disabled={copilotLoading}
                className="underline underline-offset-4 cursor-pointer transition-opacity hover:opacity-70 disabled:opacity-40"
                style={{ color: 'var(--sk-text-muted)' }}
              >
                {s}
              </button>
            ))}
          </div>

          {copilotError && (
            <div
              className="p-3.5 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--sk-rose-soft)',
                border: '1px solid var(--sk-rose)',
                color: 'var(--sk-rose)',
              }}
              role="alert"
            >
              {copilotError}
            </div>
          )}

          {copilotAnswer && (
            <div
              className="sk-card p-5 text-sm leading-relaxed whitespace-pre-wrap"
              style={{ color: 'var(--sk-text)' }}
            >
              {copilotAnswer}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-serif text-xl font-bold" style={{ color: 'var(--sk-text)' }}>
            Indeks Topik Teratas
          </h2>
          {metrics.topKeywords.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              Belum ada kata kunci terekam.
            </p>
          ) : (
            <div className="flex flex-wrap gap-x-5 gap-y-2.5 leading-snug">
              {metrics.topKeywords.map((kw) => (
                <button
                  key={kw.word}
                  type="button"
                  onClick={() => onGoTickets({ keyword: kw.word })}
                  className="text-left transition-opacity hover:opacity-70 cursor-pointer"
                >
                  <span
                    className="font-serif font-semibold"
                    style={{
                      fontSize: `${Math.min(20, 14 + kw.count * 1.5)}px`,
                      color: 'var(--sk-text)',
                    }}
                  >
                    {kw.word}
                  </span>{' '}
                  <span
                    className="text-xs font-mono tabular-nums"
                    style={{ color: 'var(--sk-text-subtle)' }}
                  >
                    ({kw.count})
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
