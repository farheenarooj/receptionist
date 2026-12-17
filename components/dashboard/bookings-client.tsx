"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export interface BookingRow {
  id: string;
  reference_code: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  start_at: string;
  status: string;
  services?: { name: string } | null;
}

export function BookingsClient({
  bookings,
  timezone,
}: {
  bookings: BookingRow[];
  timezone: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState("all");

  const filtered =
    filter === "all" ? bookings : bookings.filter((b) => b.status === filter);

  const handleCancel = async (id: string) => {
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Booking cancelled");
      router.refresh();
    } catch {
      toast.error("Could not cancel booking");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead className="hidden md:table-cell">Service</TableHead>
              <TableHead>When</TableHead>
              <TableHead className="hidden sm:table-cell">Ref</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No bookings match this filter.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((b) => {
                const when = DateTime.fromISO(b.start_at, {
                  zone: timezone,
                }).toFormat("ccc d LLL, h:mm a");
                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="font-medium">{b.customer_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {b.customer_email ?? b.customer_phone}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {b.services?.name ?? "Service"}
                    </TableCell>
                    <TableCell>{when}</TableCell>
                    <TableCell className="hidden font-mono text-xs sm:table-cell">
                      {b.reference_code}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          b.status === "confirmed" ? "secondary" : "outline"
                        }
                      >
                        {b.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {b.status === "confirmed" && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              Cancel
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Cancel booking</AlertDialogTitle>
                              <AlertDialogDescription>
                                Cancel {b.customer_name}&apos;s booking on {when}?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Keep</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleCancel(b.id)}
                              >
                                Cancel booking
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
