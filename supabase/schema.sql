-- Skema database PostgreSQL siap pakai untuk Supabase (SuaraKampus)
-- Jalankan file ini di Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text unique not null,
  title text not null check (char_length(title) between 4 and 140),
  description text not null check (char_length(description) between 10 and 2000),
  category text not null check (category in ('Fasilitas', 'Akademik', 'Parkir Kampus', 'Layanan Mahasiswa', 'Kantin', 'Keamanan & IT')),
  zone_id text not null,
  zone_name text not null,
  priority text not null check (priority in ('Rendah', 'Sedang', 'Tinggi', 'Darurat')),
  status text not null default 'Menunggu' check (status in ('Menunggu', 'Diproses', 'Selesai', 'Eskalasi')),
  reporter_label text not null default 'Anonim',
  is_anonymous boolean not null default true,
  is_public boolean not null default true,
  assigned_unit text not null,
  assigned_staff_id text,
  support_count integer not null default 1 check (support_count >= 0),
  sla_hours integer not null default 48 check (sla_hours between 1 and 720),
  rating integer check (rating between 1 and 5),
  keywords text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_name text not null,
  author_role text not null default 'student' check (author_role in ('student', 'staff', 'admin')),
  message text not null check (char_length(message) between 2 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists idx_tickets_created_at on public.tickets(created_at desc);
create index if not exists idx_tickets_category on public.tickets(category);
create index if not exists idx_tickets_status on public.tickets(status);
create index if not exists idx_comments_ticket_id on public.ticket_comments(ticket_id);

-- Row Level Security (RLS)
alter table public.tickets enable row level security;
alter table public.ticket_comments enable row level security;

-- Publik dapat membaca tiket publik dan komentarnya
create policy "public_read_tickets"
  on public.tickets for select
  using (is_public = true);

create policy "public_insert_tickets"
  on public.tickets for insert
  with check (status = 'Menunggu' and is_public = true);

create policy "public_read_comments"
  on public.ticket_comments for select
  using (exists (
    select 1 from public.tickets t
    where t.id = ticket_id and t.is_public = true
  ));

-- Catatan: untuk update status/disposisi & hapus tiket, batasi ke authenticated role / admin claim
create policy "auth_update_tickets"
  on public.tickets for update
  to authenticated
  using (true)
  with check (true);

create policy "auth_insert_comments"
  on public.ticket_comments for insert
  to authenticated
  with check (true);
