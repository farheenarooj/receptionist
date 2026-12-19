"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export interface InboxConversation {
  id: string;
  session_id: string;
  status: "active" | "escalated" | "closed";
  visitor_name: string | null;
  visitor_contact: string | null;
  summary: string | null;
  last_message_at: string;
  staff_last_read_at: string | null;
}

interface InboxMessage {
  id: string;
  role: "user" | "assistant" | "tool" | "human";
  content: unknown;
  created_at: string;
}

interface InboxBooking {
  id: string;
  reference_code: string;
  start_at: string;
  status: string;
  services?: { name: string } | null;
}

interface InboxEscalation {
  id: string;
  reason: string;
  summary: string | null;
  status: string;
  created_at: string;
}

interface InboxClientProps {
  conversations: InboxConversation[];
  selectedId?: string;
  timezone: string;
  mobileThreadOnly?: boolean;
}

function extractText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return (content as { type?: string; text?: string; toolName?: string }[])
      .map((part) => {
        if (part.type === "text" && part.text) return part.text;
        if (part.type === "tool-call" && part.toolName) {
          return `[Tool: ${part.toolName}]`;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

export function InboxClient({
  conversations,
  selectedId,
  timezone,
  mobileThreadOnly = false,
}: InboxClientProps) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"escalated" | "active" | "closed">(
    "escalated",
  );
  const [search, setSearch] = React.useState("");
  const [activeId, setActiveId] = React.useState<string | undefined>(selectedId);
  const [thread, setThread] = React.useState<{
    conversation: InboxConversation;
    messages: InboxMessage[];
    bookings: InboxBooking[];
    escalations: InboxEscalation[];
  } | null>(null);
  const [loadingThread, setLoadingThread] = React.useState(false);
  const [replyText, setReplyText] = React.useState("");
  const [sending, setSending] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setActiveId(selectedId), 0);
    return () => window.clearTimeout(timer);
  }, [selectedId]);

  const loadThread = React.useCallback(async (id: string) => {
    setLoadingThread(true);
    try {
      const res = await fetch(`/api/conversations/${id}`);
      if (!res.ok) throw new Error("Failed to load");
      const data = await res.json();
      setThread(data);
      void fetch(`/api/conversations/${id}/read`, { method: "POST" });
    } catch {
      toast.error("Could not load conversation");
    } finally {
      setLoadingThread(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeId) {
      const timer = window.setTimeout(() => void loadThread(activeId), 0);
      return () => window.clearTimeout(timer);
    } else {
      const timer = window.setTimeout(() => setThread(null), 0);
      return () => window.clearTimeout(timer);
    }
  }, [activeId, loadThread]);

  const filtered = conversations.filter((c) => {
    if (c.status !== tab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.visitor_name ?? "").toLowerCase().includes(q) ||
      (c.visitor_contact ?? "").toLowerCase().includes(q) ||
      c.session_id.toLowerCase().includes(q)
    );
  });

  const handleAction = async (
    action: "takeover" | "handback" | "close",
    id: string,
  ) => {
    try {
      const res = await fetch(`/api/conversations/${id}/${action}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Action failed");
      toast.success(
        action === "takeover"
          ? "Conversation taken over"
          : action === "handback"
            ? "Handed back to AI"
            : "Conversation closed",
      );
      await loadThread(id);
      router.refresh();
    } catch {
      toast.error("Action failed");
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !replyText.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/conversations/${activeId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replyText.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      setReplyText("");
      await loadThread(activeId);
      router.refresh();
    } catch {
      toast.error("Could not send reply");
    } finally {
      setSending(false);
    }
  };

  const listPane = (
    <div className="flex h-full flex-col border-r">
      <div className="space-y-3 border-b p-3">
        <Tabs
          value={tab}
          onValueChange={(v) =>
            setTab(v as "escalated" | "active" | "closed")
          }
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="escalated">Needs attention</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input
          placeholder="Search visitor or contact..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <ScrollArea className="flex-1">
        {filtered.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            No conversations in this view.
          </p>
        ) : (
          <div className="divide-y">
            {filtered.map((c) => {
              const unread =
                !c.staff_last_read_at ||
                new Date(c.last_message_at) > new Date(c.staff_last_read_at);
              const label =
                c.visitor_name || `Visitor ${c.session_id.slice(0, 6)}`;
              const isSelected = c.id === activeId;

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    if (window.innerWidth < 1024) {
                      router.push(`/dashboard/inbox/${c.id}`);
                    } else {
                      setActiveId(c.id);
                    }
                  }}
                  className={cn(
                    "flex w-full flex-col gap-1 p-3 text-left transition-colors hover:bg-muted/50",
                    isSelected && "bg-muted",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate text-sm font-medium">
                      {unread && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                      {label}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {DateTime.fromISO(c.last_message_at, {
                        zone: timezone,
                      }).toRelative()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-muted-foreground">
                      {c.visitor_contact ?? c.summary ?? "Web chat"}
                    </span>
                    <Badge
                      variant={
                        c.status === "escalated"
                          ? "destructive"
                          : c.status === "active"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {c.status}
                    </Badge>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );

  const threadPane = (
    <div className="flex h-full flex-col">
      {!activeId ? (
        <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
          Select a conversation to view messages.
        </div>
      ) : loadingThread || !thread ? (
        <div className="p-6 text-sm text-muted-foreground">
          Loading conversation...
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
            <div className="flex items-center gap-2">
              {mobileThreadOnly && (
                <Button variant="ghost" size="icon" asChild>
                  <Link href="/dashboard/inbox" aria-label="Back to inbox">
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </Button>
              )}
              <div>
                <h2 className="text-sm font-semibold">
                  {thread.conversation.visitor_name ||
                    `Visitor ${thread.conversation.session_id.slice(0, 6)}`}
                </h2>
                {thread.conversation.visitor_contact && (
                  <p className="text-xs text-muted-foreground">
                    {thread.conversation.visitor_contact}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {thread.conversation.status !== "escalated" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAction("takeover", thread.conversation.id)}
                >
                  Take over
                </Button>
              )}
              {thread.conversation.status === "escalated" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAction("handback", thread.conversation.id)}
                >
                  Hand back to AI
                </Button>
              )}
              {thread.conversation.status !== "closed" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAction("close", thread.conversation.id)}
                >
                  Close
                </Button>
              )}
            </div>
          </div>

          {thread.escalations.length > 0 && (
            <div className="border-b bg-muted/40 px-4 py-2 text-xs">
              <span className="font-medium">Escalation:</span>{" "}
              {thread.escalations[0].reason}
              {thread.escalations[0].summary
                ? ` — ${thread.escalations[0].summary}`
                : ""}
            </div>
          )}

          <ScrollArea className="flex-1 p-4">
            <div className="space-y-3">
              {thread.messages.map((m) => {
                const text = extractText(m.content);
                if (!text) return null;
                if (m.role === "tool") {
                  return (
                    <div
                      key={m.id}
                      className="text-center text-xs text-muted-foreground"
                    >
                      {text}
                    </div>
                  );
                }
                const roleLabel =
                  m.role === "user"
                    ? "Visitor"
                    : m.role === "human"
                      ? "Staff"
                      : "AI assistant";
                return (
                  <div
                    key={m.id}
                    className={cn(
                      "flex flex-col gap-1",
                      m.role === "user" ? "items-start" : "items-end",
                    )}
                  >
                    <span className="text-[11px] text-muted-foreground">
                      {roleLabel} &middot;{" "}
                      {DateTime.fromISO(m.created_at, {
                        zone: timezone,
                      }).toFormat("ccc d LLL, h:mm a")}
                    </span>
                    <div
                      className={cn(
                        "max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                        m.role === "user"
                          ? "bg-muted text-foreground"
                          : "bg-primary text-primary-foreground",
                      )}
                    >
                      {text}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          {thread.bookings.length > 0 && (
            <>
              <Separator />
              <div className="px-4 py-2 text-xs text-muted-foreground">
                Related booking:{" "}
                <span className="font-mono font-medium text-foreground">
                  {thread.bookings[0].reference_code}
                </span>{" "}
                ({thread.bookings[0].status})
              </div>
            </>
          )}

          <form onSubmit={handleReply} className="flex gap-2 border-t p-3">
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Reply to visitor as staff..."
              rows={2}
              className="resize-none"
            />
            <Button type="submit" disabled={sending || !replyText.trim()}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </>
      )}
    </div>
  );

  if (mobileThreadOnly) {
    return (
      <div className="h-[calc(100dvh-7rem)] rounded-lg border">{threadPane}</div>
    );
  }

  return (
    <div className="h-[calc(100dvh-7rem)] overflow-hidden rounded-lg border lg:grid lg:grid-cols-[360px_1fr]">
      <div className="h-full">{listPane}</div>
      <div className="hidden h-full lg:block">{threadPane}</div>
    </div>
  );
}
