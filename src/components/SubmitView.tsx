import { CheckCircle2, ClipboardList, PenLine } from 'lucide-react';
import { useState } from 'react';
import {
  CAMPUS_ZONES,
  getDefaultStaffForCategory,
  getDefaultUnitForCategory,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
} from '../data/seed';
import type {
  Ticket,
  TicketCategory,
  TicketPriority,
  UserSession,
} from '../types';
import {
  computeSlaHours,
  extractKeywords,
  generateTicketCode,
} from '../utils/analytics';

interface SubmitViewProps {
  user: UserSession | null;
  onCreateTicket: (
    payload: Omit<Ticket, 'id' | 'comments' | 'createdAt' | 'updatedAt' | 'supportedByMe'>
  ) => Promise<Ticket>;
  onGoTickets: () => void;
  onSelectTicket: (ticket: Ticket) => void;
}

export function SubmitView({
  user,
  onCreateTicket,
  onGoTickets,
  onSelectTicket,
}: SubmitViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Fasilitas');
  const [zoneId, setZoneId] = useState(CAMPUS_ZONES[1].id);
  const [priority, setPriority] = useState<TicketPriority>('Sedang');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [reporterName, setReporterName] = useState(user?.displayName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);

  const selectedZone = CAMPUS_ZONES.find((z) => z.id === zoneId) ?? CAMPUS_ZONES[0];
  const slaPreview = computeSlaHours(category, priority);
  const unitPreview = getDefaultUnitForCategory(category);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (cleanTitle.length < 4) {
      setError('Judul aspirasi minimal 4 karakter.');
      return;
    }
    if (cleanDesc.length < 10) {
      setError('Jelaskan detail aspirasi minimal 10 karakter agar mudah ditindaklanjuti.');
      return;
    }
    if (!isAnonymous && !reporterName.trim()) {
      setError('Masukkan nama atau identitas singkat Anda, atau pilih mode Anonim.');
      return;
    }

    setSubmitting(true);
    try {
      const code = generateTicketCode();
      const ticket = await onCreateTicket({
        ticketCode: code,
        title: cleanTitle.slice(0, 140),
        description: cleanDesc.slice(0, 2000),
        category,
        zoneId: selectedZone.id,
        zoneName: selectedZone.name,
        priority,
        status: 'Menunggu',
        reporterLabel: isAnonymous ? 'Anonim' : reporterName.trim().slice(0, 80),
        isAnonymous,
        isPublic: true,
        ownerId: user?.uid ?? 'local-student',
        assignedUnit: unitPreview,
        assignedStaffId: getDefaultStaffForCategory(category),
        supportCount: 1,
        slaHours: slaPreview,
        keywords: extractKeywords(cleanTitle, cleanDesc, 5),
      });
      setCreatedTicket(ticket);
      setTitle('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim aspirasi. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdTicket) {
    return (
      <div className="max-w-2xl mx-auto py-4">
        <div className="sk-card p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--sk-emerald-soft)',
                color: 'var(--sk-emerald)',
              }}
            >
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold" style={{ color: 'var(--sk-text)' }}>
                Aspirasi Berhasil Dikirim
              </h2>
              <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
                Simpan kode tiket berikut untuk memantau perkembangan penanganan laporan Anda.
              </p>
            </div>
          </div>

          <div
            className="p-4 rounded-lg space-y-2"
            style={{
              backgroundColor: 'var(--sk-bg)',
              border: '1px solid var(--sk-border)',
            }}
          >
            <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              Kode Tiket
            </div>
            <div
              className="text-2xl font-mono font-bold tabular-nums tracking-wide"
              style={{ color: 'var(--sk-accent)' }}
            >
              {createdTicket.ticketCode}
            </div>
            <div className="text-sm font-medium pt-1" style={{ color: 'var(--sk-text)' }}>
              {createdTicket.title}
            </div>
            <div className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
              {createdTicket.category} · {createdTicket.zoneName} · {createdTicket.assignedUnit} · Target SLA {createdTicket.slaHours} jam
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTicket(createdTicket)}
              className="sk-btn-primary px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Lihat Detail Tiket
            </button>
            <button
              type="button"
              onClick={onGoTickets}
              className="sk-btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Buka Daftar Tiket</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatedTicket(null)}
              className="sk-btn-secondary px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              Kirim Laporan Lain
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1.5">
        <h1 className="font-serif text-3xl font-bold tracking-tight" style={{ color: 'var(--sk-text)' }}>
          Kirim Aspirasi
        </h1>
        <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
          Sampaikan laporan, keluhan fasilitas, atau usulan perbaikan kampus secara terbuka maupun anonim.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
      <form onSubmit={handleSubmit} className="sk-rule-t pt-5 lg:col-span-2 space-y-5" noValidate>
        <div className="space-y-1">
          <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--sk-text)' }}>
            <PenLine className="w-4 h-4" style={{ color: 'var(--sk-text)' }} />
            <span>Formulir Pelaporan</span>
          </h2>
          <p className="text-xs" style={{ color: 'var(--sk-text-muted)' }}>
            Semua laporan diteruskan langsung ke unit penanggung jawab sesuai kategori.
          </p>
        </div>

        {error && (
          <div
            className="p-3 rounded-lg text-xs font-medium"
            style={{ backgroundColor: 'var(--sk-rose-soft)', color: 'var(--sk-rose)' }}
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="asp-title" className="block text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
            Judul Aspirasi / Keluhan
          </label>
          <input
            id="asp-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            required
            placeholder="Contoh: AC ruang kuliah Gedung Teknik lantai 2 tidak dingin"
            className="sk-input w-full px-3.5 py-2.5 text-sm"
          />
          <div className="text-[11px] text-right font-mono tabular-nums" style={{ color: 'var(--sk-text-subtle)' }}>
            {title.length}/140
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="asp-category" className="block text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
              Kategori
            </label>
            <select
              id="asp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategory)}
              className="sk-input w-full px-3 py-2.5 text-sm"
            >
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="asp-zone" className="block text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
              Lokasi / Zona Kampus
            </label>
            <select
              id="asp-zone"
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="sk-input w-full px-3 py-2.5 text-sm"
            >
              {CAMPUS_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} ({z.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
            Tingkat Prioritas
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Pilih tingkat prioritas">
            {TICKET_PRIORITIES.map((p) => {
              const active = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  aria-pressed={active}
                  className="py-2 px-3 text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? p === 'Darurat'
                        ? 'var(--sk-rose-soft)'
                        : 'var(--sk-accent)'
                      : 'var(--sk-surface)',
                    color: active
                      ? p === 'Darurat'
                        ? 'var(--sk-rose)'
                        : 'var(--sk-accent-ink)'
                      : 'var(--sk-text-muted)',
                    border: `1px solid ${
                      active
                        ? p === 'Darurat'
                          ? 'var(--sk-rose)'
                          : 'var(--sk-accent)'
                        : 'var(--sk-border)'
                    }`,
                    borderRadius: '2px',
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="asp-desc" className="block text-xs font-semibold" style={{ color: 'var(--sk-text)' }}>
            Kronologi / Detail Aspirasi
          </label>
          <textarea
            id="asp-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            required
            rows={5}
            placeholder="Jelaskan lokasi spesifik (lantai/ruang), waktu kejadian, dampak ke aktivitas mahasiswa, dan usulan perbaikan..."
            className="sk-input w-full px-3.5 py-2.5 text-sm resize-y"
          />
          <div className="text-[11px] text-right font-mono tabular-nums" style={{ color: 'var(--sk-text-subtle)' }}>
            {description.length}/2000
          </div>
        </div>

        <div
          className="p-4 rounded-lg space-y-3"
          style={{
            backgroundColor: 'var(--sk-bg)',
            border: '1px solid var(--sk-border)',
          }}
        >
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="w-4 h-4"
              style={{ accentColor: 'var(--sk-accent)' }}
            />
            <span className="text-sm font-medium" style={{ color: 'var(--sk-text)' }}>
              Kirim sebagai Anonim (identitas disembunyikan dari publik)
            </span>
          </label>

          {!isAnonymous && (
            <div className="space-y-1.5">
              <label htmlFor="asp-reporter" className="block text-xs font-medium" style={{ color: 'var(--sk-text-muted)' }}>
                Nama / Angkatan (ditampilkan publik, hindari menulis email atau nomor HP)
              </label>
              <input
                id="asp-reporter"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                maxLength={80}
                placeholder="Contoh: Adi · Teknik 2024"
                className="sk-input w-full px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="sk-btn-primary px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Mengirim...' : 'Kirim Aspirasi Sekarang'}
          </button>
        </div>
      </form>

      {/* Right summary card */}
      <aside className="space-y-4">
        <div className="sk-card p-5 space-y-4">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
            Ringkasan Routing Otomatis
          </h3>
          <dl className="space-y-3 text-xs">
            <div className="flex justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--sk-border)' }}>
              <dt style={{ color: 'var(--sk-text-muted)' }}>Unit Disposisi</dt>
              <dd className="font-semibold text-right" style={{ color: 'var(--sk-text)' }}>
                {unitPreview}
              </dd>
            </div>
            <div className="flex justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--sk-border)' }}>
              <dt style={{ color: 'var(--sk-text-muted)' }}>Target SLA</dt>
              <dd className="font-mono font-semibold tabular-nums" style={{ color: 'var(--sk-accent)' }}>
                {slaPreview} jam
              </dd>
            </div>
            <div className="flex justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--sk-border)' }}>
              <dt style={{ color: 'var(--sk-text-muted)' }}>Zona Kampus</dt>
              <dd className="font-medium text-right" style={{ color: 'var(--sk-text)' }}>
                {selectedZone.shortName}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt style={{ color: 'var(--sk-text-muted)' }}>Visibilitas</dt>
              <dd className="font-medium" style={{ color: 'var(--sk-emerald)' }}>
                Transparan · Publik
              </dd>
            </div>
          </dl>
        </div>

        <div className="sk-rule-t pt-5 space-y-2.5">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--sk-text)' }}>
            Panduan Pelaporan Efektif
          </h3>
          <ul className="text-xs space-y-2 leading-relaxed list-disc pl-4" style={{ color: 'var(--sk-text-muted)' }}>
            <li>Cantumkan nama gedung, lantai, dan ruangan secara spesifik.</li>
            <li>Hindari menyertakan data pribadi sensitif seperti nomor HP atau kata sandi.</li>
            <li>Gunakan prioritas Darurat hanya untuk gangguan keselamatan atau fasilitas vital.</li>
          </ul>
        </div>
      </aside>
      </div>
    </div>
  );
}
