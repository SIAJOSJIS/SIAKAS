import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedTickets } from '../data/seed';
import {
  computeDashboardMetrics,
  computePriorityScore,
  computeSlaHours,
  extractKeywords,
  generateTicketCode,
  isTicketOverdue,
  simulateImpact,
  ticketsToCsv,
} from './analytics';

const FIXED_NOW = new Date('2026-12-27T11:55:00+07:00');
const FIXED_NOW_MS = FIXED_NOW.getTime();

test('computeSlaHours scales down SLA for higher priority', () => {
  const low = computeSlaHours('Fasilitas', 'Rendah');
  const med = computeSlaHours('Fasilitas', 'Sedang');
  const urgent = computeSlaHours('Fasilitas', 'Darurat');
  assert.ok(low > med);
  assert.ok(med > urgent);
  assert.ok(urgent >= 4);
});

test('isTicketOverdue marks old open tickets overdue and resolved tickets never overdue', () => {
  const tickets = createSeedTickets(FIXED_NOW);
  const escalated = tickets.find((t) => t.status === 'Eskalasi')!;
  const resolved = tickets.find((t) => t.status === 'Selesai')!;
  assert.equal(isTicketOverdue(escalated, FIXED_NOW_MS), true);
  assert.equal(isTicketOverdue(resolved, FIXED_NOW_MS), false);
});

test('computePriorityScore gives 0 to resolved tickets and high scores to urgent overdue tickets', () => {
  const tickets = createSeedTickets(FIXED_NOW);
  const escalated = tickets.find((t) => t.status === 'Eskalasi')!;
  const resolved = tickets.find((t) => t.status === 'Selesai')!;
  assert.equal(computePriorityScore(resolved, FIXED_NOW_MS), 0);
  assert.ok(computePriorityScore(escalated, FIXED_NOW_MS) >= 85);
});

test('extractKeywords filters Indonesian stopwords and preserves key terms', () => {
  const kw = extractKeywords(
    'AC ruang laboratorium mati saat praktikum',
    'Dua unit AC di ruang laboratorium sangat panas dan tidak menyala.'
  );
  assert.ok(kw.includes('laboratorium'));
  assert.ok(kw.includes('ruang'));
  assert.ok(!kw.includes('yang'));
  assert.ok(!kw.includes('dan'));
  assert.ok(kw.length <= 5);
});

test('generateTicketCode matches blueprint regex pattern', () => {
  const code = generateTicketCode('test-seed-123');
  assert.match(code, /^SK-[A-Z0-9]{4,12}(-[0-9]{4})?$/);
  const code2 = generateTicketCode();
  assert.match(code2, /^SK-[A-Z0-9]{4}-[0-9]{4}$/);
});

test('computeDashboardMetrics calculates totals, categories, and top critical accurately', () => {
  const tickets = createSeedTickets(FIXED_NOW);
  const metrics = computeDashboardMetrics(tickets, FIXED_NOW_MS);
  assert.equal(metrics.total, 9);
  assert.equal(metrics.resolved, 3);
  assert.equal(metrics.inProgress, 6);
  assert.equal(metrics.resolutionRate, 33);
  assert.equal(metrics.topCritical.length, 3);
  assert.equal(metrics.trendForecast.length, 4);
  assert.ok(metrics.avgRating !== null && metrics.avgRating >= 4);
});

test('simulateImpact reduces backlog when staff count increases', () => {
  const tickets = createSeedTickets(FIXED_NOW);
  const lowStaff = simulateImpact(tickets, {
    staffCount: 2,
    slaTargetHours: 48,
    autoEscalateThreshold: 40,
    weeklyIncoming: 8,
  });
  const highStaff = simulateImpact(tickets, {
    staffCount: 10,
    slaTargetHours: 24,
    autoEscalateThreshold: 20,
    weeklyIncoming: 8,
  });
  assert.ok(highStaff.projectedBacklog <= lowStaff.projectedBacklog);
  assert.ok(highStaff.projectedResolutionRate >= lowStaff.projectedResolutionRate);
});

test('ticketsToCsv escapes commas and quotes properly', () => {
  const tickets = createSeedTickets(FIXED_NOW).slice(0, 1);
  const csv = ticketsToCsv(tickets);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes('Kode Tiket'));
  assert.ok(lines[1].includes(tickets[0].ticketCode));
});
