"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ServiceRow {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  buffer_minutes: number;
  price_text: string | null;
  active: boolean;
}

export function ServicesClient({ services }: { services: ServiceRow[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [duration, setDuration] = React.useState("30");
  const [buffer, setBuffer] = React.useState("10");
  const [priceText, setPriceText] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || undefined,
          duration_minutes: Number(duration),
          buffer_minutes: Number(buffer),
          price_text: priceText || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Service added");
      setName("");
      setDescription("");
      setPriceText("");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not add service");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (service: ServiceRow) => {
    try {
      const res = await fetch("/api/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: service.id, active: !service.active }),
      });
      if (!res.ok) throw new Error("Failed");
      router.refresh();
    } catch {
      toast.error("Could not update service");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Services</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Add service
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add service</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="svc-name">Name</Label>
                <Input
                  id="svc-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-desc">Description</Label>
                <Input
                  id="svc-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="svc-dur">Duration (min)</Label>
                  <Input
                    id="svc-dur"
                    type="number"
                    min={5}
                    max={480}
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="svc-buf">Buffer (min)</Label>
                  <Input
                    id="svc-buf"
                    type="number"
                    min={0}
                    max={120}
                    required
                    value={buffer}
                    onChange={(e) => setBuffer(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-price">Price text</Label>
                <Input
                  id="svc-price"
                  placeholder="e.g. from $75"
                  value={priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save service"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead className="hidden sm:table-cell">Price</TableHead>
              <TableHead className="text-right">Active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div className="font-medium">{s.name}</div>
                  {s.description && (
                    <div className="text-xs text-muted-foreground">
                      {s.description}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  {s.duration_minutes} min
                  {s.buffer_minutes > 0 ? ` (+${s.buffer_minutes}m)` : ""}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {s.price_text ?? "Not set"}
                </TableCell>
                <TableCell className="text-right">
                  <Switch
                    checked={s.active}
                    onCheckedChange={() => toggleActive(s)}
                    aria-label={`Toggle ${s.name}`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
