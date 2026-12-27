import {
  ClipboardList,
  LayoutGrid,
  MapPin,
  PenLine,
  Share2,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import type { AppTheme, NavView } from '../types';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
  cloudConnected: boolean;
  ticketCount: number;
}

const NAV_ITEMS: { id: NavView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard Utama', icon: LayoutGrid },
  { id: 'submit', label: 'Kirim Aspirasi', icon: PenLine },
  { id: 'tickets', label: 'Daftar Tiket', icon: ClipboardList },
  { id: 'map', label: 'Peta Kampus', icon: MapPin },
  { id: 'simulator', label: 'Simulator Dampak', icon: SlidersHorizontal },
  { id: 'staff', label: 'SDM & Disposisi', icon: Users },
  { id: 'reports', label: 'Bagikan & Laporan', icon: Share2 },
];

const THEME_OPTIONS: { id: AppTheme; label: string }[] = [
  { id: 'champagne', label: 'Champagne' },
  { id: 'abyss', label: 'Abyss' },
  { id: 'light', label: 'Light' },
];

export function Sidebar({
  activeView,
  onSelectView,
  theme,
  onSelectTheme,
  isOpenMobile,
  onCloseMobile,
  isCollapsed,
  cloudConnected,
  ticketCount,
}: SidebarProps) {
  const handleNav = (id: NavView) => {
    onSelectView(id);
    onCloseMobile();
  };

  const sidebarBody = (
    <div
      className="flex flex-col h-full select-none"
      style={{
        backgroundColor: 'var(--sk-sidebar)',
        borderRight: '1px solid var(--sk-border)',
      }}
    >
      {/* Brand header */}
      <div className="flex items-center justify-between gap-3 px-4 py-5">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-3 text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-lg"
          aria-label="Kembali ke Dashboard Utama SuaraKampus"
        >
          <span
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 font-serif italic font-bold text-base tracking-tight"
            style={{
              backgroundColor: 'var(--sk-accent)',
              color: 'var(--sk-accent-ink)',
            }}
          >
            S
          </span>
          {!isCollapsed && (
            <div className="min-w-0">
              <div
                className="text-sm font-semibold leading-tight truncate"
                style={{ color: 'var(--sk-text)' }}
              >
                SuaraKampus
              </div>
              <div
                className="text-xs leading-tight truncate mt-0.5"
                style={{ color: 'var(--sk-text-muted)' }}
              >
                Sistem Aspirasi Kampus
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg cursor-pointer"
          style={{ color: 'var(--sk-text-muted)' }}
          aria-label="Tutup menu navigasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav aria-label="Menu utama" className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={isActive ? 'page' : undefined}
              title={isCollapsed ? item.label : undefined}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2`}
              style={{
                backgroundColor: isActive ? 'var(--sk-surface-elevated)' : 'transparent',
                color: isActive ? 'var(--sk-accent)' : 'var(--sk-text-muted)',
              }}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </span>
              {!isCollapsed && item.id === 'tickets' && ticketCount > 0 && (
                <span
                  className="text-xs font-mono tabular-nums"
                  style={{ color: isActive ? 'var(--sk-accent)' : 'var(--sk-text-subtle)' }}
                >
                  {ticketCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Theme Switcher & Sync Status */}
      <div
        className="px-3 pb-4 pt-3 space-y-3"
        style={{ borderTop: '1px solid var(--sk-border)' }}
      >
        {!isCollapsed ? (
          <>
            <div
              className="grid grid-cols-[1.3fr_0.9fr_0.8fr] gap-1 p-1 rounded-lg"
              style={{
                backgroundColor: 'var(--sk-bg)',
                border: '1px solid var(--sk-border)',
              }}
              role="group"
              aria-label="Pilihan tema tampilan"
            >
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectTheme(opt.id)}
                    aria-pressed={active}
                    className="py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap text-center"
                    style={{
                      backgroundColor: active ? 'var(--sk-surface-elevated)' : 'transparent',
                      color: active ? 'var(--sk-text)' : 'var(--sk-text-muted)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="px-1 space-y-1">
              <div className="text-xs" style={{ color: 'var(--sk-text-subtle)' }}>
                {cloudConnected ? 'Penyimpanan Cloud Aktif' : 'Penyimpanan Lokal Siap'}
              </div>
              <div
                className="inline-flex items-center gap-1.5 text-xs font-medium"
                style={{ color: cloudConnected ? 'var(--sk-emerald)' : 'var(--sk-accent)' }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: cloudConnected ? 'var(--sk-emerald)' : 'var(--sk-accent)',
                  }}
                />
                <span>{cloudConnected ? 'Cloud Sync: Terhubung' : 'Mode Lokal · Pratinjau'}</span>
              </div>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() =>
              onSelectTheme(
                theme === 'champagne' ? 'abyss' : theme === 'abyss' ? 'light' : 'champagne'
              )
            }
            className="w-full py-2 rounded-lg text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--sk-bg)',
              color: 'var(--sk-accent)',
              border: '1px solid var(--sk-border)',
            }}
            aria-label="Ganti tema tampilan"
            title={`Tema: ${theme}`}
          >
            {theme[0].toUpperCase()}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-all duration-200 ${
          isCollapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[268px] max-w-[85vw] h-full z-10">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
