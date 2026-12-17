"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Wrench,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  businessName: string;
  userEmail: string;
  role: "owner" | "staff";
  initialOpenEscalations: number;
  initialNewLeads: number;
  children: React.ReactNode;
}

export function DashboardShell({
  businessName,
  userEmail,
  role,
  initialOpenEscalations,
  initialNewLeads,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [openEscalations, setOpenEscalations] = React.useState(
    initialOpenEscalations,
  );
  const [newLeads, setNewLeads] = React.useState(initialNewLeads);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setOpenEscalations(initialOpenEscalations);
      setNewLeads(initialNewLeads);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialOpenEscalations, initialNewLeads]);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "escalations" },
        () => {
          setOpenEscalations((c) => c + 1);
          toast("New escalation needs attention");
          router.refresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads" },
        () => {
          setNewLeads((c) => c + 1);
          toast("New message received");
          router.refresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    {
      href: "/dashboard/inbox",
      label: "Inbox",
      icon: Inbox,
      badge: openEscalations > 0 ? openEscalations : undefined,
    },
    { href: "/dashboard/bookings", label: "Bookings", icon: CalendarDays },
    {
      href: "/dashboard/messages",
      label: "Messages",
      icon: MessageSquareText,
      badge: newLeads > 0 ? newLeads : undefined,
    },
    { href: "/dashboard/knowledge", label: "Knowledge", icon: BookOpen },
    ...(role === "owner"
      ? [
          { href: "/dashboard/services", label: "Services", icon: Wrench },
          { href: "/dashboard/settings", label: "Settings", icon: Settings },
        ]
      : []),
  ];

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const navList = (
    <div className="flex h-full flex-col">
      <div className="px-5 py-6">
        <Link href="/" className="flex items-center gap-3 text-base font-extrabold text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/20"><Sparkles className="h-4 w-4" /></span>
          {businessName}
        </Link>
        <p className="mt-2 truncate text-xs text-white/60" title={userEmail}>
          {userEmail}
        </p>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-5">
        {navItems.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold transition-all",
                active
                  ? "bg-white text-primary shadow-lg shadow-indigo-950/15"
                  : "text-white/70 hover:bg-white/10 hover:text-white",
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.badge !== undefined && (
                <Badge variant="destructive">{item.badge}</Badge>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto p-3">
        <Button
          variant="ghost"
          className="w-full justify-start rounded-2xl text-white/70 hover:bg-white/10 hover:text-white"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 bg-gradient-to-b from-indigo-600 via-violet-600 to-purple-700 lg:block">{navList}</aside>

      {/* Mobile drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 border-0 bg-gradient-to-b from-indigo-600 via-violet-600 to-purple-700 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
          </SheetHeader>
          {navList}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center gap-3 border-b border-primary/10 bg-white/70 px-4 lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open menu"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <span className="text-sm font-semibold">{businessName}</span>
        </header>
        <main className="flex-1 bg-[#f6f7ff] p-3 sm:p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
