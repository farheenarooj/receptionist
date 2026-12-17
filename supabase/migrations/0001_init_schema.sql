-- Extensions
create extension if not exists vector;
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- Businesses and staff
create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timezone text not null default 'UTC',            -- IANA, e.g. 'Asia/Karachi'
  assistant_name text not null default 'Maya',
  hours jsonb not null default '{}',               -- {"mon":[["09:00","17:00"]], ...}
  holidays date[] not null default '{}',
  min_notice_minutes int not null default 120,
  max_advance_days int not null default 60,
  google_calendar_id text,                         -- calendar shared with service account
  notify_email text,
  created_at timestamptz not null default now()
);

create table business_members (
  business_id uuid references businesses(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','staff')),
  primary key (business_id, user_id)
);

create table services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes int not null check (duration_minutes between 5 and 480),
  buffer_minutes int not null default 0,
  price_text text,                                 -- display only, e.g. "from $40"
  active boolean not null default true
);

-- Knowledge base
create table knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  title text not null,
  source text,
  created_at timestamptz not null default now()
);

create table knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  document_id uuid not null references knowledge_documents(id) on delete cascade,
  content text not null,
  embedding vector(1024)                           -- match your embedding model's dimension
);
create index on knowledge_chunks using hnsw (embedding vector_cosine_ops);

-- Conversations
create table conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  session_id uuid not null,
  status text not null default 'active' check (status in ('active','escalated','closed')),
  prompt_version text,
  visitor_ip_hash text,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index on conversations (business_id, last_message_at desc);
create index on conversations (session_id);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','tool','human')),
  content jsonb not null,                          -- AI SDK message parts
  created_at timestamptz not null default now()
);
create index on messages (conversation_id, created_at);

-- Bookings
create table bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  conversation_id uuid references conversations(id) on delete set null,
  service_id uuid not null references services(id),
  reference_code text not null unique,             -- 8 chars, e.g. 'K7Q2M9XA'
  customer_name text not null,
  customer_email text,
  customer_phone text,
  notes text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed','cancelled','completed','no_show')),
  google_event_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  check (customer_email is not null or customer_phone is not null)
);
create index on bookings (business_id, start_at);

-- Prevent double booking at the DB level (v1: one resource)
alter table bookings add constraint no_overlap
  exclude using gist (business_id with =, tstzrange(start_at, end_at) with &&)
  where (status = 'confirmed');

-- Messages for owner & escalations
create table leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  conversation_id uuid references conversations(id) on delete set null,
  name text not null,
  contact text not null,
  message text not null,
  status text not null default 'new' check (status in ('new','handled')),
  created_at timestamptz not null default now()
);

create table escalations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  reason text not null,
  summary text,
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);

-- Vector search function
create or replace function match_chunks(
  p_business_id uuid, p_embedding vector(1024), p_limit int default 4, p_min_similarity float default 0.7
) returns table (id uuid, content text, title text, similarity float)
language sql stable as $$
  select c.id, c.content, d.title, 1 - (c.embedding <=> p_embedding) as similarity
  from knowledge_chunks c join knowledge_documents d on d.id = c.document_id
  where c.business_id = p_business_id
    and 1 - (c.embedding <=> p_embedding) >= p_min_similarity
  order by c.embedding <=> p_embedding
  limit p_limit;
$$;

-- Row Level Security
alter table businesses enable row level security;
alter table business_members enable row level security;
alter table services enable row level security;
alter table knowledge_documents enable row level security;
alter table knowledge_chunks enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table bookings enable row level security;
alter table leads enable row level security;
alter table escalations enable row level security;

create or replace function is_member(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from business_members where business_id = b and user_id = auth.uid());
$$;

create policy "members read business" on businesses for select using (is_member(id));
create policy "owners update business" on businesses for update
  using (exists (select 1 from business_members m where m.business_id = id and m.user_id = auth.uid() and m.role='owner'));

create policy "members read membership" on business_members for select using (user_id = auth.uid());

create policy "members all" on services for all using (is_member(business_id)) with check (is_member(business_id));
create policy "members all" on knowledge_documents for all using (is_member(business_id)) with check (is_member(business_id));
create policy "members all" on knowledge_chunks for all using (is_member(business_id)) with check (is_member(business_id));
create policy "members read" on conversations for select using (is_member(business_id));
create policy "members update" on conversations for update using (is_member(business_id));
create policy "members read" on bookings for select using (is_member(business_id));
create policy "members update" on bookings for update using (is_member(business_id));
create policy "members all" on leads for all using (is_member(business_id)) with check (is_member(business_id));
create policy "members all" on escalations for all using (is_member(business_id)) with check (is_member(business_id));

create policy "members read messages" on messages for select
  using (exists (select 1 from conversations c where c.id = conversation_id and is_member(c.business_id)));
create policy "members insert human messages" on messages for insert
  with check (role = 'human' and exists (select 1 from conversations c where c.id = conversation_id and is_member(c.business_id)));
