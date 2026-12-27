import { STAFF_MEMBERS } from '../data/seed';
import type { Ticket, TicketCategory } from '../types';
import { isTicketOverdue } from '../utils/analytics';

interface StaffViewProps {
  tickets: Ticket[];
  onFilterByCategory: (category: TicketCategory) => void;
}

export function StaffView({ tickets, onFilterByCategory }: StaffViewProps) {
  return (
    <div className="space-y-4 pb-6">
      <section className="sk-card p-5 space-y-1">
        <h2 className="text-base font-semibold" style={{ color: 'var(--sk-text)' }}>
          Direktori Unit &amp; Beban Disposisi
        </h2>
        <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
          Pantau distribusi tiket aktif terhadap kapasitas penanganan masing-masing unit kampus.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {STAFF_MEMBERS.map((member) => {
          const unitTickets = tickets.filter(
            (t) => t.assignedStaffId === member.id || member.categories.includes(t.category)
          );
          const active = unitTickets.filter((t) => t.status !== 'Selesai');
          const resolved = unitTickets.filter((t) => t.status === 'Selesai');
          const overdue = active.filter((t) => isTicketOverdue(t));
          const loadPct = Math.min(100, Math.round((active.length / member.capacity) * 100));

          const statusColor =
            member.availability === 'Aktif'
              ? 'var(--sk-emerald)'
              : member.availability === 'Siaga'
              ? 'var(--sk-accent)'
              : 'var(--sk-rose)';

          return (
            <article key={member.id} className="sk-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold truncate" style={{ color: 'var(--sk-text)' }}>
                      {member.name}
                    </h3>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--sk-text-muted)' }}>
                      {member.role}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium shrink-0" style={{ color: statusColor }}>
                    {member.availability}
                  </span>
                </div>

                <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
                  <span className="font-medium" style={{ color: 'var(--sk-text)' }}>{member.unit}</span>
                  <span aria-hidden="true"> · </span>
                  <span>Target respons {member.responseTargetHours} jam</span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span style={{ color: 'var(--sk-text-muted)' }}>Beban aktif</span>
                    <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text)' }}>
                      {active.length} / {member.capacity} tiket ({loadPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--sk-bg)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${loadPct}%`,
                        backgroundColor:
                          loadPct >= 85 ? 'var(--sk-rose)' : loadPct >= 60 ? 'var(--sk-accent)' : 'var(--sk-emerald)',
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-x-3 text-xs pt-1" style={{ color: 'var(--sk-text-muted)' }}>
                  <span className="font-mono tabular-nums">Selesai: {resolved.length}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums" style={{ color: overdue.length > 0 ? 'var(--sk-rose)' : 'var(--sk-text-muted)' }}>
                    Lewat SLA: {overdue.length}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onFilterByCategory(member.categories[0])}
                className="sk-btn-secondary w-full py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                Lihat Tiket {member.categories[0]}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
