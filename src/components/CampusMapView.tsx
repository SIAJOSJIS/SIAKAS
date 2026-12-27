import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { CAMPUS_ZONES } from '../data/seed';
import type { Ticket } from '../types';
import { isTicketOverdue } from '../utils/analytics';

interface CampusMapViewProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
  onGoTicketsByZone: (zoneId: string) => void;
}

export function CampusMapView({
  tickets,
  onSelectTicket,
  onGoTicketsByZone,
}: CampusMapViewProps) {
  const [selectedZoneId, setSelectedZoneId] = useState(CAMPUS_ZONES[1].id);

  const selectedZone = CAMPUS_ZONES.find((z) => z.id === selectedZoneId) ?? CAMPUS_ZONES[0];
  const zoneStats = (id: string) => {
    const items = tickets.filter((t) => t.zoneId === id);
    const active = items.filter((t) => t.status !== 'Selesai');
    const overdue = active.filter((t) => isTicketOverdue(t));
    return { items, activeCount: active.length, overdueCount: overdue.length };
  };

  const selectedStats = zoneStats(selectedZone.id);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 pb-6">
      <section className="sk-card p-5 xl:col-span-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--sk-text)' }}>
              Peta Zona Aspirasi Kampus
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--sk-text-muted)' }}>
              Pilih gedung atau area parkir untuk meninjau kepadatan laporan aktif.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px]" style={{ color: 'var(--sk-text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--sk-emerald)' }} />
              Aman (0)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--sk-accent)' }} />
              Aktif (1+)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--sk-rose)' }} />
              Lewat SLA
            </span>
          </div>
        </div>

        <div
          className="rounded-xl p-3 overflow-x-auto"
          style={{ backgroundColor: 'var(--sk-bg)', border: '1px solid var(--sk-border)' }}
        >
          <svg
            viewBox="0 0 900 550"
            className="w-full min-w-[540px] h-auto block"
            role="img"
            aria-label="Peta interaktif gedung dan area kampus"
          >
            {/* Pathways */}
            <path
              d="M450 90 L450 480 M160 180 L740 180 M160 355 L740 355 M260 220 L350 220 M550 220 L634 220"
              stroke="var(--sk-grid)"
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
            />
            <rect
              x="24"
              y="20"
              width="852"
              height="510"
              rx="18"
              fill="none"
              stroke="var(--sk-border)"
              strokeDasharray="6 6"
            />

            {CAMPUS_ZONES.map((zone) => {
              const st = zoneStats(zone.id);
              const isSelected = zone.id === selectedZoneId;
              const statusColor =
                st.overdueCount > 0
                  ? 'var(--sk-rose)'
                  : st.activeCount > 0
                  ? 'var(--sk-accent)'
                  : 'var(--sk-emerald)';

              return (
                <g
                  key={zone.id}
                  onClick={() => setSelectedZoneId(zone.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${zone.name}, ${st.activeCount} tiket aktif`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedZoneId(zone.id);
                    }
                  }}
                  style={{ cursor: 'pointer', outline: 'none' }}
                >
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx="12"
                    fill={isSelected ? 'var(--sk-surface-elevated)' : 'var(--sk-surface)'}
                    stroke={isSelected ? statusColor : 'var(--sk-border)'}
                    strokeWidth={isSelected ? 2.5 : 1.25}
                  />
                  <rect
                    x={zone.x + 12}
                    y={zone.y + 12}
                    width="48"
                    height="22"
                    rx="5"
                    fill={statusColor}
                    fillOpacity="0.18"
                  />
                  <text
                    x={zone.x + 36}
                    y={zone.y + 27}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={statusColor}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {zone.code}
                  </text>
                  <text
                    x={zone.x + zone.width - 14}
                    y={zone.y + 27}
                    textAnchor="end"
                    fontSize="11"
                    fontWeight="600"
                    fill="var(--sk-text)"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {st.activeCount} aktif
                  </text>
                  <text
                    x={zone.x + 14}
                    y={zone.y + zone.height - 26}
                    fontSize="14"
                    fontWeight="600"
                    fill="var(--sk-text)"
                    style={{ fontFamily: 'var(--font-sans)' }}
                  >
                    {zone.shortName}
                  </text>
                  <text
                    x={zone.x + 14}
                    y={zone.y + zone.height - 10}
                    fontSize="11"
                    fill="var(--sk-text-muted)"
                    style={{ fontFamily: 'var(--font-sans)' }}
                  >
                    {st.items.length} total laporan
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      <aside className="sk-card p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--sk-accent)' }}>
            <MapPin className="w-3.5 h-3.5" />
            <span>{selectedZone.code}</span>
          </div>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--sk-text)' }}>
            {selectedZone.name}
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--sk-text-muted)' }}>
            {selectedZone.description}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--sk-bg)', border: '1px solid var(--sk-border)' }}>
            <div className="text-lg font-bold font-mono tabular-nums" style={{ color: 'var(--sk-text)' }}>
              {selectedStats.items.length}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--sk-text-muted)' }}>Total</div>
          </div>
          <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--sk-bg)', border: '1px solid var(--sk-border)' }}>
            <div className="text-lg font-bold font-mono tabular-nums" style={{ color: 'var(--sk-accent)' }}>
              {selectedStats.activeCount}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--sk-text-muted)' }}>Aktif</div>
          </div>
          <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--sk-bg)', border: '1px solid var(--sk-border)' }}>
            <div className="text-lg font-bold font-mono tabular-nums" style={{ color: 'var(--sk-rose)' }}>
              {selectedStats.overdueCount}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--sk-text-muted)' }}>Lewat SLA</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
            Laporan di Zona Ini
          </div>
          {selectedStats.items.length === 0 ? (
            <p className="text-xs py-4" style={{ color: 'var(--sk-text-muted)' }}>
              Belum ada aspirasi tercatat di area ini.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {selectedStats.items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTicket(t)}
                  className="w-full text-left p-3 rounded-lg cursor-pointer"
                  style={{
                    backgroundColor: 'var(--sk-surface-elevated)',
                    border: '1px solid var(--sk-border)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono" style={{ color: 'var(--sk-accent)' }}>{t.ticketCode}</span>
                    <span style={{ color: t.status === 'Selesai' ? 'var(--sk-emerald)' : 'var(--sk-text-muted)' }}>
                      {t.status}
                    </span>
                  </div>
                  <div className="text-xs font-medium mt-1 line-clamp-2" style={{ color: 'var(--sk-text)' }}>
                    {t.title}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onGoTicketsByZone(selectedZone.id)}
          className="sk-btn-secondary w-full py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          Filter Semua di Daftar Tiket
        </button>
      </aside>
    </div>
  );
}
