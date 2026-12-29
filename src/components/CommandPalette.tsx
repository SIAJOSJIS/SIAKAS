import {
  ArrowRight,
  ClipboardList,
  LayoutGrid,
  MapPin,
  Palette,
  PenLine,
  Search,
  Share2,
  SlidersHorizontal,
  Type,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppTheme, FontPreset, NavView, Ticket } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tickets: Ticket[];
  theme: AppTheme;
  fontPreset: FontPreset;
  onSelectView: (view: NavView) => void;
  onSelectTicket: (ticket: Ticket) => void;
  onSelectTheme: (theme: AppTheme) => void;
  onSelectFont: (font: FontPreset) => void;
}

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  icon: typeof LayoutGrid;
  active?: boolean;
  action: () => void;
}

const FONT_META: { id: FontPreset; label: string; sample: string }[] = [
  { id: 'fraunces', label: 'Fraunces & Plus Jakarta', sample: 'Editorial hangat' },
  { id: 'bricolage', label: 'Bricolage & DM Sans', sample: 'Modern ekspresif' },
  { id: 'cormorant', label: 'Cormorant & Manrope', sample: 'Klasik institusional' },
];

const THEME_META: { id: AppTheme; label: string; subtitle: string }[] = [
  { id: 'editorial', label: 'Tema Kertas', subtitle: 'Gading hangat & biru tua' },
  { id: 'kampus', label: 'Tema Kampus', subtitle: 'Abu bersih & hijau teal' },
  { id: 'malam', label: 'Tema Malam', subtitle: 'Ruang baca gelap hangat' },
];

export function CommandPalette({
  open,
  onClose,
  tickets,
  theme,
  fontPreset,
  onSelectView,
  onSelectTicket,
  onSelectTheme,
  onSelectFont,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const navItems: PaletteItem[] = [
      { id: 'nav-dashboard', group: 'Navigasi', title: 'Dashboard Utama', subtitle: 'Ikhtisar metrik & tren', icon: LayoutGrid, action: () => onSelectView('dashboard') },
      { id: 'nav-submit', group: 'Navigasi', title: 'Kirim Aspirasi Baru', subtitle: 'Buat laporan publik atau anonim', icon: PenLine, action: () => onSelectView('submit') },
      { id: 'nav-tickets', group: 'Navigasi', title: 'Daftar Tiket & Kanban', subtitle: 'Cari, dukung, dan ubah status', icon: ClipboardList, action: () => onSelectView('tickets') },
      { id: 'nav-map', group: 'Navigasi', title: 'Peta & Denah Kampus', subtitle: 'Filter per lantai dan gedung', icon: MapPin, action: () => onSelectView('map') },
      { id: 'nav-simulator', group: 'Navigasi', title: 'Simulator Dampak SLA', subtitle: 'Uji skenario kapasitas petugas', icon: SlidersHorizontal, action: () => onSelectView('simulator') },
      { id: 'nav-staff', group: 'Navigasi', title: 'SDM & Disposisi Unit', subtitle: 'Lihat beban kerja petugas', icon: Users, action: () => onSelectView('staff') },
      { id: 'nav-reports', group: 'Navigasi', title: 'Bagikan & Laporan', subtitle: 'Ekspor CSV, JSON, atau cetak', icon: Share2, action: () => onSelectView('reports') },
    ];

    const styleItems: PaletteItem[] = [
      ...FONT_META.map((f) => ({
        id: `font-${f.id}`,
        group: 'Tipografi',
        title: f.label,
        subtitle: f.sample,
        icon: Type,
        active: fontPreset === f.id,
        action: () => onSelectFont(f.id),
      })),
      ...THEME_META.map((t) => ({
        id: `theme-${t.id}`,
        group: 'Tema Warna',
        title: t.label,
        subtitle: t.subtitle,
        icon: Palette,
        active: theme === t.id,
        action: () => onSelectTheme(t.id),
      })),
    ];

    const matchedTickets: PaletteItem[] = tickets
      .filter((t) => {
        if (!q) return false;
        const hay = `${t.ticketCode} ${t.title} ${t.category} ${t.zoneName} ${t.status}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6)
      .map((t) => ({
        id: `ticket-${t.id}`,
        group: 'Tiket',
        title: t.title,
        subtitle: `${t.ticketCode} · ${t.category} · ${t.status}`,
        icon: ArrowRight,
        action: () => onSelectTicket(t),
      }));

    if (!q) {
      const recentTickets: PaletteItem[] = tickets.slice(0, 3).map((t) => ({
        id: `recent-${t.id}`,
        group: 'Tiket Terbaru',
        title: t.title,
        subtitle: `${t.ticketCode} · ${t.zoneName} · ${t.status}`,
        icon: ArrowRight,
        action: () => onSelectTicket(t),
      }));
      return [...navItems, ...recentTickets, ...styleItems];
    }

    const filteredNav = navItems.filter((item) =>
      `${item.title} ${item.subtitle ?? ''}`.toLowerCase().includes(q)
    );
    const filteredStyle = styleItems.filter((item) =>
      `${item.title} ${item.subtitle ?? ''} ${item.group}`.toLowerCase().includes(q)
    );

    return [...matchedTickets, ...filteredNav, ...filteredStyle];
  }, [query, tickets, theme, fontPreset, onSelectView, onSelectTicket, onSelectTheme, onSelectFont]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  let lastGroup = '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat dan aksi"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="sk-card sk-animate-modal relative z-10 w-full max-w-xl overflow-hidden"
        style={{ backgroundColor: 'var(--sk-surface)' }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3.5"
          style={{ borderBottom: '1px solid var(--sk-border)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--sk-text-subtle)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tiket, pindah halaman, ganti font atau tema..."
            className="flex-1 bg-transparent text-sm focus:outline-none min-w-0"
            style={{ color: 'var(--sk-text)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 cursor-pointer transition-opacity hover:opacity-70"
            style={{ color: 'var(--sk-text-subtle)' }}
            aria-label="Tutup pencarian cepat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto py-2">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm" style={{ color: 'var(--sk-text-muted)' }}>
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              const showGroupHeader = item.group !== lastGroup;
              lastGroup = item.group;

              return (
                <div key={item.id}>
                  {showGroupHeader && (
                    <div
                      className="px-4 pt-3 pb-1 text-[11px] font-semibold"
                      style={{ color: 'var(--sk-text-subtle)' }}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--sk-accent-soft)' : 'transparent',
                    }}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: isSelected ? 'var(--sk-accent)' : 'var(--sk-text-muted)' }}
                        strokeWidth={1.75}
                      />
                      <span className="min-w-0">
                        <span
                          className="block text-sm font-medium truncate"
                          style={{ color: 'var(--sk-text)' }}
                        >
                          {item.title}
                        </span>
                        {item.subtitle && (
                          <span
                            className="block text-xs truncate"
                            style={{ color: 'var(--sk-text-subtle)' }}
                          >
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                    </span>
                    {item.active && (
                      <span
                        className="text-[11px] font-medium shrink-0"
                        style={{ color: 'var(--sk-emerald)' }}
                      >
                        Aktif
                      </span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div
          className="px-4 py-2.5 flex items-center justify-between gap-3 text-[11px]"
          style={{
            backgroundColor: 'var(--sk-sidebar)',
            borderTop: '1px solid var(--sk-border)',
            color: 'var(--sk-text-subtle)',
          }}
        >
          <span>Gunakan panah atas/bawah dan Enter untuk memilih</span>
          <span className="font-mono shrink-0">Esc untuk tutup</span>
        </div>
      </div>
    </div>
  );
}
