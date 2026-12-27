import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Inbox,
  PenLine,
  Send,
  Star,
  TrendingUp,
  Trophy,
  BarChart3,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Ticket, TicketCategory } from '../types';
import {
  computeDashboardMetrics,
  formatIndonesianDateTime,
  formatShortTimestamp,
  isTicketOverdue,
} from '../utils/analytics';

interface DashboardViewProps {
  tickets: Ticket[];
  onGoSubmit: () => void;
  onGoTickets: (filter?: { category?: TicketCategory | 'all'; keyword?: string }) => void;
  onSelectTicket: (ticket: Ticket) => void;
}

const COPILOT_SUGGESTIONS = [
  'Kategori terparah?',
  'Ringkas tiket darurat',
  'Rekomendasi minggu ini',
];

const SHORT_CATEGORY_LABEL: Record<string, string> = {
  Fasilitas: 'Fasilitas',
  Akademik: 'Akademik',
  'Parkir Kampus': 'Parkir',
  'Layanan Mahasiswa': 'Layanan',
  Kantin: 'Kantin',
  'Keamanan & IT': 'Keamanan',
};

function MiniSparkline({ color, values }: { color: string; values: number[] }) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(1, max - min);
  const w = 220;
  const h = 30;
  const points = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w;
      const y = h - 4 - ((v - min) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-7 overflow-visible"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function DashboardView({
  tickets,
  onGoSubmit,
  onGoTickets,
  onSelectTicket,
}: DashboardViewProps) {
  const [clock, setClock] = useState(() => new Date());
  const [question, setQuestion] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotAnswer, setCopilotAnswer] = useState<string | null>(null);
  const [copilotError, setCopilotError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const metrics = computeDashboardMetrics(tickets, clock.getTime());
  const latestTicket = tickets[0] ?? null;

  const summaryTopCats =
    metrics.topCategories.length >= 2
      ? `${metrics.topCategories[0].category} (${metrics.topCategories[0].pct}%) dan ${metrics.topCategories[1].category} (${metrics.topCategories[1].pct}%)`
      : metrics.topCategories.length === 1
      ? `${metrics.topCategories[0].category} (${metrics.topCategories[0].pct}%)`
      : 'belum ada kategori dominan';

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
          isOverdue: isTicketOverdue(t, clock.getTime()),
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

  const kpiCards = [
    {
      label: 'Total Aspirasi',
      value: metrics.total,
      icon: Inbox,
      iconColor: 'var(--sk-text-muted)',
      lineColor: 'var(--sk-accent)',
      spark: [Math.max(1, metrics.total - 6), Math.max(1, metrics.total - 5), Math.max(1, metrics.total - 3), Math.max(1, metrics.total - 2), Math.max(1, metrics.total - 1), metrics.total],
      delta: `${metrics.recent7Days} masuk 7 hari terakhir`,
      footerLeft: 'Semua kategori',
      footerRight: `${metrics.inProgress} aktif`,
      footerColor: 'var(--sk-accent)',
      valueColor: 'var(--sk-text)',
    },
    {
      label: 'Dalam Proses',
      value: metrics.inProgress,
      icon: Clock,
      iconColor: 'var(--sk-accent)',
      lineColor: 'var(--sk-accent)',
      spark: [2, 3, 4, 3, metrics.inProgress + 1, metrics.inProgress],
      delta: `${metrics.overdueCount} melewati batas SLA`,
      footerLeft: 'Menunggu penyelesaian',
      footerRight: `${metrics.total > 0 ? Math.round((metrics.inProgress / metrics.total) * 100) : 0}%`,
      footerColor: 'var(--sk-accent)',
      valueColor: 'var(--sk-text)',
    },
    {
      label: 'Terselesaikan',
      value: metrics.resolved,
      icon: CheckCircle2,
      iconColor: 'var(--sk-emerald)',
      lineColor: 'var(--sk-accent)',
      spark: [0, 1, 1, 2, Math.max(0, metrics.resolved - 1), metrics.resolved],
      delta: metrics.avgRating !== null ? `Kepuasan rata-rata ${metrics.avgRating}/5` : 'Belum ada rating',
      footerLeft: 'Status selesai',
      footerRight: `${metrics.resolutionRate}%`,
      footerColor: 'var(--sk-emerald)',
      valueColor: 'var(--sk-text)',
    },
    {
      label: 'Prioritas Darurat',
      value: metrics.emergencyOpen,
      icon: AlertTriangle,
      iconColor: 'var(--sk-rose)',
      lineColor: 'var(--sk-accent)',
      spark: [0, 1, 1, 2, metrics.emergencyOpen, metrics.emergencyOpen],
      delta: `${metrics.overdueCount} perlu tindak segera`,
      footerLeft: 'Perlu atensi segera',
      footerRight: `${metrics.total > 0 ? Math.round((metrics.emergencyOpen / metrics.total) * 100) : 0}%`,
      footerColor: 'var(--sk-rose)',
      valueColor: 'var(--sk-rose)',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Hero control card */}
      <section
        className="sk-card p-5 sm:p-6 lg:p-7"
        aria-label="Ringkasan pusat kendali"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              <span className="font-medium" style={{ color: 'var(--sk-text)' }}>
                Sistem Terpadu
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatIndonesianDateTime(clock)}</span>
            </div>

            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight flex flex-wrap items-center gap-x-2.5 gap-y-2 leading-tight"
              style={{ color: 'var(--sk-text)', textWrap: 'balance' }}
            >
              <span>Pusat Kendali</span>
              <span
                className="font-serif italic font-bold px-3 py-0.5 leading-[1.12] rounded-sm"
                style={{
                  backgroundColor: 'var(--sk-accent)',
                  color: 'var(--sk-accent-ink)',
                }}
              >
                SuaraKampus
              </span>
            </h2>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--sk-text-muted)' }}>
              Saat ini ada <span className="font-semibold tabular-nums" style={{ color: 'var(--sk-text)' }}>{metrics.inProgress} tiket aktif</span>, dengan keluhan terbanyak pada {summaryTopCats}. Unit kampus telah menyelesaikan{' '}
              <span className="font-semibold tabular-nums" style={{ color: 'var(--sk-text)' }}>
                {metrics.resolved} dari {metrics.total} tiket ({metrics.resolutionRate}%)
              </span>
              , dan {metrics.emergencyOpen} laporan darurat masih terbuka.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onGoSubmit}
              className="sk-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <PenLine className="w-4 h-4" />
              <span>Buat Aspirasi</span>
            </button>
            <button
              type="button"
              onClick={() => onGoTickets({ category: 'all' })}
              className="sk-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Lihat Semua Tiket</span>
            </button>
          </div>
        </div>
      </section>

      {/* Latest ticket ticker strip */}
      {latestTicket && (
        <button
          type="button"
          onClick={() => onSelectTicket(latestTicket)}
          className="sk-card w-full px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-0.5 min-w-0 text-xs sm:text-sm">
            <Activity className="w-4 h-4 shrink-0" style={{ color: 'var(--sk-accent)' }} />
            <span className="font-semibold shrink-0 whitespace-nowrap" style={{ color: 'var(--sk-accent)' }}>
              Tiket terbaru
            </span>
            <span className="font-mono shrink-0" style={{ color: 'var(--sk-text-muted)' }}>
              {latestTicket.ticketCode}
            </span>
            <span aria-hidden="true" className="hidden sm:inline" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
            <span className="w-full sm:w-auto truncate" style={{ color: 'var(--sk-text)' }}>
              {latestTicket.title}
            </span>
          </div>
          <span className="text-[11px] sm:text-xs font-mono tabular-nums shrink-0 whitespace-nowrap" style={{ color: 'var(--sk-text-subtle)' }}>
            {formatShortTimestamp(latestTicket.createdAt)}
          </span>
        </button>
      )}

      {/* 4-column KPI row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Indikator kinerja utama">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="sk-card p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium" style={{ color: 'var(--sk-text-muted)' }}>
                    {card.label}
                  </div>
                  <div
                    className="text-3xl font-bold font-mono tabular-nums mt-1.5"
                    style={{ color: card.valueColor }}
                  >
                    {card.value}
                  </div>
                </div>
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--sk-surface-elevated)',
                    border: '1px solid var(--sk-border)',
                    color: card.iconColor,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="pt-1">
                <MiniSparkline color={card.lineColor} values={card.spark} />
              </div>

              <div className="space-y-1">
                <div className="text-[11px]" style={{ color: 'var(--sk-text-subtle)' }}>
                  {card.delta}
                </div>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span style={{ color: 'var(--sk-text-muted)' }}>{card.footerLeft}</span>
                  <span className="font-mono tabular-nums" style={{ color: card.footerColor }}>
                    {card.footerRight}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Row 1: Category bar chart + Status donut */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sk-card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-serif font-semibold" style={{ color: 'var(--sk-text)' }}>
              Distribusi per Kategori
            </h3>
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
              {metrics.total} tiket
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.categoryDistribution}
                margin={{ top: 8, right: 8, left: -20, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--sk-grid)" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: 'var(--sk-text-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--sk-border)' }}
                  tickLine={false}
                  interval={0}
                  tickFormatter={(v: string) => SHORT_CATEGORY_LABEL[v] ?? v}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--sk-text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--sk-accent-soft)' }}
                  contentStyle={{
                    backgroundColor: 'var(--sk-surface-elevated)',
                    border: '1px solid var(--sk-border)',
                    borderRadius: '8px',
                    color: 'var(--sk-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="total"
                  name="Total Tiket"
                  fill="var(--sk-accent)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sk-card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-serif font-semibold" style={{ color: 'var(--sk-text)' }}>
              Proporsi Status Penanganan
            </h3>
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--sk-emerald)' }}>
              {metrics.resolutionRate}% selesai
            </span>
          </div>
          <div className="h-64 w-full grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
            <div className="sm:col-span-3 h-56 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.statusDistribution.filter((s) => s.count > 0)}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={2}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {metrics.statusDistribution
                      .filter((s) => s.count > 0)
                      .map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--sk-surface-elevated)',
                      border: '1px solid var(--sk-border)',
                      borderRadius: '8px',
                      color: 'var(--sk-text)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold font-mono tabular-nums" style={{ color: 'var(--sk-text)' }}>
                  {metrics.total}
                </span>
                <span className="text-[11px]" style={{ color: 'var(--sk-text-muted)' }}>
                  Total Tiket
                </span>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-2.5">
              {metrics.statusDistribution.map((item) => {
                const pct = metrics.total > 0 ? Math.round((item.count / metrics.total) * 100) : 0;
                return (
                  <div key={item.status} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate" style={{ color: 'var(--sk-text)' }}>
                        {item.status}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums shrink-0" style={{ color: 'var(--sk-text-muted)' }}>
                      {item.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Top 3 Critical Priorities + Service Health Index */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sk-card p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
              Top 3 Prioritas Kritis
            </h3>
          </div>

          {metrics.topCritical.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              Semua laporan telah terselesaikan. Tidak ada antrean kritis.
            </div>
          ) : (
            <div className="space-y-2.5">
              {metrics.topCritical.map(({ ticket, score, overdue }) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelectTicket(ticket)}
                  className="w-full text-left p-3.5 rounded-lg transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--sk-surface-elevated)',
                    border: '1px solid var(--sk-border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-medium leading-snug" style={{ color: 'var(--sk-text)' }}>
                      <span className="font-mono font-bold tabular-nums mr-1.5" style={{ color: 'var(--sk-accent)' }}>
                        {score}
                      </span>
                      <span aria-hidden="true" className="mr-1.5" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                      {ticket.title}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs">
                    <span style={{ color: overdue ? 'var(--sk-rose)' : 'var(--sk-emerald)' }}>
                      {overdue ? 'Lewat SLA / Eskalasi' : 'Dalam target SLA'}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                    <span style={{ color: 'var(--sk-text-muted)' }}>{ticket.category}</span>
                    <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                    <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                      {ticket.supportCount} dukungan
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sk-card p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
              <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
                Indeks Kesehatan Layanan
              </h3>
            </div>

            <div className="flex items-baseline gap-3">
              <span
                className="text-5xl font-serif font-bold tabular-nums"
                style={{ color: 'var(--sk-text)' }}
              >
                {metrics.serviceHealthIndex}%
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--sk-text-muted)' }}>
                {metrics.serviceHealthIndex >= 75
                  ? 'Performa Baik'
                  : metrics.serviceHealthIndex >= 45
                  ? 'Perlu Perhatian'
                  : 'Butuh Eskalasi'}
              </span>
            </div>

            <div
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
              style={{ color: 'var(--sk-text-muted)' }}
            >
              <span>
                Lewat SLA:{' '}
                <strong className="font-mono tabular-nums" style={{ color: 'var(--sk-rose)' }}>
                  {metrics.overdueCount}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                Kepuasan:{' '}
                <strong className="font-mono tabular-nums" style={{ color: 'var(--sk-text)' }}>
                  {metrics.avgRating !== null ? `${metrics.avgRating}` : '—'}
                </strong>
                <Star className="w-3.5 h-3.5" style={{ color: 'var(--sk-accent)' }} />
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div
              className="w-full h-2.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--sk-bg)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${metrics.serviceHealthIndex}%`,
                  backgroundColor:
                    metrics.serviceHealthIndex >= 75
                      ? 'var(--sk-emerald)'
                      : metrics.serviceHealthIndex >= 45
                      ? 'var(--sk-accent)'
                      : 'var(--sk-rose)',
                }}
              />
            </div>
            <div className="flex justify-between text-[11px]" style={{ color: 'var(--sk-text-subtle)' }}>
              <span>Rasio penyelesaian {metrics.resolutionRate}%</span>
              <span>Target ideal &ge; 80%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: AI Co-Pilot + 3-Month Trend Forecast */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sk-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
              SuaraKampus AI Co-Pilot
            </h3>
          </div>
          <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
            Tanyakan soal tren, kategori paling banyak dikeluhkan, atau tiket darurat.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askCopilot(question);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Kategori terparah?"
              aria-label="Pertanyaan untuk AI Co-Pilot"
              className="sk-input flex-1 px-3 py-2 text-sm min-w-0"
            />
            <button
              type="submit"
              disabled={copilotLoading || !question.trim()}
              className="sk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{copilotLoading ? 'Analisis...' : 'Tanya'}</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {COPILOT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void askCopilot(s)}
                disabled={copilotLoading}
                className="sk-btn-secondary text-xs px-2.5 py-1 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>

          {copilotError && (
            <div
              className="p-3 rounded-lg text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--sk-rose-soft)',
                color: 'var(--sk-rose)',
              }}
              role="alert"
            >
              {copilotError}
            </div>
          )}

          {copilotAnswer && (
            <div
              className="p-3.5 rounded-lg text-xs leading-relaxed whitespace-pre-wrap"
              style={{
                backgroundColor: 'var(--sk-bg)',
                border: '1px solid var(--sk-border)',
                color: 'var(--sk-text)',
              }}
            >
              {copilotAnswer}
            </div>
          )}
        </div>

        <div className="sk-card p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
              <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
                Prediksi Tren 3 Bulan
              </h3>
            </div>
            <span className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              Perkiraan total tiket
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={metrics.trendForecast}
                margin={{ top: 10, right: 16, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--sk-grid)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--sk-text-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--sk-border)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--sk-text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--sk-surface-elevated)',
                    border: '1px solid var(--sk-border)',
                    borderRadius: '8px',
                    color: 'var(--sk-text)',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="projectedTotal"
                  name="Perkiraan total tiket"
                  stroke="var(--sk-accent)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--sk-accent)' }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Row 4: Top Keywords + Category Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-6">
        <div className="sk-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
              Kata Kunci Terpopuler
            </h3>
          </div>
          {metrics.topKeywords.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              Belum ada kata kunci terekam.
            </p>
          ) : (
            <div className="flex flex-wrap gap-x-5 gap-y-2.5 pt-1">
              {metrics.topKeywords.map((kw) => (
                <button
                  key={kw.word}
                  type="button"
                  onClick={() => onGoTickets({ keyword: kw.word })}
                  className="text-left transition-opacity hover:opacity-80 cursor-pointer"
                >
                  <span
                    className="font-medium"
                    style={{
                      fontSize: `${Math.min(18, 12 + kw.count * 2)}px`,
                      color: 'var(--sk-text)',
                    }}
                  >
                    {kw.word}
                  </span>{' '}
                  <span
                    className="text-xs font-mono tabular-nums"
                    style={{ color: 'var(--sk-text-muted)' }}
                  >
                    {kw.count}×
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sk-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
              Kesimpulan Kategori
            </h3>
          </div>
          <div className="space-y-2">
            {metrics.categoryDistribution.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() => onGoTickets({ category: cat.category })}
                className="w-full flex flex-wrap items-center justify-between gap-2 text-xs py-1 text-left transition-opacity hover:opacity-80 cursor-pointer"
              >
                <span className="font-semibold" style={{ color: 'var(--sk-text)' }}>
                  {cat.category}
                </span>
                <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                  {cat.total} tiket · {cat.active} aktif · {cat.supports} dukungan
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
