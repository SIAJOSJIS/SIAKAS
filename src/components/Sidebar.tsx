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
import type { AppTheme, FontPreset, NavView } from '../types';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  fontPreset: FontPreset;
  onSelectFont: (font: FontPreset) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
  ticketCount: number;
  openCount: number;
}

interface NavGroup {
  label: string;
  items: { id: NavView; label: string; icon: typeof LayoutGrid }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [
      { id: 'dashboard', label: 'Dashboard Utama', icon: LayoutGrid },
      { id: 'submit', label: 'Kirim Aspirasi', icon: PenLine },
      { id: 'tickets', label: 'Daftar Tiket', icon: ClipboardList },
    ],
  },
  {
    label: 'Penanganan',
    items: [
      { id: 'map', label: 'Peta Kampus', icon: MapPin },
      { id: 'simulator', label: 'Simulator Dampak', icon: SlidersHorizontal },
      { id: 'staff', label: 'SDM & Disposisi', icon: Users },
    ],
  },
  {
    label: 'Publikasi',
    items: [{ id: 'reports', label: 'Bagikan & Laporan', icon: Share2 }],
  },
];

const THEME_OPTIONS: { id: AppTheme; label: string }[] = [
  { id: 'editorial', label: 'Kertas' },
  { id: 'kampus', label: 'Kampus' },
  { id: 'malam', label: 'Malam' },
];

const FONT_OPTIONS: { id: FontPreset; label: string; title: string }[] = [
  { id: 'fraunces', label: 'Fraunces', title: 'Fraunces + Plus Jakarta Sans' },
  { id: 'bricolage', label: 'Bricolage', title: 'Bricolage Grotesque + DM Sans' },
  { id: 'cormorant', label: 'Cormorant', title: 'Cormorant Garamond + Manrope' },
];

export function Sidebar({
  activeView,
  onSelectView,
  theme,
  onSelectTheme,
  fontPreset,
  onSelectFont,
  isOpenMobile,
  onCloseMobile,
  isCollapsed,
  ticketCount,
  openCount,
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
      {/* Display Wordmark */}
      <div
        className={`flex items-center ${isCollapsed ? 'justify-center px-3' : 'justify-between px-6'} h-[68px] shrink-0`}
        style={{ borderBottom: '1px solid var(--sk-border)' }}
      >
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 transition-opacity hover:opacity-80"
          aria-label="Kembali ke Dashboard Utama SuaraKampus"
        >
          {isCollapsed ? (
            <span
              className="font-serif font-bold text-2xl leading-none"
              style={{ color: 'var(--sk-text)' }}
            >
              S
            </span>
          ) : (
            <span
              className="font-serif font-bold text-[23px] tracking-tight leading-none whitespace-nowrap block"
              style={{ color: 'var(--sk-text)' }}
            >
              SuaraKampus
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 cursor-pointer"
          style={{ color: 'var(--sk-text-muted)' }}
          aria-label="Tutup menu navigasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grouped navigation */}
      <nav aria-label="Menu utama" className="flex-1 py-5 px-3 overflow-y-auto space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <div
                className="px-3 mb-2 text-[11px] font-semibold"
                style={{ color: 'var(--sk-text-subtle)' }}
              >
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } py-2.5 text-[13.5px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2`}
                    style={{
                      backgroundColor: isActive ? 'var(--sk-surface-elevated)' : 'transparent',
                      color: isActive ? 'var(--sk-text)' : 'var(--sk-text-muted)',
                      fontWeight: isActive ? 600 : 400,
                      borderRadius: 'var(--sk-radius)',
                    }}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.1 : 1.75} />
                      {!isCollapsed && (
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      )}
                    </span>
                    {!isCollapsed && item.id === 'tickets' && ticketCount > 0 && (
                      <span
                        className="text-xs font-mono tabular-nums"
                        style={{ color: isActive ? 'var(--sk-text)' : 'var(--sk-text-subtle)' }}
                        title={`${openCount} aktif dari ${ticketCount} total tiket`}
                      >
                        {ticketCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Appearance Controls: Theme + Font Pairing */}
      <div
        className={`${isCollapsed ? 'px-2' : 'px-4'} py-4 shrink-0 space-y-3.5`}
        style={{ borderTop: '1px solid var(--sk-border)' }}
      >
        {!isCollapsed ? (
          <>
            <div className="space-y-1.5">
              <div
                className="px-1 text-[11px] font-semibold"
                style={{ color: 'var(--sk-text-subtle)' }}
              >
                Tema Warna
              </div>
              <div
                className="grid grid-cols-3 p-0.5 gap-0.5"
                style={{
                  backgroundColor: 'var(--sk-bg)',
                  border: '1px solid var(--sk-border)',
                  borderRadius: 'var(--sk-radius)',
                }}
                role="group"
                aria-label="Pilihan tema warna"
              >
                {THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectTheme(opt.id)}
                      aria-pressed={active}
                      className="py-1.5 px-1.5 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap text-center"
                      style={{
                        backgroundColor: active ? 'var(--sk-accent)' : 'transparent',
                        color: active ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
                        borderRadius: '4px',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div
                className="px-1 text-[11px] font-semibold"
                style={{ color: 'var(--sk-text-subtle)' }}
              >
                Gaya Huruf
              </div>
              <div
                className="grid grid-cols-3 p-0.5 gap-0.5"
                style={{
                  backgroundColor: 'var(--sk-bg)',
                  border: '1px solid var(--sk-border)',
                  borderRadius: 'var(--sk-radius)',
                }}
                role="group"
                aria-label="Pilihan gaya huruf"
              >
                {FONT_OPTIONS.map((opt) => {
                  const active = fontPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectFont(opt.id)}
                      aria-pressed={active}
                      title={opt.title}
                      className="py-1.5 px-1 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap text-center"
                      style={{
                        backgroundColor: active ? 'var(--sk-surface-elevated)' : 'transparent',
                        color: active ? 'var(--sk-text)' : 'var(--sk-text-muted)',
                        borderRadius: '4px',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                const idx = THEME_OPTIONS.findIndex((o) => o.id === theme);
                onSelectTheme(THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length].id);
              }}
              className="w-full py-2 text-xs font-serif font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--sk-bg)',
                color: 'var(--sk-text)',
                border: '1px solid var(--sk-border)',
                borderRadius: 'var(--sk-radius)',
              }}
              aria-label="Ganti tema warna"
              title={`Tema: ${theme}`}
            >
              {theme === 'editorial' ? 'Kt' : theme === 'kampus' ? 'Km' : 'Ml'}
            </button>
            <button
              type="button"
              onClick={() => {
                const idx = FONT_OPTIONS.findIndex((o) => o.id === fontPreset);
                onSelectFont(FONT_OPTIONS[(idx + 1) % FONT_OPTIONS.length].id);
              }}
              className="w-full py-2 text-xs font-serif font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--sk-bg)',
                color: 'var(--sk-text)',
                border: '1px solid var(--sk-border)',
                borderRadius: 'var(--sk-radius)',
              }}
              aria-label="Ganti gaya huruf"
              title={`Huruf: ${fontPreset}`}
            >
              Aa
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ${
          isCollapsed ? 'w-[70px]' : 'w-[252px]'
        }`}
      >
        {sidebarBody}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[85vw] h-full z-10 sk-animate-view">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
