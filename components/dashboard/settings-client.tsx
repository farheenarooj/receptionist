"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export interface BusinessSettings {
  name: string;
  assistant_name: string;
  timezone: string;
  min_notice_minutes: number;
  max_advance_days: number;
  google_calendar_id: string | null;
  notify_email: string | null;
}

export function SettingsClient({ initial }: { initial: BusinessSettings }) {
  const router = useRouter();
  const [form, setForm] = React.useState(initial);
  const [saving, setSaving] = React.useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          min_notice_minutes: Number(form.min_notice_minutes),
          max_advance_days: Number(form.max_advance_days),
          google_calendar_id: form.google_calendar_id || null,
          notify_email: form.notify_email || null,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Settings saved");
      router.refresh();
    } catch {
      toast.error("Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure business details, booking rules, and notifications.
        </p>
      </div>
      <Separator />
      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="biz-name">Business name</Label>
          <Input
            id="biz-name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ast-name">Assistant name</Label>
          <Input
            id="ast-name"
            required
            value={form.assistant_name}
            onChange={(e) =>
              setForm({ ...form, assistant_name: e.target.value })
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tz">Timezone (IANA)</Label>
          <Input
            id="tz"
            required
            value={form.timezone}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="min-notice">Min notice (minutes)</Label>
            <Input
              id="min-notice"
              type="number"
              min={0}
              required
              value={form.min_notice_minutes}
              onChange={(e) =>
                setForm({
                  ...form,
                  min_notice_minutes: Number(e.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="max-adv">Max advance (days)</Label>
            <Input
              id="max-adv"
              type="number"
              min={1}
              required
              value={form.max_advance_days}
              onChange={(e) =>
                setForm({
                  ...form,
                  max_advance_days: Number(e.target.value),
                })
              }
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cal-id">Google Calendar ID</Label>
          <Input
            id="cal-id"
            value={form.google_calendar_id ?? ""}
            onChange={(e) =>
              setForm({ ...form, google_calendar_id: e.target.value })
            }
            placeholder="primary or calendar-id@group.calendar.google.com"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="notify-email">Notification email</Label>
          <Input
            id="notify-email"
            type="email"
            value={form.notify_email ?? ""}
            onChange={(e) =>
              setForm({ ...form, notify_email: e.target.value })
            }
          />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save settings"}
        </Button>
      </form>
    </div>
  );
}
