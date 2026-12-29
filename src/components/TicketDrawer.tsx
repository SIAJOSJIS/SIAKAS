import { Check, Copy, MessageSquare, Send, Star, ThumbsUp, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STAFF_MEMBERS } from '../data/seed';
import type { Ticket, TicketStatus, UserSession } from '../types';
import {
  computePriorityScore,
  formatShortTimestamp,
  isTicketOverdue,
} from '../utils/analytics';

interface TicketDrawerProps {
  ticket: Ticket | null;
  user: UserSession | null;
  onClose: () => void;
  onToggleSupport: (ticket: Ticket) => void;
  onUpdateStatus: (ticketId: string, status: TicketStatus, assignedUnit?: string, assignedStaffId?: string) => void;
  onDeleteTicket: (ticketId: string) => void;
  onAddComment: (ticketId: string, message: string) => Promise<void>;
  onRateTicket: (ticketId: string, rating: number) => void;
  onCopyCode: (code: string) => void;
}

const STATUS_OPTIONS: TicketStatus[] = ['Menunggu', 'Diproses', 'Eskalasi', 'Selesai'];

export function TicketDrawer({
  ticket,
  user,
  onClose,
  onToggleSupport,
  onUpdateStatus,
  onDeleteTicket,
  onAddComment,
  onRateTicket,
  onCopyCode,
}: TicketDrawerProps) {
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setComment('');
    setCopied(false);
    setConfirmDelete(false);
  }, [ticket?.id]);

  useEffect(() => {
    if (!ticket) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ticket, onClose]);

  if (!ticket) return null;

  const overdue = isTicketOverdue(ticket);
  const score = computePriorityScore(ticket);
  const canManage = user?.role === 'admin' || !user; // allow interactive preview in local mode

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ticket.ticketCode);
      setCopied(true);
      onCopyCode(ticket.ticketCode);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = comment.trim();
    if (clean.length < 2) return;
    setSending(true);
    try {
      await onAddComment(ticket.id, clean);
      setComment('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail tiket ${ticket.ticketCode}`}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="sk-animate-drawer relative w-full max-w-lg h-full flex flex-col z-10 overflow-hidden"
        style={{
          backgroundColor: 'var(--sk-sidebar)',
          borderLeft: '1px solid var(--sk-border)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3 shrink-0"
          style={{ borderBottom: '1px solid var(--sk-border)' }}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 text-xs">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 font-mono font-semibold cursor-pointer hover:opacity-75 transition-opacity"
                style={{ color: 'var(--sk-accent)' }}
                title="Salin kode tiket"
              >
                <span>{ticket.ticketCode}</span>
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
              <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
              <span style={{ color: overdue ? 'var(--sk-rose)' : 'var(--sk-emerald)' }} className="font-medium">
                {overdue ? 'Lewat SLA' : `SLA ${ticket.slaHours}j`}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--sk-text-subtle)' }}>·</span>
              <span className="font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                Skor {score}
              </span>
            </div>
            <h2 className="font-serif text-xl font-bold leading-snug" style={{ color: 'var(--sk-text)' }}>
              {ticket.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 shrink-0 cursor-pointer transition-opacity hover:opacity-75"
            style={{
              backgroundColor: 'transparent',
              color: 'var(--sk-text-muted)',
              border: '1px solid var(--sk-border)',
              borderRadius: 'var(--sk-radius)',
            }}
            aria-label="Tutup detail tiket"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scroll body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <p className="text-sm leading-relaxed" style={{ color: 'var(--sk-text)' }}>
            {ticket.description}
          </p>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="sk-card p-3">
              <dt style={{ color: 'var(--sk-text-subtle)' }}>Kategori</dt>
              <dd className="font-semibold mt-1" style={{ color: 'var(--sk-text)' }}>{ticket.category}</dd>
            </div>
            <div className="sk-card p-3">
              <dt style={{ color: 'var(--sk-text-subtle)' }}>Lokasi</dt>
              <dd className="font-semibold mt-1" style={{ color: 'var(--sk-text)' }}>{ticket.zoneName}</dd>
            </div>
            <div className="sk-card p-3">
              <dt style={{ color: 'var(--sk-text-subtle)' }}>Prioritas</dt>
              <dd className="font-semibold mt-1" style={{ color: ticket.priority === 'Darurat' ? 'var(--sk-rose)' : 'var(--sk-text)' }}>
                {ticket.priority}
              </dd>
            </div>
            <div className="sk-card p-3">
              <dt style={{ color: 'var(--sk-text-subtle)' }}>Pelapor</dt>
              <dd className="font-semibold mt-1" style={{ color: 'var(--sk-text)' }}>{ticket.reporterLabel}</dd>
            </div>
          </dl>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onToggleSupport(ticket)}
              aria-pressed={Boolean(ticket.supportedByMe)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: ticket.supportedByMe ? 'var(--sk-accent)' : 'transparent',
                color: ticket.supportedByMe ? 'var(--sk-accent-ink)' : 'var(--sk-text)',
                border: `1px solid ${ticket.supportedByMe ? 'var(--sk-accent)' : 'var(--sk-border-strong)'}`,
                borderRadius: 'var(--sk-radius)',
              }}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{ticket.supportedByMe ? 'Didukung' : 'Dukung Aspirasi'}</span>
              <span className="font-mono tabular-nums">({ticket.supportCount})</span>
            </button>
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--sk-text-subtle)' }}>
              Dibuat {formatShortTimestamp(ticket.createdAt)}
            </span>
          </div>

          {/* Disposition & Status Controls */}
          {canManage && (
            <div className="sk-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
                  Status &amp; Disposisi Unit
                </div>
                {confirmDelete ? (
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onDeleteTicket(ticket.id)}
                      className="font-semibold cursor-pointer"
                      style={{ color: 'var(--sk-rose)' }}
                    >
                      Ya, hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="cursor-pointer"
                      style={{ color: 'var(--sk-text-muted)' }}
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 text-[11px] cursor-pointer transition-opacity hover:opacity-75"
                    style={{ color: 'var(--sk-text-subtle)' }}
                    aria-label="Hapus tiket"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {STATUS_OPTIONS.map((st) => {
                  const active = ticket.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onUpdateStatus(ticket.id, st)}
                      aria-pressed={active}
                      className="py-1.5 px-2 text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--sk-accent)' : 'transparent',
                        color: active ? 'var(--sk-accent-ink)' : 'var(--sk-text-muted)',
                        border: `1px solid ${active ? 'var(--sk-accent)' : 'var(--sk-border)'}`,
                        borderRadius: 'var(--sk-radius)',
                      }}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <label htmlFor="drawer-unit" className="block text-[11px]" style={{ color: 'var(--sk-text-muted)' }}>
                  Unit Penanggung Jawab
                </label>
                <select
                  id="drawer-unit"
                  value={ticket.assignedStaffId ?? STAFF_MEMBERS[0].id}
                  onChange={(e) => {
                    const staff = STAFF_MEMBERS.find((s) => s.id === e.target.value);
                    if (staff) {
                      onUpdateStatus(ticket.id, ticket.status, staff.unit, staff.id);
                    }
                  }}
                  className="sk-input w-full px-3 py-2 text-xs"
                >
                  {STAFF_MEMBERS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.unit} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Satisfaction Rating when resolved */}
          {ticket.status === 'Selesai' && (
            <div
              className="p-4 space-y-2"
              style={{
                backgroundColor: 'var(--sk-emerald-soft)',
                border: '1px solid var(--sk-border)',
                borderRadius: 'var(--sk-radius)',
              }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--sk-emerald)' }}>
                Beri Nilai Kepuasan Penanganan
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => onRateTicket(ticket.id, star)}
                    aria-label={`Beri rating ${star} dari 5`}
                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                  >
                    <Star
                      className="w-5 h-5"
                      style={{
                        color: 'var(--sk-accent)',
                        fill: (ticket.rating ?? 0) >= star ? 'var(--sk-accent)' : 'transparent',
                      }}
                    />
                  </button>
                ))}
                {ticket.rating && (
                  <span className="text-xs font-mono ml-2" style={{ color: 'var(--sk-text)' }}>
                    {ticket.rating}/5
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Comments / Follow-up timeline */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
              <MessageSquare className="w-4 h-4" style={{ color: 'var(--sk-accent)' }} />
              <span>Tindak Lanjut &amp; Komentar ({ticket.comments.length})</span>
            </div>

            {ticket.comments.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
                Belum ada tanggapan resmi. Tambahkan catatan pertama di bawah.
              </p>
            ) : (
              <div className="space-y-2.5">
                {ticket.comments.map((cm) => (
                  <div key={cm.id} className="sk-card p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold" style={{ color: 'var(--sk-text)' }}>
                        {cm.authorName}
                        <span className="font-normal ml-1.5" style={{ color: 'var(--sk-text-subtle)' }}>
                          · {cm.authorRole === 'student' ? 'Mahasiswa' : 'Petugas'}
                        </span>
                      </span>
                      <span className="font-mono text-[11px]" style={{ color: 'var(--sk-text-subtle)' }}>
                        {formatShortTimestamp(cm.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--sk-text-muted)' }}>
                      {cm.message}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                placeholder="Tulis tanggapan atau pembaruan..."
                aria-label="Tulis komentar"
                className="sk-input flex-1 px-3 py-2 text-xs min-w-0"
              />
              <button
                type="submit"
                disabled={sending || comment.trim().length < 2}
                className="sk-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
