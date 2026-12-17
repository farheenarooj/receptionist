"use client";

import { useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface LeadRow {
  id: string;
  name: string;
  contact: string;
  message: string;
  status: "new" | "handled";
  created_at: string;
}

export function MessagesClient({
  leads,
  timezone,
}: {
  leads: LeadRow[];
  timezone: string;
}) {
  const router = useRouter();

  const toggleHandled = async (lead: LeadRow) => {
    const nextStatus = lead.status === "new" ? "handled" : "new";
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success(`Marked as ${nextStatus}`);
      router.refresh();
    } catch {
      toast.error("Could not update message");
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">Done</TableHead>
              <TableHead>From</TableHead>
              <TableHead>Message</TableHead>
              <TableHead className="hidden md:table-cell">Received</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No messages yet. They&apos;ll appear here when visitors leave a message.
                </TableCell>
              </TableRow>
            ) : (
              leads.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>
                    <Checkbox
                      checked={l.status === "handled"}
                      onCheckedChange={() => toggleHandled(l)}
                      aria-label={`Mark ${l.name} handled`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{l.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {l.contact}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-md whitespace-pre-wrap text-sm">
                    {l.message}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                    {DateTime.fromISO(l.created_at, { zone: timezone }).toFormat(
                      "ccc d LLL, h:mm a",
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={l.status === "new" ? "default" : "outline"}
                    >
                      {l.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
