-- Seed data for local development: one business, 3 services, sample knowledge doc
insert into businesses (
  id,
  name,
  timezone,
  assistant_name,
  hours,
  min_notice_minutes,
  max_advance_days,
  notify_email
) values (
  '00000000-0000-0000-0000-000000000001',
  'Acme Dental & Wellness',
  'America/Los_Angeles',
  'Maya',
  '{
    "mon": [["09:00", "17:00"]],
    "tue": [["09:00", "17:00"]],
    "wed": [["09:00", "17:00"]],
    "thu": [["09:00", "17:00"]],
    "fri": [["09:00", "16:00"]],
    "sat": [],
    "sun": []
  }'::jsonb,
  120,
  60,
  'owner@example.com'
) on conflict (id) do nothing;

insert into services (business_id, name, description, duration_minutes, buffer_minutes, price_text, active)
values
  ('00000000-0000-0000-0000-000000000001', 'Initial Consultation', 'New patient exam and treatment plan', 45, 15, 'from $75', true),
  ('00000000-0000-0000-0000-000000000001', 'Standard Cleaning', 'Routine dental cleaning and polish', 60, 15, 'from $120', true),
  ('00000000-0000-0000-0000-000000000001', 'Follow-up Check', 'Quick post-treatment checkup', 20, 10, 'from $40', true);

insert into knowledge_documents (id, business_id, title, source)
values (
  '00000000-0000-0000-0000-000000000010',
  '00000000-0000-0000-0000-000000000001',
  'Clinic FAQ & Policies',
  'seed'
) on conflict (id) do nothing;
