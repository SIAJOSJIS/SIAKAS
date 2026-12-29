import { useCallback, useEffect, useState } from 'react';
import { CampusMapView } from './components/CampusMapView';
import { CommandPalette } from './components/CommandPalette';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ReportsView } from './components/ReportsView';
import { Sidebar } from './components/Sidebar';
import { SimulatorView } from './components/SimulatorView';
import { StaffView } from './components/StaffView';
import { SubmitView } from './components/SubmitView';
import { TicketDrawer } from './components/TicketDrawer';
import { TicketsView } from './components/TicketsView';
import { TopBar } from './components/TopBar';
import { createSeedTickets } from './data/seed';
import type {
  AppTheme,
  FontPreset,
  NavView,
  Ticket,
  TicketCategory,
  TicketStatus,
  UserSession,
} from './types';

const STORAGE_KEY_TICKETS = 'suarakampus_tickets_v2';
const STORAGE_KEY_THEME = 'suarakampus_theme_v2';
const STORAGE_KEY_FONT = 'suarakampus_font_v1';

const LOCAL_STAFF_SESSION: UserSession = {
  uid: 'local-staff',
  displayName: 'Petugas Kampus',
  email: '',
  photoURL: null,
  role: 'admin',
  emailVerified: true,
};

function loadInitialTickets(): Ticket[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_TICKETS);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as Ticket[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return createSeedTickets(new Date());
}

function loadInitialTheme(): AppTheme {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (raw === 'editorial' || raw === 'kampus' || raw === 'malam') return raw;
  } catch {
    // ignore
  }
  return 'editorial';
}

function loadInitialFont(): FontPreset {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_FONT);
    if (raw === 'fraunces' || raw === 'bricolage' || raw === 'cormorant') return raw;
  } catch {
    // ignore
  }
  return 'fraunces';
}

interface ToastState {
  message: string;
  kind: 'info' | 'error';
  onUndo?: () => void;
}

function AppContent() {
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [theme, setTheme] = useState<AppTheme>(loadInitialTheme);
  const [fontPreset, setFontPreset] = useState<FontPreset>(loadInitialFont);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>(loadInitialTickets);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const [ticketFilterPreset, setTicketFilterPreset] = useState<{
    category: TicketCategory | 'all';
    keyword: string;
    zoneId: string | 'all';
    status: TicketStatus | 'all';
    overdueOnly: boolean;
    nonce: number;
  }>({ category: 'all', keyword: '', zoneId: 'all', status: 'all', overdueOnly: false, nonce: 0 });

  const [user, setUser] = useState<UserSession | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, kind: 'info' | 'error' = 'info', onUndo?: () => void) => {
      setToast({ message, kind, onUndo });
      window.setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, onUndo ? 4800 : 3200);
    },
    []
  );

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'malam') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Apply font pairing attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-font', fontPreset);
    try {
      window.localStorage.setItem(STORAGE_KEY_FONT, fontPreset);
    } catch {
      // ignore
    }
  }, [fontPreset]);

  // Persist local tickets
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_TICKETS, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;
  const openCount = tickets.filter((t) => t.status !== 'Selesai').length;

  const handleEnterStaffMode = () => {
    setUser(LOCAL_STAFF_SESSION);
    showToast('Mode Petugas aktif.');
  };

  const handleExitStaffMode = () => {
    setUser(null);
    showToast('Kembali ke Mode Publik.');
  };

  const handleCreateTicket = async (
    payload: Omit<Ticket, 'id' | 'comments' | 'createdAt' | 'updatedAt' | 'supportedByMe'>
  ): Promise<Ticket> => {
    const nowIso = new Date().toISOString();
    const newTicket: Ticket = {
      ...payload,
      id: `tk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      supportedByMe: true,
      comments: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setTickets((prev) => [newTicket, ...prev]);
    showToast(`Tiket ${payload.ticketCode} berhasil dibuat.`);
    return newTicket;
  };

  const handleToggleSupport = (ticket: Ticket) => {
    const nextSupported = !Boolean(ticket.supportedByMe);
    const nextCount = nextSupported
      ? ticket.supportCount + 1
      : Math.max(0, ticket.supportCount - 1);

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? { ...t, supportedByMe: nextSupported, supportCount: nextCount }
          : t
      )
    );
  };

  const handleUpdateStatus = (
    ticketId: string,
    status: TicketStatus,
    assignedUnit?: string,
    assignedStaffId?: string
  ) => {
    const prevTicket = tickets.find((t) => t.id === ticketId);
    const nowIso = new Date().toISOString();
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              assignedUnit: assignedUnit ?? t.assignedUnit,
              assignedStaffId: assignedStaffId ?? t.assignedStaffId,
              updatedAt: nowIso,
            }
          : t
      )
    );

    if (prevTicket) {
      showToast(`Status ${prevTicket.ticketCode} diubah ke ${status}.`, 'info', () => {
        setTickets((prev) => prev.map((t) => (t.id === ticketId ? prevTicket : t)));
        setToast(null);
      });
    }
  };

  const handleDeleteTicket = (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
    setSelectedTicketId(null);
    showToast(`Tiket ${target.ticketCode} dihapus.`, 'info', () => {
      setTickets((prev) => [target, ...prev]);
      setToast(null);
    });
  };

  const handleAddComment = async (ticketId: string, message: string) => {
    const newComment = {
      id: `cm-${Date.now()}`,
      authorId: user?.uid ?? 'local-user',
      authorName: user?.displayName ?? 'Pengguna Publik',
      authorRole: user?.role ?? 'student',
      message,
      createdAt: new Date().toISOString(),
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId ? { ...t, comments: [...t.comments, newComment] } : t
      )
    );
  };

  const handleRateTicket = (ticketId: string, rating: number) => {
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, rating } : t)));
    showToast(`Terima kasih atas penilaian ${rating}/5 bintang.`);
  };

  const goTicketsWithFilter = (filter?: {
    category?: TicketCategory | 'all';
    keyword?: string;
    zoneId?: string | 'all';
    status?: TicketStatus | 'all';
    overdueOnly?: boolean;
  }) => {
    setTicketFilterPreset({
      category: filter?.category ?? 'all',
      keyword: filter?.keyword ?? '',
      zoneId: filter?.zoneId ?? 'all',
      status: filter?.status ?? 'all',
      overdueOnly: filter?.overdueOnly ?? false,
      nonce: Date.now(),
    });
    setActiveView('tickets');
  };

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--sk-bg)', color: 'var(--sk-text)' }}
    >
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        theme={theme}
        onSelectTheme={setTheme}
        fontPreset={fontPreset}
        onSelectFont={setFontPreset}
        isOpenMobile={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        isCollapsed={sidebarCollapsed}
        ticketCount={tickets.length}
        openCount={openCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeView={activeView}
          onToggleMobileMenu={() => setSidebarOpenMobile(true)}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onOpenCommand={() => setCommandOpen(true)}
          user={user}
          authLoading={false}
          onSignIn={handleEnterStaffMode}
          onSignOut={handleExitStaffMode}
          tickets={tickets}
          onSelectTicket={(t) => setSelectedTicketId(t.id)}
        />

        <main className="flex-1 px-5 sm:px-8 lg:px-10 py-6 overflow-y-auto">
          <div key={activeView} className="max-w-[1280px] mx-auto w-full sk-animate-view">
            {activeView === 'dashboard' && (
              <DashboardView
                tickets={tickets}
                onGoSubmit={() => setActiveView('submit')}
                onGoTickets={goTicketsWithFilter}
                onSelectTicket={(t) => setSelectedTicketId(t.id)}
              />
            )}

            {activeView === 'submit' && (
              <SubmitView
                user={user}
                onCreateTicket={handleCreateTicket}
                onGoTickets={() => goTicketsWithFilter()}
                onSelectTicket={(t) => setSelectedTicketId(t.id)}
              />
            )}

            {activeView === 'tickets' && (
              <TicketsView
                key={ticketFilterPreset.nonce}
                tickets={tickets}
                initialCategory={ticketFilterPreset.category}
                initialKeyword={ticketFilterPreset.keyword}
                initialZoneId={ticketFilterPreset.zoneId}
                initialStatus={ticketFilterPreset.status}
                initialOverdueOnly={ticketFilterPreset.overdueOnly}
                onSelectTicket={(t) => setSelectedTicketId(t.id)}
                onToggleSupport={handleToggleSupport}
                onUpdateStatus={handleUpdateStatus}
                onGoSubmit={() => setActiveView('submit')}
              />
            )}

            {activeView === 'map' && (
              <CampusMapView
                tickets={tickets}
                onSelectTicket={(t) => setSelectedTicketId(t.id)}
                onGoTicketsByZone={(zoneId) => goTicketsWithFilter({ zoneId })}
              />
            )}

            {activeView === 'simulator' && <SimulatorView tickets={tickets} />}

            {activeView === 'staff' && (
              <StaffView
                tickets={tickets}
                onFilterByCategory={(category) => goTicketsWithFilter({ category })}
              />
            )}

            {activeView === 'reports' && <ReportsView tickets={tickets} />}
          </div>
        </main>
      </div>

      <TicketDrawer
        ticket={selectedTicket}
        user={user}
        onClose={() => setSelectedTicketId(null)}
        onToggleSupport={handleToggleSupport}
        onUpdateStatus={handleUpdateStatus}
        onDeleteTicket={handleDeleteTicket}
        onAddComment={handleAddComment}
        onRateTicket={handleRateTicket}
        onCopyCode={(code) => showToast(`Kode ${code} disalin ke clipboard.`)}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        tickets={tickets}
        theme={theme}
        fontPreset={fontPreset}
        onSelectView={setActiveView}
        onSelectTicket={(t) => setSelectedTicketId(t.id)}
        onSelectTheme={(nextTheme) => {
          setTheme(nextTheme);
          showToast(`Tema diubah ke ${nextTheme === 'editorial' ? 'Kertas' : nextTheme === 'kampus' ? 'Kampus' : 'Malam'}.`);
        }}
        onSelectFont={(nextFont) => {
          setFontPreset(nextFont);
          showToast(`Gaya huruf diubah ke ${nextFont === 'fraunces' ? 'Fraunces & Plus Jakarta' : nextFont === 'bricolage' ? 'Bricolage & DM Sans' : 'Cormorant & Manrope'}.`);
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-4 py-2.5 text-xs font-medium flex items-center gap-3 sk-animate-modal no-print"
          style={{
            backgroundColor: toast.kind === 'error' ? 'var(--sk-rose)' : 'var(--sk-accent)',
            color: toast.kind === 'error' ? '#f7f5f0' : 'var(--sk-accent-ink)',
            border: `1px solid ${toast.kind === 'error' ? 'var(--sk-rose)' : 'var(--sk-accent)'}`,
            borderRadius: 'var(--sk-radius)',
          }}
        >
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="underline underline-offset-2 font-semibold cursor-pointer hover:opacity-80"
            >
              Urungkan
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
