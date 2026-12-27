import { useEffect, useState } from 'react';
import { CampusMapView } from './components/CampusMapView';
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
  NavView,
  Ticket,
  TicketCategory,
  TicketStatus,
  UserSession,
} from './types';

const STORAGE_KEY_TICKETS = 'suarakampus_tickets_v2';
const STORAGE_KEY_THEME = 'suarakampus_theme_v1';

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
    if (raw === 'champagne' || raw === 'abyss' || raw === 'light') return raw;
  } catch {
    // ignore
  }
  return 'champagne';
}

function AppContent() {
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [theme, setTheme] = useState<AppTheme>(loadInitialTheme);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>(loadInitialTickets);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const [ticketFilterPreset, setTicketFilterPreset] = useState<{
    category: TicketCategory | 'all';
    keyword: string;
    zoneId: string | 'all';
    nonce: number;
  }>({ category: 'all', keyword: '', zoneId: 'all', nonce: 0 });

  const [user, setUser] = useState<UserSession | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'error' } | null>(null);

  const showToast = (message: string, kind: 'info' | 'error' = 'info') => {
    setToast({ message, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3400);
  };

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist local tickets
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_TICKETS, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  const handleEnterStaffMode = () => {
    setUser(LOCAL_STAFF_SESSION);
    showToast('Mode Petugas aktif. Siap dihubungkan ke Supabase Auth saat deploy.');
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
    showToast(`Status tiket diperbarui menjadi ${status}.`);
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
  }) => {
    setTicketFilterPreset({
      category: filter?.category ?? 'all',
      keyword: filter?.keyword ?? '',
      zoneId: filter?.zoneId ?? 'all',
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
        isOpenMobile={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        isCollapsed={sidebarCollapsed}
        ticketCount={tickets.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeView={activeView}
          onToggleMobileMenu={() => setSidebarOpenMobile(true)}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          user={user}
          authLoading={false}
          onSignIn={handleEnterStaffMode}
          onSignOut={handleExitStaffMode}
          tickets={tickets}
          onSelectTicket={(t) => setSelectedTicketId(t.id)}
        />

        <main className="flex-1 px-4 lg:px-6 pt-2 overflow-y-auto">
          <div className="max-w-[1440px] mx-auto w-full">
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
                onSelectTicket={(t) => setSelectedTicketId(t.id)}
                onToggleSupport={handleToggleSupport}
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
        onAddComment={handleAddComment}
        onRateTicket={handleRateTicket}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg no-print"
          style={{
            backgroundColor: toast.kind === 'error' ? 'var(--sk-rose)' : 'var(--sk-surface-elevated)',
            color: toast.kind === 'error' ? '#fff' : 'var(--sk-text)',
            border: `1px solid ${toast.kind === 'error' ? 'var(--sk-rose)' : 'var(--sk-border-strong)'}`,
          }}
        >
          {toast.message}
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
