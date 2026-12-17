-- Inbox, human takeover, and realtime additions (12-admin-panel-and-inbox.md)
alter table conversations
  add column if not exists visitor_name text,
  add column if not exists visitor_contact text,
  add column if not exists assigned_to uuid references auth.users(id),
  add column if not exists staff_last_read_at timestamptz,
  add column if not exists summary text,
  add column if not exists verified_booking_ids uuid[] not null default '{}';

alter table messages
  add column if not exists author_id uuid references auth.users(id);

create index if not exists conversations_business_status_idx
  on conversations (business_id, status, last_message_at desc);

-- Staff can update status/assignment/read markers
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'conversations'
      and policyname = 'members update conversations'
  ) then
    create policy "members update conversations" on conversations for update
      using (is_member(business_id)) with check (is_member(business_id));
  end if;
end $$;

-- Realtime publication
alter publication supabase_realtime add table conversations, messages, escalations, leads;
