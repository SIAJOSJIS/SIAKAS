import { ArrowRight, ArrowUpDown, LayoutList, Columns3, Search, ThumbsUp, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CAMPUS_ZONES, TICKET_CATEGORIES } from '../data/seed';
import type { Ticket, TicketCategory, TicketStatus } from '../types';
import { formatShortTimestamp, isTicketOverdue } from '../utils/analytics';

interface TicketsViewProps {
  tickets: Ticket[];
  initialCategory?: TicketCategory | 'all';
  initialKeyword?: string;
  initialZoneId?: string | 'all';
  initialStatus?: TicketStatus | 'all';
  initialOverdueOnly?: boolean;
  onSelectTicket: (ticket: Ticket) => void;
  onToggleSupport: (ticket: Ticket) => void;
  onUpdateStatus: (ticketId: string, status: TicketStatus) => void;
  onGoSubmit: () => void;
}

const STATUS_TABS: (TicketStatus | 'all')[] = [
  'all',
  'Menunggu',
  'Diproses',
  'Eskalasi',
  'Selesai',
];

const KANBAN_COLUMNS: { status: TicketStatus; label: string; colorVar: string }[] = [
  { status: 'Menunggu', label: 'Menunggu', colorVar: 'var(--sk-text-muted)' },
  { status: 'Diproses', label: 'Diproses', colorVar: 'var(--sk-gold)' },
  { status: 'Eskalasi', label: 'Eskalasi', colorVar: 'var(--sk-rose)' },
  { status: 'Selesai', label: 'Selesai', colorVar: 'var(--sk-emerald)' },
];

export function TicketsView({
  tickets,
  initialCategory = 'all',
  initialKeyword = '',
  initialZoneId = 'all',
  initialStatus = 'all',
  initialOverdueOnly = false,
  onSelectTicket,
  onToggleSupport,
  onUpdateStatus,
  onGoSubmit,
}: TicketsViewProps) {
  const [search, setSearch] = useState(initialKeyword);
  const [category, setCategory] = useState<TicketCategory | 'all'>(initialCategory);
  const [zoneId, setZoneId] = useState<string | 'all'>(initialZoneId);
  const [status, setStatus] = useState<TicketStatus | 'all'>(initialStatus);
  const [overdueOnly, setOverdueOnly] = useState<boolean>(initialOverdueOnly);
  const [sortBy, setSortBy] = useState<'newest' | 'support' | 'priority'>('newest');
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<TicketStatus | null>(null);
  const [poppedId, setPoppedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const priorityWeight = { Darurat: 4, Tinggi: 3, Sedang: 2, Rendah: 1 };

    return tickets
      .filter((t) => {
        if (category !== 'all' && t.category !== category) return false;
        if (zoneId !== 'all' && t.zoneId !== zoneId) return false;
        if (viewMode === 'list' && status !== 'all' && t.status !== status) return false;
        if (overdueOnly && !isTicketOverdue(t)) return false;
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
  }, [tickets, search, category, zoneId, status, overdueOnly, sortBy, viewMode]);

  const hasFilters =
    search.trim() !== '' ||
    category !== 'all' ||
    zoneId !== 'all' ||
    status !== 'all' ||
    overdueOnly;

  const triggerSupport = (ticket: Ticket) => {
    setPoppedId(ticket.id);
    onToggleSupport(ticket);
    window.setTimeout(() => {
      setPoppedId((prev) => (prev === ticket.id ? null : prev));
    }, 240);
  };

  const getNextStatus = (current: TicketStatus): TicketStatus => {
    if (current === 'Menunggu') return 'Diproses';
    if (current === 'Diproses') return 'Selesai';
    if (current === 'Eskalasi') return 'Diproses';
    return 'Menunggu';
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl font-bold tracking-tight" style={{ color: 'var(--sk-text)' }}>
            Daftar Tiket Aspirasi
          </h1>
          <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
            {viewMode === 'list'
              ? 'Telusuri, dukung, atau buka detail laporan berdasarkan kategori, zona, dan status.'
              : 'Seret dan lepas kartu antar kolom untuk memindahkan status tiket secara langsung.'}
          </p>
        </div>

        {/* Interactive List / Board Switcher */}
        <div
          className="inline-flex p-0.5 gap-0.5 self-start sm:self-auto shrink-0"
          style={{
            backgroundColor: 'var(--sk-surface)',
            border: '1px solid var(--sk-border)',
            borderRadius: 'var(--sk-radius)',
          }}
          role="group"
          aria-label="Mode tampilan tiket"
        >
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-pressed={viewMode === 'list'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: viewMode === 'list' ? 'var(--sk-accent)' : 'transparent',
              color: viewMode === 'list' ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
              borderRadius: '4px',
            }}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>Daftar</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board')}
            aria-pressed={viewMode === 'board'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: viewMode === 'board' ? 'var(--sk-accent)' : 'transparent',
              color: viewMode === 'board' ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
              borderRadius: '4px',
            }}
          >
            <Columns3 className="w-3.5 h-3.5" />
            <span>Papan Kanban</span>
          </button>
        </div>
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
              onClick={() => setOverdueOnly((v) => !v)}
              aria-pressed={overdueOnly}
              className="px-3 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: overdueOnly ? 'var(--sk-rose-soft)' : 'var(--sk-surface)',
                color: overdueOnly ? 'var(--sk-rose)' : 'var(--sk-text-muted)',
                border: `1px solid ${overdueOnly ? 'var(--sk-rose)' : 'var(--sk-border)'}`,
                borderRadius: 'var(--sk-radius)',
              }}
            >
              Lewat SLA
            </button>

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
          {viewMode === 'list' ? (
            <div
              className="flex flex-wrap items-center gap-1"
              role="tablist"
              aria-label="Filter status tiket"
            >
              {STATUS_TABS.map((tab) => {
                const active = status === tab;
                const count =
                  tab === 'all'
                    ? tickets.length
                    : tickets.filter((t) => t.status === tab).length;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatus(tab)}
                    className="px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: active ? 'var(--sk-accent)' : 'transparent',
                      color: active ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
                      border: `1px solid ${active ? 'var(--sk-accent)' : 'transparent'}`,
                      borderRadius: 'var(--sk-radius)',
                    }}
                  >
                    <span>{tab === 'all' ? 'Semua' : tab}</span>
                    <span className="font-mono tabular-nums opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs" style={{ color: 'var(--sk-text-subtle)' }}>
              Tarik kartu tiket ke kolom tujuan untuk memperbarui status secara instan.
            </div>
          )}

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
                  setOverdueOnly(false);
                }}
                className="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-75"
                style={{ color: 'var(--sk-accent)' }}
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Content */}
      {viewMode === 'board' ? (
        <section
          aria-label="Papan Kanban tiket aspirasi"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start"
        >
          {KANBAN_COLUMNS.map((col) => {
            const colTickets = filtered.filter((t) => t.status === col.status);
            const isOver = dropCol === col.status;
            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropCol(col.status);
                }}
                onDragLeave={() => setDropCol((prev) => (prev === col.status ? null : prev))}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain') || draggingId;
                  if (id) {
                    const target = tickets.find((t) => t.id === id);
                    if (target && target.status !== col.status) {
                      onUpdateStatus(id, col.status);
                    }
                  }
                  setDraggingId(null);
                  setDropCol(null);
                }}
                className="p-3 space-y-3 min-h-[280px] transition-colors"
                style={{
                  backgroundColor: isOver ? 'var(--sk-accent-soft)' : 'var(--sk-sidebar)',
                  border: `1px ${isOver ? 'dashed var(--sk-accent)' : 'solid var(--sk-border)'}`,
                  borderRadius: 'var(--sk-radius)',
                }}
              >
                <div className="flex items-center justify-between px-1 pb-2" style={{ borderBottom: '1px solid var(--sk-border)' }}>
                  <span className="text-xs font-semibold" style={{ color: col.colorVar }}>
                    {col.label}
                  </span>
                  <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--sk-text-subtle)' }}>
                    {colTickets.length}
                  </span>
                </div>

                {colTickets.length === 0 ? (
                  <div className="py-10 text-center text-xs" style={{ color: 'var(--sk-text-subtle)' }}>
                    Lepas tiket di sini
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colTickets.map((ticket) => {
                      const overdue = isTicketOverdue(ticket);
                      const nextSt = getNextStatus(ticket.status);
                      return (
                        <article
                          key={ticket.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggingId(ticket.id);
                            e.dataTransfer.setData('text/plain', ticket.id);
                          }}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDropCol(null);
                          }}
                          className="sk-card-interactive p-3.5 space-y-2 cursor-grab active:cursor-grabbing"
                          style={{ opacity: draggingId === ticket.id ? 0.55 : 1 }}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTicket(ticket)}
                            className="w-full text-left space-y-1 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono font-medium" style={{ color: 'var(--sk-text-muted)' }}>
                                {ticket.ticketCode}
                              </span>
                              {overdue && (
                                <span className="font-semibold" style={{ color: 'var(--sk-rose)' }}>
                                  Lewat SLA
                                </span>
                              )}
                            </div>
                            <h3 className="font-serif text-[15px] font-semibold leading-snug line-clamp-2" style={{ color: 'var(--sk-text)' }}>
                              {ticket.title}
                            </h3>
                            <div className="text-[11px]" style={{ color: 'var(--sk-text-subtle)' }}>
                              {ticket.category} · {ticket.priority}
                            </div>
                          </button>

                          <div
                            className="flex items-center justify-between gap-2 pt-2"
                            style={{ borderTop: '1px solid var(--sk-border)' }}
                          >
                            <button
                              type="button"
                              onClick={() => triggerSupport(ticket)}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-opacity hover:opacity-75 ${
                                poppedId === ticket.id ? 'sk-animate-pop' : ''
                              }`}
                              style={{ color: ticket.supportedByMe ? 'var(--sk-accent)' : 'var(--sk-text-muted)' }}
                              aria-label={`Dukung tiket ${ticket.ticketCode}`}
                            >
                              <ThumbsUp className="w-3 h-3" />
                              <span className="font-mono tabular-nums">{ticket.supportCount}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onUpdateStatus(ticket.id, nextSt)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-opacity hover:opacity-75"
                              style={{ color: 'var(--sk-text-muted)' }}
                              title={`Pindahkan ke ${nextSt}`}
                            >
                              <span>Ke {nextSt}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ) : filtered.length === 0 ? (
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
            className="sk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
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
                className="py-5 px-2 -mx-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sk-hover-row"
                style={{ borderColor: 'var(--sk-border)', borderRadius: '4px' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectTicket(ticket)}
                  className="flex-1 text-left min-w-0 space-y-1.5 cursor-pointer"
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

                  <h3 className="font-serif text-lg sm:text-[19px] font-semibold leading-snug" style={{ color: 'var(--sk-text)' }}>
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
                    onClick={() => triggerSupport(ticket)}
                    aria-pressed={Boolean(ticket.supportedByMe)}
                    aria-label={`${ticket.supportedByMe ? 'Batalkan dukungan' : 'Dukung'} tiket ${ticket.ticketCode}`}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                      poppedId === ticket.id ? 'sk-animate-pop' : ''
                    }`}
                    style={{
                      backgroundColor: ticket.supportedByMe ? 'var(--sk-accent)' : 'transparent',
                      color: ticket.supportedByMe ? 'var(--sk-accent-ink)' : 'var(--sk-text)',
                      border: `1px solid ${ticket.supportedByMe ? 'var(--sk-accent)' : 'var(--sk-border-strong)'}`,
                      borderRadius: 'var(--sk-radius)',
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
