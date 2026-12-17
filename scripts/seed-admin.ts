import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.LOCAL_ADMIN_EMAIL?.trim() || "admin@example.com";
const password = process.env.LOCAL_ADMIN_PASSWORD?.trim() || "Admin123!";
const businessId =
  process.env.DEFAULT_BUSINESS_ID?.trim() ||
  "00000000-0000-0000-0000-000000000001";

if (!serviceKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is required");
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: users, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) throw listError;

let user = users.users.find((candidate) => candidate.email === email);

if (!user) {
  const result = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (result.error || !result.data.user) throw result.error;
  user = result.data.user;
} else {
  const result = await supabase.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
  });
  if (result.error) throw result.error;
}

const { error: membershipError } = await supabase
  .from("business_members")
  .upsert(
    { business_id: businessId, user_id: user.id, role: "owner" },
    { onConflict: "business_id,user_id" },
  );

if (membershipError) throw membershipError;

  console.log(`Local admin ready: ${email}`);
  console.log(`Business: ${businessId}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
