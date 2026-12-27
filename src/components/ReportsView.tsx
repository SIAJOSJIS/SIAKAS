import { Check, Copy, Download, Printer } from 'lucide-react';
import { useState } from 'react';
import type { Ticket } from '../types';
import {
  buildExecutiveSummaryText,
  computeDashboardMetrics,
  ticketsToCsv,
} from '../utils/analytics';

interface ReportsViewProps {
  tickets: Ticket[];
}

export function ReportsView({ tickets }: ReportsViewProps) {
  const [copied, setCopied] = useState(false);
  const metrics = computeDashboardMetrics(tickets);
  const summaryText = buildExecutiveSummaryText(tickets, metrics);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 pb-8">
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-serif text-3xl font-bold tracking-tight" style={{ color: 'var(--sk-text)' }}>
              Ringkasan Laporan Eksekutif
            </h1>
            <p className="text-sm" style={{ color: 'var(--sk-text-muted)' }}>
              Bagikan rekap aspirasi ke pimpinan kampus, BEM, atau ekspor untuk arsip rapat evaluasi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="sk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Ringkasan'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  ticketsToCsv(tickets),
                  `suarakampus-laporan-${new Date().toISOString().slice(0, 10)}.csv`,
                  'text/csv;charset=utf-8;'
                )
              }
              className="sk-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  JSON.stringify(tickets, null, 2),
                  `suarakampus-data-${new Date().toISOString().slice(0, 10)}.json`,
                  'application/json'
                )
              }
              className="sk-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh JSON</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="sk-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>

        <pre
          className="sk-card p-6 text-xs sm:text-[13px] font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto"
          style={{ color: 'var(--sk-text)' }}
        >
          {summaryText}
        </pre>
      </section>

      <section className="space-y-3 overflow-x-auto">
        <h2 className="font-serif text-xl font-bold" style={{ color: 'var(--sk-text)' }}>
          Rekapitulasi per Kategori
        </h2>
        <table className="w-full text-xs border-collapse min-w-[480px]">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--sk-border)', color: 'var(--sk-text-muted)' }}>
              <th className="text-left py-2.5 px-2 font-medium">Kategori</th>
              <th className="text-right py-2.5 px-2 font-medium">Total</th>
              <th className="text-right py-2.5 px-2 font-medium">Aktif</th>
              <th className="text-right py-2.5 px-2 font-medium">Selesai</th>
              <th className="text-right py-2.5 px-2 font-medium">Dukungan</th>
            </tr>
          </thead>
          <tbody>
            {metrics.categoryDistribution.map((row) => (
              <tr key={row.category} style={{ borderBottom: '1px solid var(--sk-border)' }}>
                <td className="py-2.5 px-2 font-medium" style={{ color: 'var(--sk-text)' }}>
                  {row.category}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums" style={{ color: 'var(--sk-text)' }}>
                  {row.total}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums" style={{ color: 'var(--sk-accent)' }}>
                  {row.active}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums" style={{ color: 'var(--sk-emerald)' }}>
                  {row.total - row.active}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums" style={{ color: 'var(--sk-text-muted)' }}>
                  {row.supports}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
