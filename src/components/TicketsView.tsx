import { ArrowUpDown, Search, ThumbsUp, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CAMPUS_ZONES, TICKET_CATEGORIES } from '../data/seed';
import type { Ticket, TicketCategory, TicketStatus } from '../types';
import { formatShortTimestamp, isTicketOverdue } from '../utils/analytics';

interface TicketsViewProps {
  tickets: Ticket[];
  initialCategory?: TicketCategory | 'all';
  initialKeyword?: string;
  initialZoneId?: string | 'all';
  onClearInitialFilters?: () => void;
  onSelectTicket: (ticket: Ticket) => void;
  onToggleSupport: (ticket: Ticket) => void;
  onGoSubmit: () => void;
}

const STATUS_TABS: (TicketStatus | 'all')[] = [
  'all',
  'Menunggu',
  'Diproses',
  'Eskalasi',
  'Selesai',
];

export function TicketsView({
  tickets,
  initialCategory = 'all',
  initialKeyword = '',
  initialZoneId = 'all',
  onSelectTicket,
  onToggleSupport,
  onGoSubmit,
}: TicketsViewProps) {
  const [search, setSearch] = useState(initialKeyword);
  const [category, setCategory] = useState<TicketCategory | 'all'>(initialCategory);
  const [zoneId, setZoneId] = useState<string | 'all'>(initialZoneId);
  const [status, setStatus] = useState<TicketStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'support' | 'priority'>('newest');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const priorityWeight = { Darurat: 4, Tinggi: 3, Sedang: 2, Rendah: 1 };

    return tickets
      .filter((t) => {
        if (category !== 'all' && t.category !== category) return false;
        if (zoneId !== 'all' && t.zoneId !== zoneId) return false;
        if (status !== 'all' && t.status !== status) return false;
        if (q) {
          const hay = `${t.ticketCode} ${t.title} ${t.description} ${t.category} ${t.zoneName} ${t.keywords.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'support') return b.supportCount - a.supportCount;
        if (sortBy === 'priority') return priorityWeight[b.priority] - priorityWeight[a.priority];
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [tickets, search, category, zoneId, status, sortBy]);

  const hasFilters = search.trim() !== '' || category !== 'all' || zoneId !== 'all' || status !== 'all';

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1.5">
        <h1 className="font-serif text-3xl font-bold tracking-tight" style={{ color: 'var(--sk-text)' }}>
          Daftar Tiket Aspirasi
        </h1>
        <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
          Telusuri seluruh laporan kampus berdasarkan kategori, zona gedung, atau status penanganan.
        </p>
      </div>

      {/* Filter Toolbar */}
      <section className="sk-rule-y py-4 space-y-3" aria-label="Filter daftar tiket">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--sk-text-subtle)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode tiket, judul, lokasi, atau kata kunci..."
              aria-label="Cari tiket aspirasi"
              className="sk-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5 shrink-0">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategory | 'all')}
              aria-label="Filter kategori"
              className="sk-input px-3 py-2 text-xs"
            >
              <option value="all">Semua Kategori</option>
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              aria-label="Filter zona kampus"
              className="sk-input px-3 py-2 text-xs"
            >
              <option value="all">Semua Zona</option>
              {CAMPUS_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.shortName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'newest' ? 'support' : prev === 'support' ? 'priority' : 'newest'
                )
              }
              className="sk-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>
                {sortBy === 'newest'
                  ? 'Terbaru'
                  : sortBy === 'support'
                  ? 'Terbanyak Dukungan'
                  : 'Prioritas'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1"
            role="tablist"
            aria-label="Filter status tiket"
          >
            {STATUS_TABS.map((tab) => {
              const active = status === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatus(tab)}
                  className="px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--sk-accent)' : 'transparent',
                    color: active ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
                    border: `1px solid ${active ? 'var(--sk-accent)' : 'transparent'}`,
                    borderRadius: '2px',
                  }}
                >
                  {tab === 'all' ? 'Semua' : tab}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
              Menampilkan {filtered.length} dari {tickets.length} tiket
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                  setZoneId('all');
                  setStatus('all');
                }}
                className="inline-flex items-center gap-1 font-medium cursor-pointer"
                style={{ color: 'var(--sk-accent)' }}
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Ticket list */}
      {filtered.length === 0 ? (
        <div className="sk-card p-10 text-center space-y-3">
          <p className="text-sm font-medium" style={{ color: 'var(--sk-text)' }}>
            Tidak ada tiket yang cocok dengan filter saat ini.
          </p>
          <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
            Coba ubah kata kunci pencarian atau kirim aspirasi baru.
          </p>
          <button
            type="button"
            onClick={onGoSubmit}
            className="sk-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Buat Aspirasi
          </button>
        </div>
      ) : (
        <div className="sk-rule-b divide-y" style={{ borderColor: 'var(--sk-border)' }}>
          {filtered.map((ticket) => {
            const overdue = isTicketOverdue(ticket);
            const statusColor =
              ticket.status === 'Selesai'
                ? 'var(--sk-emerald)'
                : ticket.status === 'Eskalasi'
                ? 'var(--sk-rose)'
                : ticket.status === 'Diproses'
                ? 'var(--sk-gold)'
                : 'var(--sk-text-muted)';
            return (
              <article
                key={ticket.id}
                className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ borderColor: 'var(--sk-border)' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectTicket(ticket)}
                  className="flex-1 text-left min-w-0 space-y-1.5 cursor-pointer hover:opacity-80 transition-opacity"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="font-mono font-medium" style={{ color: 'var(--sk-text)' }}>
                      {ticket.ticketCode}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                    <span style={{ color: 'var(--sk-text-muted)' }}>{ticket.category}</span>
                    <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                    <span style={{ color: 'var(--sk-text-muted)' }}>{ticket.zoneName}</span>
                    <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                    <span style={{ color: statusColor }} className="font-semibold">
                      {ticket.status}
                    </span>
                    {overdue && (
                      <>
                        <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                        <span className="font-semibold" style={{ color: 'var(--sk-rose)' }}>
                          Lewat SLA
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-serif text-lg font-semibold leading-snug" style={{ color: 'var(--sk-text)' }}>
                    {ticket.title}
                  </h3>

                  <p className="text-xs sm:text-sm line-clamp-2 leading-relaxed max-w-3xl" style={{ color: 'var(--sk-text-muted)' }}>
                    {ticket.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs pt-0.5" style={{ color: 'var(--sk-text-subtle)' }}>
                    <span>Prioritas {ticket.priority}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ticket.assignedUnit}</span>
                    <span aria-hidden="true">·</span>
                    <span>Pelapor: {ticket.reporterLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatShortTimestamp(ticket.createdAt)}</span>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0 sm:flex-col sm:items-end">
                  <button
                    type="button"
                    onClick={() => onToggleSupport(ticket)}
                    aria-pressed={Boolean(ticket.supportedByMe)}
                    aria-label={`${ticket.supportedByMe ? 'Batalkan dukungan' : 'Dukung'} tiket ${ticket.ticketCode}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: ticket.supportedByMe ? 'var(--sk-accent)' : 'transparent',
                      color: ticket.supportedByMe ? 'var(--sk-accent-ink)' : 'var(--sk-text)',
                      border: `1px solid ${ticket.supportedByMe ? 'var(--sk-accent)' : 'var(--sk-border-strong)'}`,
                      borderRadius: '2px',
                    }}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">{ticket.supportCount}</span>
                    <span className="hidden sm:inline">Dukung</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
