import { Map as MapIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CAMPUS_ZONES } from '../data/seed';
import type { Ticket } from '../types';
import { isTicketOverdue } from '../utils/analytics';

interface CampusMapViewProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
  onGoTicketsByZone: (zoneId: string) => void;
}

const FLOOR_COLORS = {
  f4: '#D5C39A', // Lantai 4 - perkamen hangat
  f3: '#8C6A2B', // Lantai 3 - perunggu antik
  f2: '#8B95A5', // Lantai 2 - abu batu
  f1: '#1E2A44', // Lantai 1 - navy kampus
  wc: '#4B7A8C', // Toilet / WC - biru telaga redup
};

interface RoomBoxProps {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  stripeColor?: string;
  zoneId: string;
  stroke: string;
  strokeWidth: number;
  fill: string;
  fontSize?: number;
  floorKey?: 'f4' | 'f3' | 'f2' | 'f1' | 'wc';
  dimmed?: boolean;
  onSelect: (zoneId: string) => void;
  onHover?: (label: string | null, zoneId: string) => void;
}

function RoomBox({
  x,
  y,
  w,
  h,
  label,
  stripeColor,
  zoneId,
  stroke,
  strokeWidth,
  fill,
  fontSize = 14,
  dimmed = false,
  onSelect,
  onHover,
}: RoomBoxProps) {
  return (
    <g
      onClick={() => onSelect(zoneId)}
      onMouseEnter={() => onHover?.(label, zoneId)}
      onMouseLeave={() => onHover?.(null, zoneId)}
      style={{ cursor: 'pointer', opacity: dimmed ? 0.3 : 1, transition: 'opacity 160ms ease' }}
      className="hover:opacity-90"
    >
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={4}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
      {stripeColor && (
        <rect
          x={x + 1}
          y={y + 1}
          width={6}
          height={h - 2}
          rx={2}
          fill={stripeColor}
        />
      )}
      <text
        x={x + w / 2 + (stripeColor ? 2 : 0)}
        y={y + h / 2 + 5}
        textAnchor="middle"
        fill="var(--sk-text)"
        fontSize={fontSize}
        fontWeight="600"
        style={{ fontFamily: 'var(--font-sans)', pointerEvents: 'none' }}
      >
        {label}
      </text>
    </g>
  );
}

export function CampusMapView({
  tickets,
  onSelectTicket,
  onGoTicketsByZone,
}: CampusMapViewProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<string>('area-tengah');
  const [floorFilter, setFloorFilter] = useState<'all' | 'f4' | 'f3' | 'f2' | 'f1' | 'wc'>('all');
  const [hoveredRoom, setHoveredRoom] = useState<{ label: string; zoneId: string } | null>(null);

  const zoneMap = useMemo(() => {
    const result = new Map<
      string,
      { items: Ticket[]; activeCount: number; emergencyCount: number; overdueCount: number }
    >();
    for (const z of CAMPUS_ZONES) {
      const items = tickets.filter((t) => t.zoneId === z.id);
      const active = items.filter((t) => t.status !== 'Selesai');
      const emergencyCount = active.filter(
        (t) => t.priority === 'Darurat' || t.status === 'Eskalasi'
      ).length;
      const overdueCount = active.filter((t) => isTicketOverdue(t)).length;
      result.set(z.id, {
        items,
        activeCount: active.length,
        emergencyCount,
        overdueCount,
      });
    }
    return result;
  }, [tickets]);

  const rankedZones = useMemo(() => {
    return [...CAMPUS_ZONES]
      .map((zone) => ({
        zone,
        stats: zoneMap.get(zone.id) ?? { items: [], activeCount: 0, emergencyCount: 0, overdueCount: 0 },
      }))
      .sort((a, b) => b.stats.activeCount - a.stats.activeCount || b.stats.emergencyCount - a.stats.emergencyCount);
  }, [zoneMap]);

  const selectedZone = CAMPUS_ZONES.find((z) => z.id === selectedZoneId) ?? CAMPUS_ZONES[0];
  const selectedStats = zoneMap.get(selectedZone.id) ?? {
    items: [],
    activeCount: 0,
    emergencyCount: 0,
    overdueCount: 0,
  };

  const getZoneVisual = (zoneId: string) => {
    const st = zoneMap.get(zoneId);
    const active = st?.activeCount ?? 0;
    const emergency = (st?.emergencyCount ?? 0) > 0;
    const isSelected = selectedZoneId === zoneId;

    const isCritical = active >= 3 || emergency;
    const isModerate = !isCritical && active >= 1;

    const stroke = isCritical
      ? 'var(--sk-rose)'
      : isModerate
      ? 'var(--sk-accent)'
      : isSelected
      ? 'var(--sk-accent)'
      : 'var(--sk-border)';

    const fill = isSelected
      ? 'var(--sk-surface-elevated)'
      : isCritical
      ? 'var(--sk-rose-soft)'
      : 'var(--sk-surface)';

    return {
      stroke,
      strokeWidth: isSelected ? 2.4 : isCritical || isModerate ? 1.6 : 1.15,
      fill,
    };
  };

  const gu34 = getZoneVisual('gedung-utama-34');
  const gu12 = getZoneVisual('gedung-utama-12');
  const tgh = getZoneVisual('area-tengah');
  const tmr = getZoneVisual('sayap-timur');
  const slt = getZoneVisual('blok-selatan');
  const tgr = getZoneVisual('blok-tenggara');

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl font-bold tracking-tight flex items-center gap-2.5" style={{ color: 'var(--sk-text)' }}>
            <MapIcon className="w-6 h-6 shrink-0" style={{ color: 'var(--sk-text)' }} />
            <span>Denah Kampus Universitas Komputama</span>
          </h1>
          <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
            Arahkan kursor ke ruangan, sorot per lantai, atau klik zona untuk melihat daftar tiket.
          </p>
        </div>

        {/* Interactive floor filter */}
        <div
          className="flex flex-wrap items-center gap-1 p-1 self-start md:self-auto"
          style={{
            backgroundColor: 'var(--sk-surface)',
            border: '1px solid var(--sk-border)',
            borderRadius: 'var(--sk-radius)',
          }}
          role="group"
          aria-label="Sorot lantai kampus"
        >
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'f4', label: 'Lt. 4' },
              { id: 'f3', label: 'Lt. 3' },
              { id: 'f2', label: 'Lt. 2' },
              { id: 'f1', label: 'Lt. 1' },
              { id: 'wc', label: 'Toilet' },
            ] as const
          ).map((f) => {
            const active = floorFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFloorFilter(f.id)}
                aria-pressed={active}
                className="px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--sk-accent)' : 'transparent',
                  color: active ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
                  borderRadius: '4px',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <section className="space-y-4">
        {/* Selected Zone Summary Bar */}
        <div
          className="sk-rule-y py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          style={{ borderColor: 'var(--sk-border)' }}
        >
          <div className="space-y-1 min-w-0">
            <h3 className="text-sm sm:text-base font-semibold" style={{ color: 'var(--sk-text)' }}>
              {selectedZone.name}
              {hoveredRoom && (
                <span className="ml-2 text-xs font-normal" style={{ color: 'var(--sk-text-subtle)' }}>
                  · Sorot: {hoveredRoom.label}
                </span>
              )}
            </h3>
            <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              {selectedZone.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs pt-0.5">
              <span>
                <strong className="font-mono tabular-nums" style={{ color: selectedStats.activeCount > 0 ? 'var(--sk-accent)' : 'var(--sk-text)' }}>
                  {selectedStats.activeCount}
                </strong>{' '}
                <span style={{ color: 'var(--sk-text-muted)' }}>tiket aktif</span>
              </span>
              <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
              <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                {selectedStats.items.length} total laporan
              </span>
              {selectedStats.emergencyCount > 0 && (
                <>
                  <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
                  <span className="font-medium" style={{ color: 'var(--sk-rose)' }}>
                    {selectedStats.emergencyCount} darurat / eskalasi
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onGoTicketsByZone(selectedZone.id)}
            className="sk-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-center"
          >
            Filter Tiket Zona Ini
          </button>
        </div>

        {/* Pure Vector Interactive Floorplan SVG (no embedded photo) */}
        <div
          className="sk-card p-4 sm:p-5 overflow-x-auto"
        >
          <svg
            viewBox="0 0 1120 690"
            className="w-full min-w-[760px] h-auto block"
            role="img"
            aria-label="Denah interaktif Kampus Universitas Komputama"
          >
            {/* Outer campus boundary */}
            <rect
              x="16"
              y="16"
              width="1088"
              height="658"
              rx="14"
              fill="none"
              stroke="var(--sk-border)"
              strokeWidth="1.2"
            />

            {/* Left corridor: MASUK */}
            <rect
              x="36"
              y="36"
              width="52"
              height="248"
              rx="6"
              fill="none"
              stroke="var(--sk-border)"
              strokeDasharray="5 5"
            />
            <text
              x="62"
              y="160"
              textAnchor="middle"
              fill="var(--sk-text)"
              fontSize="16"
              fontWeight="700"
              letterSpacing="2"
              transform="rotate(-90 62 160)"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              MASUK
            </text>

            {/* Center corridor: TANGGA */}
            <rect
              x="534"
              y="36"
              width="66"
              height="216"
              rx="6"
              fill="none"
              stroke="var(--sk-border)"
              strokeDasharray="5 5"
            />
            <text
              x="567"
              y="144"
              textAnchor="middle"
              fill="var(--sk-text)"
              fontSize="15"
              fontWeight="700"
              letterSpacing="2"
              transform="rotate(-90 567 144)"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              TANGGA
            </text>

            {/* --- GEDUNG UTAMA LT. 4 (Teori 1-4) --- */}
            <RoomBox x={100} y={36} w={212} h={50} label="R. Teori 1 (1 TIA)" stripeColor={FLOOR_COLORS.f4} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f4'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={316} y={36} w={212} h={50} label="R. Teori 2 (1 TEKIN)" stripeColor={FLOOR_COLORS.f4} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f4'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={606} y={36} w={224} h={50} label="R. Teori 3 / PODCAST" stripeColor={FLOOR_COLORS.f4} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f4'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={834} y={36} w={224} h={50} label="R. Teori 4 (3 SIA)" stripeColor={FLOOR_COLORS.f4} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f4'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />

            {/* --- GEDUNG UTAMA LT. 3 --- */}
            <RoomBox x={100} y={90} w={212} h={50} label="R. LAB 1" stripeColor={FLOOR_COLORS.f3} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f3'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={316} y={90} w={212} h={50} label="R. DOSEN" stripeColor={FLOOR_COLORS.f3} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f3'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={606} y={90} w={224} h={50} label="R. FAKULTAS S&T" stripeColor={FLOOR_COLORS.f3} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f3'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={834} y={90} w={224} h={50} label="R. Teori 5 (5 TIA)" stripeColor={FLOOR_COLORS.f3} zoneId="gedung-utama-34" {...gu34} dimmed={floorFilter !== 'all' && floorFilter !== 'f3'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />

            {/* --- GEDUNG UTAMA LT. 2 --- */}
            <RoomBox x={100} y={144} w={212} h={50} label="R. LEMBAGA" stripeColor={FLOOR_COLORS.f2} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f2'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={316} y={144} w={212} h={50} label="R. ADMINISTRASI" stripeColor={FLOOR_COLORS.f2} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f2'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={606} y={144} w={224} h={50} label="R. FAKULTAS A.I & P.S" stripeColor={FLOOR_COLORS.f2} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f2'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={834} y={144} w={224} h={50} label="R. DOSEN" stripeColor={FLOOR_COLORS.f2} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f2'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />

            {/* --- GEDUNG UTAMA LT. 1 --- */}
            <RoomBox x={100} y={198} w={212} h={50} label="R. LAB 2" stripeColor={FLOOR_COLORS.f1} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f1'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={316} y={198} w={212} h={50} label="R. RAPAT" stripeColor={FLOOR_COLORS.f1} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f1'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={606} y={198} w={224} h={50} label="R. WAREK" stripeColor={FLOOR_COLORS.f1} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f1'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={834} y={198} w={224} h={50} label="R. REKTOR" stripeColor={FLOOR_COLORS.f1} zoneId="gedung-utama-12" {...gu12} dimmed={floorFilter !== 'all' && floorFilter !== 'f1'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />

            {/* Toilet / WC under R. REKTOR */}
            <RoomBox x={888} y={254} w={170} h={32} label="TOILET / WC" stripeColor={FLOOR_COLORS.wc} zoneId="gedung-utama-12" {...gu12} fontSize={12} dimmed={floorFilter !== 'all' && floorFilter !== 'wc'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />

            {/* --- AREA TENGAH: PARKIR, AULA & MUSHOLA --- */}
            <g onClick={() => setSelectedZoneId('area-tengah')} style={{ cursor: 'pointer' }}>
              <rect
                x="100"
                y="296"
                width="226"
                height="112"
                rx="4"
                fill={tgh.fill}
                stroke={tgh.stroke}
                strokeWidth={Math.max(1.8, tgh.strokeWidth)}
              />
              <text
                x="213"
                y="357"
                textAnchor="middle"
                fill="var(--sk-text)"
                fontSize="18"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                PARKIR
              </text>

              <rect
                x="326"
                y="296"
                width="444"
                height="168"
                rx="4"
                fill={tgh.fill}
                stroke={tgh.stroke}
                strokeWidth={Math.max(1.8, tgh.strokeWidth)}
              />
              <text
                x="548"
                y="362"
                textAnchor="middle"
                fill="var(--sk-text)"
                fontSize="20"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                AULA
              </text>

              {/* Nested Mushola box inside bottom of Aula */}
              <rect
                x="412"
                y="416"
                width="272"
                height="36"
                rx="4"
                fill="var(--sk-bg)"
                stroke="var(--sk-accent)"
                strokeWidth="1.8"
              />
              <text
                x="548"
                y="439"
                textAnchor="middle"
                fill="var(--sk-text)"
                fontSize="15"
                fontWeight="600"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                Mushola
              </text>
            </g>

            {/* --- SAYAP TIMUR (UKM, Server, Sarpras, Koperasi, WC) --- */}
            <RoomBox x={864} y={296} w={194} h={28} label="R. UKM & BEM" zoneId="sayap-timur" {...tmr} fontSize={12} dimmed={floorFilter !== 'all'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={864} y={326} w={194} h={28} label="SERVER" zoneId="sayap-timur" {...tmr} fontSize={12} dimmed={floorFilter !== 'all'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={864} y={356} w={194} h={26} label="TOILET / WC" stripeColor={FLOOR_COLORS.wc} zoneId="sayap-timur" {...tmr} fontSize={11} dimmed={floorFilter !== 'all' && floorFilter !== 'wc'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={864} y={384} w={194} h={28} label="R. SARPRAS" zoneId="sayap-timur" {...tmr} fontSize={12} dimmed={floorFilter !== 'all'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={864} y={414} w={194} h={26} label="KOPERASI" zoneId="sayap-timur" {...tmr} fontSize={12} dimmed={floorFilter !== 'all'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={864} y={442} w={194} h={26} label="GUDANG KOPERASI" zoneId="sayap-timur" {...tmr} fontSize={11} dimmed={floorFilter !== 'all'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />
            <RoomBox x={864} y={470} w={194} h={26} label="TOILET / WC" stripeColor={FLOOR_COLORS.wc} zoneId="sayap-timur" {...tmr} fontSize={11} dimmed={floorFilter !== 'all' && floorFilter !== 'wc'} onSelect={setSelectedZoneId} onHover={(l, z) => setHoveredRoom(l ? { label: l, zoneId: z } : null)} />

            {/* --- FLOOR LEGEND (Bottom-Left) --- */}
            <rect
              x="36"
              y="464"
              width="196"
              height="112"
              rx="6"
              fill="none"
              stroke="var(--sk-border)"
              strokeDasharray="5 5"
            />
            {[
              { color: FLOOR_COLORS.f4, label: 'Lantai 4', y: 482 },
              { color: FLOOR_COLORS.f3, label: 'Lantai 3', y: 501 },
              { color: FLOOR_COLORS.f2, label: 'Lantai 2', y: 520 },
              { color: FLOOR_COLORS.f1, label: 'Lantai 1', y: 539 },
              { color: FLOOR_COLORS.wc, label: 'Toilet / WC', y: 558 },
            ].map((item) => (
              <g key={item.label}>
                <rect x="52" y={item.y - 10} width="12" height="12" rx="2" fill={item.color} />
                <text
                  x="74"
                  y={item.y}
                  fill="var(--sk-text)"
                  fontSize="12"
                  fontWeight="500"
                  style={{ fontFamily: 'var(--font-sans)' }}
                >
                  {item.label}
                </text>
              </g>
            ))}

            {/* Compass (U) */}
            <text
              x="134"
              y="598"
              textAnchor="middle"
              fill="var(--sk-text)"
              fontSize="14"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              U
            </text>
            <circle
              cx="134"
              cy="632"
              r="28"
              fill="var(--sk-surface)"
              stroke="var(--sk-accent)"
              strokeWidth="1.5"
            />
            <polygon points="134,613 125,643 134,636 143,643" fill="var(--sk-accent)" />

            {/* --- BLOK SELATAN (Perpustakaan, R. Dosen, R. BD, Lab 3) --- */}
            <RoomBox x={248} y={476} w={146} h={60} label="R. DOSEN" zoneId="blok-selatan" {...slt} fontSize={14} onSelect={setSelectedZoneId} />
            <RoomBox x={400} y={476} w={194} h={74} label="PERPUSTAKAAN" zoneId="blok-selatan" {...slt} fontSize={15} onSelect={setSelectedZoneId} />
            <RoomBox x={248} y={596} w={146} h={58} label="R. BD" zoneId="blok-selatan" {...slt} fontSize={14} onSelect={setSelectedZoneId} />
            <RoomBox x={400} y={596} w={194} h={58} label="LAB 3" zoneId="blok-selatan" {...slt} fontSize={15} onSelect={setSelectedZoneId} />

            {/* --- BLOK TENGGARA (R. Yayasan, KPI, MTK, PAI, Teori 6, Teori 8, Pondok Putri) --- */}
            <RoomBox x={604} y={502} w={454} h={34} label="R. YAYASAN" zoneId="blok-tenggara" {...tgr} fontSize={14} onSelect={setSelectedZoneId} />
            <RoomBox x={604} y={540} w={222} h={24} label="R. KPI" zoneId="blok-tenggara" {...tgr} fontSize={12} onSelect={setSelectedZoneId} />
            <RoomBox x={604} y={568} w={222} h={24} label="R. MTK" zoneId="blok-tenggara" {...tgr} fontSize={12} onSelect={setSelectedZoneId} />
            <RoomBox x={604} y={596} w={222} h={24} label="R. PAI" zoneId="blok-tenggara" {...tgr} fontSize={12} onSelect={setSelectedZoneId} />
            <RoomBox x={830} y={540} w={228} h={38} label="R. Teori 6" zoneId="blok-tenggara" {...tgr} fontSize={13} onSelect={setSelectedZoneId} />
            <RoomBox x={830} y={582} w={228} h={38} label="R. Teori 8 (5 SI A)" zoneId="blok-tenggara" {...tgr} fontSize={13} onSelect={setSelectedZoneId} />
            <RoomBox x={604} y={624} w={454} h={32} label="PONDOK PUTRI" zoneId="blok-tenggara" {...tgr} fontSize={13} onSelect={setSelectedZoneId} />
          </svg>
        </div>

        {/* Status border legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs" style={{ color: 'var(--sk-text-muted)' }}>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm border" style={{ borderColor: 'var(--sk-border)' }} />
            <span>Tidak ada tiket aktif</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm border" style={{ borderColor: 'var(--sk-accent)' }} />
            <span>1–2 tiket aktif</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm border" style={{ borderColor: 'var(--sk-rose)' }} />
            <span>3 tiket atau lebih, atau Darurat</span>
          </span>
        </div>
      </section>

      {/* Bottom 2-column: Peringkat Zona + Laporan di Zona Terpilih */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="sk-card p-5 space-y-3">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
            Peringkat Zona
          </h3>
          <div className="space-y-1.5">
            {rankedZones.map(({ zone, stats }) => {
              const isActive = zone.id === selectedZoneId;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isActive ? 'var(--sk-surface-elevated)' : 'transparent',
                    border: `1px solid ${isActive ? 'var(--sk-border-strong)' : 'transparent'}`,
                  }}
                >
                  <span
                    className="truncate font-medium"
                    style={{ color: isActive ? 'var(--sk-accent)' : 'var(--sk-text)' }}
                  >
                    {zone.name}
                  </span>
                  <span
                    className="font-mono tabular-nums shrink-0"
                    style={{
                      color: stats.emergencyCount > 0 ? 'var(--sk-rose)' : stats.activeCount > 0 ? 'var(--sk-accent)' : 'var(--sk-text-muted)',
                    }}
                  >
                    {stats.activeCount} tiket aktif
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="sk-card p-5 space-y-3">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
            Laporan di {selectedZone.shortName}
          </h3>
          {selectedStats.items.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--sk-text-muted)' }}>
              Belum ada aspirasi tercatat di zona ini.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {selectedStats.items.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelectTicket(ticket)}
                  className="w-full text-left p-3 rounded-lg cursor-pointer"
                  style={{
                    backgroundColor: 'var(--sk-bg)',
                    border: '1px solid var(--sk-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-medium" style={{ color: 'var(--sk-accent)' }}>
                      {ticket.ticketCode}
                    </span>
                    <span
                      style={{
                        color:
                          ticket.status === 'Selesai'
                            ? 'var(--sk-emerald)'
                            : ticket.status === 'Eskalasi'
                            ? 'var(--sk-rose)'
                            : 'var(--sk-text-muted)',
                      }}
                    >
                      {ticket.status}
                    </span>
                  </div>
                  <div className="text-xs font-medium mt-1 line-clamp-2" style={{ color: 'var(--sk-text)' }}>
                    {ticket.title}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
