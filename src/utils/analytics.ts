import {
  CATEGORY_SLA_HOURS,
  PRIORITY_SLA_MULTIPLIER,
  TICKET_CATEGORIES,
} from '../data/seed';
import type { Ticket, TicketCategory, TicketPriority, TicketStatus } from '../types';

const INDONESIAN_STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dengan', 'ini', 'itu',
  'saat', 'agar', 'karena', 'atau', 'tidak', 'belum', 'sudah', 'akan', 'ada',
  'lebih', 'sangat', 'juga', 'bisa', 'oleh', 'sehingga', 'masih', 'kami', 'saya',
  'anda', 'kita', 'para', 'beberapa', 'setiap', 'tersebut', 'telah', 'sedang',
  'mohon', 'usul', 'perlu', 'waktu', 'hari', 'pagi', 'siang', 'malam', 'jam',
]);

export function computeSlaHours(category: TicketCategory, priority: TicketPriority): number {
  const base = CATEGORY_SLA_HOURS[category] ?? 48;
  const mult = PRIORITY_SLA_MULTIPLIER[priority] ?? 1;
  return Math.max(4, Math.round(base * mult));
}

export function isTicketOverdue(ticket: Ticket, nowMs: number = Date.now()): boolean {
  if (ticket.status === 'Selesai') return false;
  const createdMs = new Date(ticket.createdAt).getTime();
  if (!Number.isFinite(createdMs)) return false;
  const elapsedHours = (nowMs - createdMs) / 3600_000;
  return elapsedHours > ticket.slaHours || ticket.status === 'Eskalasi';
}

export function computePriorityScore(ticket: Ticket, nowMs: number = Date.now()): number {
  const priorityBase: Record<TicketPriority, number> = {
    Rendah: 20,
    Sedang: 40,
    Tinggi: 65,
    Darurat: 85,
  };
  let score = priorityBase[ticket.priority] ?? 40;
  score += Math.min(25, Math.round(ticket.supportCount * 0.4));
  if (isTicketOverdue(ticket, nowMs)) score += 15;
  if (ticket.status === 'Selesai') score = 0;
  return Math.min(100, score);
}

export function extractKeywords(title: string, description: string, maxCount = 5): string[] {
  const cleaned = `${title} ${description}`
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !INDONESIAN_STOPWORDS.has(word));

  const freq = new Map<string, number>();
  for (const word of cleaned) {
    freq.set(word, (freq.get(word) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxCount)
    .map(([word]) => word);
}

export function generateTicketCode(seedString?: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  if (seedString) {
    let hash = 2166136261;
    for (let i = 0; i < seedString.length; i++) {
      hash ^= seedString.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (let i = 0; i < 4; i++) {
      hash = Math.imul(hash ^ (hash >>> 13), 0x5bd1e995);
      part1 += chars[Math.abs(hash) % chars.length];
    }
    for (let i = 0; i < 4; i++) {
      hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
      part2 += String(Math.abs(hash) % 10);
    }
    return `SK-${part1}-${part2}`;
  }
  for (let i = 0; i < 4; i++) part1 += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 4; i++) part2 += String(Math.floor(Math.random() * 10));
  return `SK-${part1}-${part2}`;
}

export interface DashboardMetrics {
  total: number;
  inProgress: number;
  resolved: number;
  emergencyOpen: number;
  recent7Days: number;
  overdueCount: number;
  resolutionRate: number;
  serviceHealthIndex: number;
  avgRating: number | null;
  topCategories: { category: TicketCategory; count: number; pct: number }[];
  categoryDistribution: { category: TicketCategory; total: number; active: number; supports: number }[];
  statusDistribution: { status: TicketStatus; count: number; color: string }[];
  topCritical: { ticket: Ticket; score: number; overdue: boolean }[];
  topKeywords: { word: string; count: number }[];
  trendForecast: { label: string; projectedTotal: number; baseline: number }[];
}

export function computeDashboardMetrics(tickets: Ticket[], nowMs: number = Date.now()): DashboardMetrics {
  const total = tickets.length;
  const resolved = tickets.filter((t) => t.status === 'Selesai').length;
  const inProgress = total - resolved;
  const emergencyOpen = tickets.filter(
    (t) => t.status !== 'Selesai' && (t.priority === 'Darurat' || t.status === 'Eskalasi')
  ).length;
  const overdueCount = tickets.filter((t) => isTicketOverdue(t, nowMs)).length;
  const recent7Days = tickets.filter((t) => {
    const ms = new Date(t.createdAt).getTime();
    return Number.isFinite(ms) && nowMs - ms <= 7 * 24 * 3600_000;
  }).length;

  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const ratedTickets = tickets.filter((t) => typeof t.rating === 'number' && t.rating >= 1 && t.rating <= 5);
  const avgRating =
    ratedTickets.length > 0
      ? Number((ratedTickets.reduce((sum, t) => sum + (t.rating ?? 0), 0) / ratedTickets.length).toFixed(1))
      : null;

  // Service Health Index: weighted from resolution rate, SLA compliance, and rating
  const slaCompliance = total > 0 ? Math.max(0, 1 - overdueCount / total) : 1;
  const resFactor = total > 0 ? resolved / total : 1;
  const ratingFactor = avgRating !== null ? avgRating / 5 : 0.75;
  const serviceHealthIndex =
    total === 0 ? 100 : Math.round((slaCompliance * 0.45 + resFactor * 0.35 + ratingFactor * 0.2) * 100);

  const categoryDistribution = TICKET_CATEGORIES.map((category) => {
    const items = tickets.filter((t) => t.category === category);
    return {
      category,
      total: items.length,
      active: items.filter((t) => t.status !== 'Selesai').length,
      supports: items.reduce((sum, t) => sum + t.supportCount, 0),
    };
  });

  const sortedCats = [...categoryDistribution]
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total || b.active - a.active);

  const topCategories = sortedCats.slice(0, 2).map((c) => ({
    category: c.category,
    count: c.total,
    pct: total > 0 ? Math.round((c.total / total) * 100) : 0,
  }));

  const statusCounts: Record<TicketStatus, number> = {
    Menunggu: 0,
    Diproses: 0,
    Selesai: 0,
    Eskalasi: 0,
  };
  for (const t of tickets) {
    statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
  }

  const statusDistribution: { status: TicketStatus; count: number; color: string }[] = [
    { status: 'Menunggu', count: statusCounts.Menunggu, color: '#94A3B8' },
    { status: 'Diproses', count: statusCounts.Diproses, color: '#DFC17B' },
    { status: 'Selesai', count: statusCounts.Selesai, color: '#22C55E' },
    { status: 'Eskalasi', count: statusCounts.Eskalasi, color: '#F43F5E' },
  ];

  const topCritical = tickets
    .filter((t) => t.status !== 'Selesai')
    .map((ticket) => ({
      ticket,
      score: computePriorityScore(ticket, nowMs),
      overdue: isTicketOverdue(ticket, nowMs),
    }))
    .sort((a, b) => b.score - a.score || b.ticket.supportCount - a.ticket.supportCount)
    .slice(0, 3);

  const keywordMap = new Map<string, number>();
  for (const t of tickets) {
    const words = t.keywords?.length ? t.keywords : extractKeywords(t.title, t.description, 4);
    for (const w of words) {
      const normalized = w.trim().toLowerCase();
      if (!normalized) continue;
      keywordMap.set(normalized, (keywordMap.get(normalized) ?? 0) + 1);
    }
  }
  const topKeywords = Array.from(keywordMap.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, 8);

  const monthlyVelocity = Math.max(2, Math.round(recent7Days * 1.4));
  const backlogPressure = Math.max(0, inProgress - resolved);
  const trendForecast = [
    { label: 'Kini', projectedTotal: total, baseline: total },
    { label: '+1 bln', projectedTotal: Math.round(total + monthlyVelocity * 0.55), baseline: total + 2 },
    { label: '+2 bln', projectedTotal: Math.round(total + monthlyVelocity * 1.15 + backlogPressure * 0.2), baseline: total + 4 },
    { label: '+3 bln', projectedTotal: Math.round(total + monthlyVelocity * 1.8 + backlogPressure * 0.35), baseline: total + 6 },
  ];

  return {
    total,
    inProgress,
    resolved,
    emergencyOpen,
    recent7Days,
    overdueCount,
    resolutionRate,
    serviceHealthIndex,
    avgRating,
    topCategories,
    categoryDistribution,
    statusDistribution,
    topCritical,
    topKeywords,
    trendForecast,
  };
}

export interface SimulationInput {
  staffCount: number;
  slaTargetHours: number;
  autoEscalateThreshold: number;
  weeklyIncoming: number;
}

export interface SimulationResult {
  projectedResolutionRate: number;
  projectedBacklog: number;
  projectedAvgResponseHours: number;
  projectedHealthIndex: number;
  series: { week: string; backlog: number; resolved: number }[];
}

export function simulateImpact(tickets: Ticket[], input: SimulationInput): SimulationResult {
  const activeCount = tickets.filter((t) => t.status !== 'Selesai').length;
  const effectiveCapacityPerWeek = Math.max(2, input.staffCount * 1.9 * (48 / Math.max(12, input.slaTargetHours)));
  const netDelta = input.weeklyIncoming - effectiveCapacityPerWeek;

  let backlog = activeCount;
  let cumulativeResolved = tickets.filter((t) => t.status === 'Selesai').length;
  const series: { week: string; backlog: number; resolved: number }[] = [
    { week: 'M0', backlog, resolved: cumulativeResolved },
  ];

  for (let w = 1; w <= 6; w++) {
    const resolvedThisWeek = Math.min(backlog + input.weeklyIncoming, Math.round(effectiveCapacityPerWeek));
    backlog = Math.max(0, Math.round(backlog + input.weeklyIncoming - resolvedThisWeek));
    cumulativeResolved += resolvedThisWeek;
    series.push({
      week: `M${w}`,
      backlog,
      resolved: cumulativeResolved,
    });
  }

  const totalHandled = cumulativeResolved + backlog;
  const projectedResolutionRate = totalHandled > 0 ? Math.min(100, Math.round((cumulativeResolved / totalHandled) * 100)) : 100;
  const loadRatio = Math.max(0.4, input.weeklyIncoming / Math.max(1, effectiveCapacityPerWeek));
  const projectedAvgResponseHours = Math.max(4, Math.round(input.slaTargetHours * Math.min(1.8, loadRatio * 0.65)));
  const escalationBonus = input.autoEscalateThreshold <= 20 ? 6 : input.autoEscalateThreshold <= 40 ? 3 : 0;
  const rawHealth = projectedResolutionRate * 0.6 + (netDelta <= 0 ? 34 : Math.max(8, 34 - netDelta * 3.5)) + escalationBonus;
  const projectedHealthIndex = Math.max(12, Math.min(99, Math.round(rawHealth)));

  return {
    projectedResolutionRate,
    projectedBacklog: backlog,
    projectedAvgResponseHours,
    projectedHealthIndex,
    series,
  };
}

export function buildExecutiveSummaryText(tickets: Ticket[], metrics: DashboardMetrics): string {
  const topLine =
    metrics.topCategories.length >= 2
      ? `${metrics.topCategories[0].category} (${metrics.topCategories[0].pct}%) dan ${metrics.topCategories[1].category} (${metrics.topCategories[1].pct}%)`
      : metrics.topCategories.length === 1
      ? `${metrics.topCategories[0].category} (${metrics.topCategories[0].pct}%)`
      : 'belum ada kategori dominan';

  return [
    `Laporan Ringkas SuaraKampus`,
    `Total Aspirasi: ${metrics.total} tiket`,
    `Aktif / Dalam Proses: ${metrics.inProgress} tiket`,
    `Terselesaikan: ${metrics.resolved} tiket (${metrics.resolutionRate}%)`,
    `Prioritas Darurat / Eskalasi: ${metrics.emergencyOpen} tiket`,
    `Indeks Kesehatan Layanan: ${metrics.serviceHealthIndex}%`,
    `Kategori Terbanyak: ${topLine}`,
    `Lewat SLA: ${metrics.overdueCount} tiket`,
    ``,
    `3 Prioritas Teratas:`,
    ...(metrics.topCritical.length
      ? metrics.topCritical.map(
          (item, i) => `${i + 1}. [${item.ticket.ticketCode}] ${item.ticket.title} (Skor ${item.score}, ${item.ticket.supportCount} dukungan)`
        )
      : ['Tidak ada tiket kritis terbuka.']),
    ``,
    `Total Tiket Terdata: ${tickets.length}`,
  ].join('\n');
}

export function ticketsToCsv(tickets: Ticket[]): string {
  const headers = [
    'Kode Tiket',
    'Judul',
    'Kategori',
    'Zona Kampus',
    'Prioritas',
    'Status',
    'Unit Disposisi',
    'Pelapor',
    'Dukungan',
    'SLA (Jam)',
    'Rating',
    'Dibuat',
  ];
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = tickets.map((t) => [
    t.ticketCode,
    t.title,
    t.category,
    t.zoneName,
    t.priority,
    t.status,
    t.assignedUnit,
    t.reporterLabel,
    t.supportCount,
    t.slaHours,
    t.rating ?? '',
    t.createdAt,
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
}

export function formatIndonesianDateTime(date: Date): string {
  try {
    const dayDate = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(date);
    const time = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(date);
    return `${dayDate} · ${time.replace(/\./g, ':')} WIB`;
  } catch {
    return date.toISOString();
  }
}

export function formatShortTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  try {
    const dayMonth = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(date);
    const time = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(date);
    return `${dayMonth}, ${time.replace(/\./g, '.')}`;
  } catch {
    return isoString;
  }
}
