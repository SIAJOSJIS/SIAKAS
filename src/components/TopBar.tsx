import { Bell, LogOut, Menu, PanelLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { NavView, Ticket, UserSession } from '../types';
import { formatShortTimestamp, isTicketOverdue } from '../utils/analytics';

interface TopBarProps {
  activeView: NavView;
  onToggleMobileMenu: () => void;
  onToggleCollapse: () => void;
  user: UserSession | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const VIEW_META: Record<NavView, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard Utama', subtitle: 'Sistem Aspirasi & Pelaporan Terpadu' },
  submit: { title: 'Kirim Aspirasi', subtitle: 'Sampaikan laporan atau usulan kampus Anda' },
  tickets: { title: 'Daftar Tiket', subtitle: 'Pantau status, dukungan, dan tindak lanjut' },
  map: { title: 'Peta Kampus', subtitle: 'Distribusi aspirasi per gedung dan area' },
  simulator: { title: 'Simulator Dampak', subtitle: 'Proyeksi SLA berdasarkan kapasitas unit' },
  staff: { title: 'SDM & Disposisi', subtitle: 'Direktori unit kerja dan beban penanganan' },
  reports: { title: 'Bagikan & Laporan', subtitle: 'Ringkasan eksekutif dan ekspor data' },
};

export function TopBar({
  activeView,
  onToggleMobileMenu,
  onToggleCollapse,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  tickets,
  onSelectTicket,
}: TopBarProps) {
  const meta = VIEW_META[activeView];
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
      className="sticky top-0 z-30 px-4 lg:px-6 pt-3 pb-2 no-print"
      style={{ backgroundColor: 'var(--sk-bg)' }}
    >
      <div className="sk-card flex items-center justify-between gap-4 px-4 py-2.5">
        {/* Left: toggle + page heading */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 rounded-lg shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--sk-surface-elevated)',
              color: 'var(--sk-text-muted)',
              border: '1px solid var(--sk-border)',
            }}
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-2 rounded-lg shrink-0 cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--sk-surface-elevated)',
              color: 'var(--sk-text-muted)',
              border: '1px solid var(--sk-border)',
            }}
            aria-label="Ciutkan atau lebarkan sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1
              className="text-sm sm:text-base font-semibold leading-tight truncate"
              style={{ color: 'var(--sk-text)' }}
            >
              {meta.title}
            </h1>
            <p
              className="text-xs truncate leading-tight hidden sm:block mt-0.5"
              style={{ color: 'var(--sk-text-muted)' }}
            >
              {meta.subtitle}
            </p>
          </div>
        </div>

        {/* Right: notifications, mode label, auth button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 rounded-lg cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--sk-surface-elevated)',
                color: 'var(--sk-text-muted)',
                border: '1px solid var(--sk-border)',
              }}
              aria-label={`Notifikasi prioritas (${urgentItems.length} laporan)`}
              aria-expanded={notifOpen}
            >
              <Bell className="w-4 h-4" />
              {urgentItems.length > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-semibold flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--sk-rose)',
                    color: '#fff',
                  }}
                >
                  {urgentItems.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="sk-card absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] shadow-xl overflow-hidden z-50"
                role="dialog"
                aria-label="Daftar notifikasi prioritas"
              >
                <div
                  className="px-4 py-3 flex items-center justify-between"
                  style={{ borderBottom: '1px solid var(--sk-border)' }}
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
                        className="w-full text-left px-4 py-3 hover:opacity-90 transition-opacity cursor-pointer"
                        style={{ backgroundColor: 'transparent' }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono" style={{ color: 'var(--sk-accent)' }}>
                            {ticket.ticketCode}
                          </span>
                          <span style={{ color: 'var(--sk-text-subtle)' }}>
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
            className="hidden sm:inline-flex items-center text-xs font-medium px-2.5 py-1.5 rounded-lg whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--sk-emerald-soft)',
              color: 'var(--sk-emerald)',
            }}
          >
            {user?.role === 'admin' ? 'Petugas' : 'Publik'}
          </span>

          {user ? (
            <div className="flex items-center gap-2 shrink-0">
              <span
                className="hidden md:inline text-xs font-medium max-w-[130px] truncate"
                style={{ color: 'var(--sk-text)' }}
                title={user.displayName}
              >
                {user.displayName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="sk-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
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
              className="sk-btn-primary px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {authLoading ? 'Memuat...' : 'Masuk Petugas'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
