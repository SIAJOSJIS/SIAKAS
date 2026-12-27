import { onAuthStateChanged } from 'firebase/auth';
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
import {
  addCloudComment,
  ADMIN_EMAIL,
  auth,
  createCloudTicket,
  ensureUserProfile,
  fetchTicketComments,
  signInWithGoogle,
  signOutUser,
  subscribePublicTickets,
  testConnection,
  toggleCloudSupport,
  updateCloudTicketStatus,
} from './firebase/client';
import type {
  AppTheme,
  NavView,
  Ticket,
  TicketCategory,
  TicketStatus,
  UserSession,
} from './types';

const STORAGE_KEY_TICKETS = 'suarakampus_tickets_v1';
const STORAGE_KEY_THEME = 'suarakampus_theme_v1';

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
  const [cloudTickets, setCloudTickets] = useState<Ticket[]>([]);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const [ticketFilterPreset, setTicketFilterPreset] = useState<{
    category: TicketCategory | 'all';
    keyword: string;
    zoneId: string | 'all';
    nonce: number;
  }>({ category: 'all', keyword: '', zoneId: 'all', nonce: 0 });

  const [user, setUser] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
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

  // Test Firestore connectivity & auth state
  useEffect(() => {
    void testConnection();
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const email = fbUser.email ?? '';
        const role =
          email.toLowerCase() === ADMIN_EMAIL.toLowerCase() && fbUser.emailVerified
            ? 'admin'
            : await ensureUserProfile(fbUser.uid, fbUser.displayName ?? 'Mahasiswa', email);
        setUser({
          uid: fbUser.uid,
          displayName: fbUser.displayName ?? 'Mahasiswa',
          email,
          photoURL: fbUser.photoURL,
          role,
          emailVerified: fbUser.emailVerified,
        });
      } else {
        setUser(null);
        setCloudConnected(false);
        setCloudTickets([]);
      }
    });
    return () => unsubAuth();
  }, []);

  // Live Firestore public tickets subscription when signed in
  useEffect(() => {
    if (!user) return;
    const unsub = subscribePublicTickets(
      (items) => {
        setCloudConnected(true);
        setCloudTickets(items);
      },
      () => {
        setCloudConnected(false);
      }
    );
    return () => unsub();
  }, [user]);

  // Merge cloud tickets with local tickets (cloud takes precedence by ticketCode)
  const mergedTickets = (() => {
    if (cloudTickets.length === 0) return tickets;
    const map = new Map<string, Ticket>();
    for (const t of tickets) map.set(t.ticketCode, t);
    for (const ct of cloudTickets) {
      const existing = map.get(ct.ticketCode);
      map.set(ct.ticketCode, {
        ...ct,
        comments: ct.comments.length > 0 ? ct.comments : existing?.comments ?? [],
        supportedByMe: existing?.supportedByMe ?? ct.supportedByMe,
      });
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  })();

  const selectedTicket = mergedTickets.find((t) => t.id === selectedTicketId) ?? null;

  // Load cloud comments when opening a cloud ticket drawer
  useEffect(() => {
    if (!selectedTicket || selectedTicket.id.startsWith('seed-') || selectedTicket.id.startsWith('local-')) {
      return;
    }
    if (!user) return;
    let active = true;
    void fetchTicketComments(selectedTicket.id).then((comments) => {
      if (!active || comments.length === 0) return;
      setCloudTickets((prev) =>
        prev.map((t) => (t.id === selectedTicket.id ? { ...t, comments } : t))
      );
    });
    return () => {
      active = false;
    };
  }, [selectedTicket?.id, user]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      showToast('Berhasil masuk dengan akun Google.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Tidak dapat membuka login Google di browser ini.', 'error');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      showToast('Anda telah keluar dari akun.');
    } catch {
      showToast('Gagal keluar dari akun.', 'error');
    }
  };

  const handleCreateTicket = async (
    payload: Omit<Ticket, 'id' | 'comments' | 'createdAt' | 'updatedAt' | 'supportedByMe'>
  ): Promise<Ticket> => {
    const nowIso = new Date().toISOString();
    let createdId = `local-${Date.now()}`;

    if (user && user.emailVerified) {
      try {
        createdId = await createCloudTicket(payload);
        showToast(`Tiket ${payload.ticketCode} tersimpan ke Cloud.`);
      } catch {
        showToast('Disimpan di perangkat lokal (sinkron cloud tertunda).', 'info');
      }
    } else {
      showToast(`Tiket ${payload.ticketCode} berhasil dibuat.`);
    }

    const newTicket: Ticket = {
      ...payload,
      id: createdId,
      supportedByMe: true,
      comments: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setTickets((prev) => [newTicket, ...prev]);
    return newTicket;
  };

  const handleToggleSupport = (ticket: Ticket) => {
    const currentlySupported = Boolean(ticket.supportedByMe);
    const nextSupported = !currentlySupported;
    const nextCount = nextSupported
      ? ticket.supportCount + 1
      : Math.max(0, ticket.supportCount - 1);

    setTickets((prev) =>
      prev.map((t) =>
        t.ticketCode === ticket.ticketCode
          ? { ...t, supportedByMe: nextSupported, supportCount: nextCount }
          : t
      )
    );
    setCloudTickets((prev) =>
      prev.map((t) =>
        t.ticketCode === ticket.ticketCode
          ? { ...t, supportedByMe: nextSupported, supportCount: nextCount }
          : t
      )
    );

    if (user && user.emailVerified && !ticket.id.startsWith('seed-') && !ticket.id.startsWith('local-')) {
      void toggleCloudSupport(ticket, currentlySupported).catch(() => {
        showToast('Perubahan dukungan tersimpan lokal.', 'info');
      });
    }
  };

  const handleUpdateStatus = (
    ticketId: string,
    status: TicketStatus,
    assignedUnit?: string,
    assignedStaffId?: string
  ) => {
    const nowIso = new Date().toISOString();
    const patch = (t: Ticket) =>
      t.id === ticketId
        ? {
            ...t,
            status,
            assignedUnit: assignedUnit ?? t.assignedUnit,
            assignedStaffId: assignedStaffId ?? t.assignedStaffId,
            updatedAt: nowIso,
          }
        : t;

    setTickets((prev) => prev.map(patch));
    setCloudTickets((prev) => prev.map(patch));
    showToast(`Status tiket diperbarui menjadi ${status}.`);

    if (
      user &&
      user.role === 'admin' &&
      !ticketId.startsWith('seed-') &&
      !ticketId.startsWith('local-')
    ) {
      void updateCloudTicketStatus(ticketId, status, assignedUnit, assignedStaffId).catch(() => {
        showToast('Gagal menyinkronkan status ke cloud.', 'error');
      });
    }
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

    const append = (t: Ticket) =>
      t.id === ticketId ? { ...t, comments: [...t.comments, newComment] } : t;

    setTickets((prev) => prev.map(append));
    setCloudTickets((prev) => prev.map(append));

    if (user && user.emailVerified && !ticketId.startsWith('seed-') && !ticketId.startsWith('local-')) {
      try {
        await addCloudComment(ticketId, newComment.authorName, newComment.authorRole, message);
      } catch {
        showToast('Komentar tersimpan lokal.', 'info');
      }
    }
  };

  const handleRateTicket = (ticketId: string, rating: number) => {
    const apply = (t: Ticket) => (t.id === ticketId ? { ...t, rating } : t);
    setTickets((prev) => prev.map(apply));
    setCloudTickets((prev) => prev.map(apply));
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
        cloudConnected={cloudConnected}
        ticketCount={mergedTickets.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeView={activeView}
          onToggleMobileMenu={() => setSidebarOpenMobile(true)}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          user={user}
          authLoading={authLoading}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          tickets={mergedTickets}
          onSelectTicket={(t) => setSelectedTicketId(t.id)}
        />

        <main className="flex-1 px-4 lg:px-6 pt-2 overflow-y-auto">
          <div className="max-w-[1440px] mx-auto w-full">
            {activeView === 'dashboard' && (
              <DashboardView
                tickets={mergedTickets}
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
                tickets={mergedTickets}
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
                tickets={mergedTickets}
                onSelectTicket={(t) => setSelectedTicketId(t.id)}
                onGoTicketsByZone={(zoneId) => goTicketsWithFilter({ zoneId })}
              />
            )}

            {activeView === 'simulator' && <SimulatorView tickets={mergedTickets} />}

            {activeView === 'staff' && (
              <StaffView
                tickets={mergedTickets}
                onFilterByCategory={(category) => goTicketsWithFilter({ category })}
              />
            )}

            {activeView === 'reports' && <ReportsView tickets={mergedTickets} />}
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
