import { Bell, LogOut, Menu, PanelLeft, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { NavView, Ticket, UserSession } from '../types';
import { formatShortTimestamp, isTicketOverdue } from '../utils/analytics';

interface TopBarProps {
  activeView: NavView;
  onToggleMobileMenu: () => void;
  onToggleCollapse: () => void;
  onOpenCommand: () => void;
  user: UserSession | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const VIEW_TITLES: Record<NavView, string> = {
  dashboard: 'Ikhtisar Eksekutif',
  submit: 'Kirim Aspirasi',
  tickets: 'Arsip & Daftar Tiket',
  map: 'Denah & Peta Kampus',
  simulator: 'Simulator Dampak SLA',
  staff: 'SDM & Disposisi Unit',
  reports: 'Publikasi & Laporan',
};

export function TopBar({
  activeView,
  onToggleMobileMenu,
  onToggleCollapse,
  onOpenCommand,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  tickets,
  onSelectTicket,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const urgentItems = tickets
    .filter((t) => t.status !== 'Selesai' && (t.priority === 'Darurat' || isTicketOverdue(t)))
    .slice(0, 5);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header
      className="sticky top-0 z-30 no-print"
      style={{
        backgroundColor: 'var(--sk-bg)',
        borderBottom: '1px solid var(--sk-border)',
      }}
    >
      {/* Signature tri-color institutional band */}
      <div className="flex h-[4px] w-full" aria-hidden="true">
        <div className="w-[58%] transition-colors duration-200" style={{ backgroundColor: 'var(--sk-navy-band)' }} />
        <div className="w-[21%] transition-colors duration-200" style={{ backgroundColor: 'var(--sk-forest-band)' }} />
        <div className="w-[21%] transition-colors duration-200" style={{ backgroundColor: 'var(--sk-burgundy-band)' }} />
      </div>

      {/* Single-row flat header */}
      <div className="flex items-center justify-between gap-4 px-5 sm:px-8 lg:px-10 h-[64px]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 shrink-0 cursor-pointer"
            style={{
              color: 'var(--sk-text)',
              border: '1px solid var(--sk-border)',
              borderRadius: 'var(--sk-radius)',
            }}
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 shrink-0 cursor-pointer transition-colors hover:opacity-75"
            style={{ color: 'var(--sk-text-muted)' }}
            aria-label="Ciutkan atau lebarkan sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <span
            className="text-xs sm:text-sm font-medium truncate whitespace-nowrap"
            style={{ color: 'var(--sk-text-muted)' }}
          >
            {VIEW_TITLES[activeView]}
          </span>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* Quick Command Palette Trigger */}
          <button
            type="button"
            onClick={onOpenCommand}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--sk-surface)',
              color: 'var(--sk-text-muted)',
              border: '1px solid var(--sk-border)',
              borderRadius: 'var(--sk-radius)',
            }}
            aria-label="Buka pencarian cepat (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cari cepat</span>
            <kbd
              className="hidden md:inline font-mono text-[10px] px-1.5 py-0.5"
              style={{
                backgroundColor: 'var(--sk-surface-elevated)',
                color: 'var(--sk-text-subtle)',
                borderRadius: '3px',
              }}
            >
              Ctrl K
            </kbd>
          </button>

          {/* Notification bell */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 cursor-pointer transition-opacity hover:opacity-75"
              style={{ color: 'var(--sk-text)' }}
              aria-label={`Notifikasi prioritas (${urgentItems.length} laporan)`}
              aria-expanded={notifOpen}
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {urgentItems.length > 0 && (
                <span
                  className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 text-[10px] font-mono font-semibold flex items-center justify-center rounded-full"
                  style={{
                    backgroundColor: 'var(--sk-burgundy-band)',
                    color: '#f7f5f0',
                  }}
                >
                  {urgentItems.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="sk-card sk-animate-modal absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden z-50"
                role="dialog"
                aria-label="Daftar notifikasi prioritas"
              >
                <div
                  className="px-4 py-3 flex items-center justify-between"
                  style={{
                    backgroundColor: 'var(--sk-sidebar)',
                    borderBottom: '1px solid var(--sk-border)',
                  }}
                >
                  <span className="text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
                    Atensi Segera &amp; Lewat SLA
                  </span>
                  <span
                    className="text-xs font-mono tabular-nums"
                    style={{ color: 'var(--sk-rose)' }}
                  >
                    {urgentItems.length} tiket
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--sk-border)' }}>
                  {urgentItems.length === 0 ? (
                    <div className="p-4 text-xs" style={{ color: 'var(--sk-text-muted)' }}>
                      Tidak ada laporan darurat atau melewati SLA saat ini.
                    </div>
                  ) : (
                    urgentItems.map((ticket) => (
                      <button
                        key={ticket.id}
                        type="button"
                        onClick={() => {
                          onSelectTicket(ticket);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left px-4 py-3 sk-hover-row cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-medium" style={{ color: 'var(--sk-text)' }}>
                            {ticket.ticketCode}
                          </span>
                          <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-subtle)' }}>
                            {formatShortTimestamp(ticket.createdAt)}
                          </span>
                        </div>
                        <div
                          className="text-xs font-medium mt-1 line-clamp-2"
                          style={{ color: 'var(--sk-text)' }}
                        >
                          {ticket.title}
                        </div>
                        <div className="text-[11px] mt-1" style={{ color: 'var(--sk-rose)' }}>
                          {ticket.category} · {ticket.status}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <span
            className="hidden sm:block h-5 w-px"
            style={{ backgroundColor: 'var(--sk-border)' }}
            aria-hidden="true"
          />

          {user ? (
            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-serif font-bold shrink-0"
                style={{
                  backgroundColor: 'var(--sk-accent)',
                  color: 'var(--sk-accent-ink)',
                }}
                aria-hidden="true"
              >
                {user.displayName.charAt(0).toUpperCase()}
              </span>
              <span
                className="hidden md:inline text-xs font-medium max-w-[140px] truncate"
                style={{ color: 'var(--sk-text)' }}
                title={user.displayName}
              >
                {user.displayName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="sk-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                aria-label="Keluar dari mode petugas"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="sk-btn-primary px-4 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {authLoading ? 'Memuat...' : 'Masuk Petugas'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
