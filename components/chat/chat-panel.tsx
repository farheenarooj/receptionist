"use client";

import * as React from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { DateTime } from "luxon";
import {
  CalendarPlus,
  MapPin,
  MessageSquare,
  PanelRightClose,
  Send,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

interface ChatPanelProps {
  mode?: "full" | "demo" | "faq" | "offline";
  businessName: string;
  assistantName: string;
  timezone: string;
}

interface StaffPolledMessage {
  id: string;
  role: "human";
  content: unknown;
  created_at: string;
}

const QUICK_REPLIES = [
  { label: "Book an appointment", icon: CalendarPlus },
  { label: "Hours & location", icon: MapPin },
  { label: "Services & prices", icon: Sparkles },
];

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "00000000-0000-0000-0000-000000000000";
  const key = "receptionist_session_id";
  let id = window.sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    window.sessionStorage.setItem(key, id);
  }
  return id;
}

function getMessageText(msg: UIMessage): string {
  return (msg.parts ?? [])
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

function extractOfferedSlots(msg: UIMessage): { start: string; end: string }[] {
  const slots: { start: string; end: string }[] = [];
  for (const part of msg.parts ?? []) {
    const p = part as {
      type?: string;
      toolName?: string;
      state?: string;
      output?: { ok?: boolean; data?: { slots?: { start: string; end: string }[] } };
    };
    if (
      (p.type === "tool-check_availability" || p.toolName === "check_availability") &&
      p.state === "output-available" &&
      p.output?.ok &&
      Array.isArray(p.output.data?.slots)
    ) {
      for (const s of p.output.data.slots.slice(0, 6)) {
        slots.push(s);
      }
    }
  }
  return slots;
}

export function ChatPanel({
  mode = "full",
  businessName,
  assistantName,
  timezone,
}: ChatPanelProps) {
  const isMobile = useIsMobile();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = React.useState(false);
  const [panelWidth, setPanelWidth] = React.useState(420);
  const [isResizing, setIsResizing] = React.useState(false);
  const [sessionId] = React.useState<string>(() => getOrCreateSessionId());
  const [input, setInput] = React.useState("");
  const [isEscalated, setIsEscalated] = React.useState(false);
  const [staffMessages, setStaffMessages] = React.useState<StaffPolledMessage[]>([]);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  const transport = React.useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { sessionId },
      }),
    [sessionId],
  );

  const { messages, sendMessage, status, error } = useChat({
    transport,
    onFinish: ({ message }) => {
      for (const part of message.parts ?? []) {
        const p = part as { type?: string; toolName?: string; state?: string };
        if (
          (p.type === "tool-escalate_to_human" ||
            p.toolName === "escalate_to_human") &&
          p.state === "output-available"
        ) {
          setIsEscalated(true);
        }
      }
    },
  });

  const isBusy = status === "submitted" || status === "streaming";

  // Poll for staff replies while escalated
  React.useEffect(() => {
    if (!isEscalated) return;
    let cancelled = false;

    const poll = async () => {
      const lastTs =
        staffMessages.length > 0
          ? staffMessages[staffMessages.length - 1].created_at
          : undefined;
      const params = new URLSearchParams({ sessionId });
      if (lastTs) params.set("after", lastTs);

      try {
        const res = await fetch(`/api/chat/messages?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          status: string;
          messages: StaffPolledMessage[];
        };
        if (cancelled) return;
        if (data.status === "active") {
          setIsEscalated(false);
        }
        if (data.messages?.length) {
          setStaffMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const fresh = data.messages.filter((m) => !seen.has(m.id));
            return fresh.length ? [...prev, ...fresh] : prev;
          });
        }
      } catch {
        // Ignore transient poll errors
      }
    };

    const timer = window.setInterval(poll, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isEscalated, sessionId, staffMessages]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages, staffMessages, isBusy]);

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isBusy || trimmed.length > 1000) return;
    setInput("");
    void sendMessage({ text: trimmed });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const formatSlot = (iso: string) =>
    DateTime.fromISO(iso, { zone: timezone }).toFormat("ccc d LLL, h:mm a");

  const beginResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizing(true);
  };

  const resizePanel = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizing) return;
    const nextWidth = window.innerWidth - event.clientX;
    setPanelWidth(Math.min(560, Math.max(340, nextWidth)));
  };

  const resizeWithKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowLeft" ? -20 : 20;
    setPanelWidth((width) => Math.min(560, Math.max(340, width + delta)));
  };

  const panelContent = (
    <div className="flex h-full flex-col bg-white/80 backdrop-blur-xl">
      {/* Header */}
      <div className="flex min-w-0 items-center justify-between gap-3 border-b border-primary/10 bg-white/70 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="min-w-0 truncate whitespace-nowrap text-sm font-extrabold tracking-tight">
              {businessName}
            </h2>
            <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-primary">
              {{ full: "Online", demo: "Demo", faq: "Clinic FAQ", offline: "Offline" }[mode]}
            </span>
          </div>
          <p className="truncate text-[11px] text-muted-foreground">
            {mode === "faq" ? "Clinic information" : `${assistantName} · AI receptionist`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {mode === "full" && !isEscalated && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => handleSend("I'd like to talk to a person.")}
              disabled={isBusy}
            >
              <span className="hidden sm:inline">Talk to a person</span>
            </Button>
          )}
          {!isMobile && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Collapse chat"
              onClick={() => setDesktopCollapsed(true)}
            >
              <PanelRightClose className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Escalation Banner */}
      {isEscalated && (
        <div className="border-b bg-muted/60 px-4 py-2 text-xs text-foreground">
          Connected to team handoff. A staff member will reply here shortly.
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1 px-4 py-4">
        <div className="space-y-4" aria-live="polite">
          {/* Initial Greeting */}
          <div className="flex flex-col items-start gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Assistant
            </span>
            <div className="max-w-[85%] rounded-3xl rounded-tl-md bg-muted px-4 py-3 text-sm leading-relaxed text-foreground">
              {mode === "full" ? (
                <>Hi, I&apos;m {assistantName}, the virtual assistant for {businessName}.
                I can answer questions, book a visit, or take a message. How can I help?</>
              ) : mode === "offline" ? (
                "The clinic is temporarily offline. Please try again later."
              ) : (
                <>Hi 👋 {mode === "faq" ? "This is the clinic FAQ." : `I'm ${assistantName}, the demo assistant.`} Ask about hours, location or prices. Booking and staff messages are unavailable. Please don’t share personal details.</>
              )}
            </div>
          </div>

          {/* First-turn quick replies */}
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {QUICK_REPLIES.filter(chip => mode === "full" || chip.icon !== CalendarPlus).map((chip) => {
                const Icon = chip.icon;
                return (
                <Button
                  key={chip.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => handleSend(chip.label)}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {chip.label}
                </Button>
                );
              })}
            </div>
          )}

          {/* Conversation messages */}
          {messages.map((msg) => {
            const text = getMessageText(msg);
            const isUser = msg.role === "user";
            const offeredSlots = !isUser ? extractOfferedSlots(msg) : [];

            if (!text && offeredSlots.length === 0) return null;

            return (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col gap-1.5",
                  isUser ? "items-end" : "items-start",
                )}
              >
                {!isUser && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Assistant
                  </span>
                )}
                {text && (
                  <div
                    className={cn(
                      "max-w-[85%] whitespace-pre-wrap break-words rounded-3xl px-4 py-3 text-sm leading-6",
                      isUser
                        ? "rounded-br-md bg-primary text-primary-foreground shadow-md shadow-primary/15"
                        : "rounded-tl-md bg-muted text-foreground",
                    )}
                  >
                    {text}
                  </div>
                )}
                {offeredSlots.length > 0 && (
                  <div className="grid max-w-[90%] grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {offeredSlots.map((slot) => {
                      const label = formatSlot(slot.start);
                      return (
                        <Button
                          key={slot.start}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="justify-start text-xs"
                          disabled={isBusy}
                          onClick={() => handleSend(`I'd like ${label}`)}
                        >
                          {label}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Polled staff messages */}
          {staffMessages.map((sm) => {
            const text =
              typeof sm.content === "string"
                ? sm.content
                : Array.isArray(sm.content)
                  ? (sm.content as { text?: string }[])
                      .map((p) => p.text ?? "")
                      .join("")
                  : "";
            if (!text) return null;
            return (
              <div key={sm.id} className="flex flex-col items-start gap-1">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Staff
                </span>
                <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg border bg-background px-3 py-2 text-sm text-foreground">
                  {text}
                </div>
              </div>
            );
          })}

          {isBusy && (
            <div className="text-xs text-muted-foreground">
              Assistant is typing...
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">
                I couldn’t get a reply. Please try again in a moment.
              </AlertDescription>
            </Alert>
          )}

          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Composer */}
      <div className="border-t border-primary/10 bg-white/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={mode === "full" ? "Ask a question or book a time" : "Ask about the clinic"}
            rows={1}
            maxLength={1000}
            disabled={isBusy}
            aria-label="Message"
            className="min-h-[40px] max-h-[120px] resize-none text-base md:text-sm"
          />
          <Button
            type="button"
            size="icon"
            aria-label="Send"
            disabled={isBusy || !input.trim()}
            onClick={() => handleSend(input)}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{mode === "faq" ? "Clinic FAQ · preset answers" : "AI assistant · simple answers"}</span>
          {input.length > 800 && <span>{input.length}/1000</span>}
        </div>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <>
        <div className="fixed bottom-4 right-4 z-40">
          <Button
            size="lg"
            className="rounded-full shadow-sm"
            onClick={() => setMobileOpen(true)}
          >
            <MessageSquare className="h-4 w-4" />
            Chat
          </Button>
        </div>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="bottom"
            className="flex h-dvh w-full max-w-none flex-col p-0"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{businessName} Chat</SheetTitle>
            </SheetHeader>
            {panelContent}
          </SheetContent>
        </Sheet>
      </>
    );
  }

  if (desktopCollapsed) {
    return (
      <div className="fixed bottom-6 right-6 z-40">
        <Button
          size="lg"
          className="rounded-full shadow-sm"
          onClick={() => setDesktopCollapsed(false)}
        >
          <MessageSquare className="h-4 w-4" />
          Chat with {assistantName}
        </Button>
      </div>
    );
  }

  return (
    <aside
      className="relative hidden h-dvh border-l lg:sticky lg:top-0 lg:flex lg:flex-col"
      style={{ width: panelWidth }}
    >
      <div
        role="separator"
        aria-label="Resize AI assistant panel"
        aria-valuemin={340}
        aria-valuemax={560}
        aria-valuenow={panelWidth}
        tabIndex={0}
        onPointerDown={beginResize}
        onPointerMove={resizePanel}
        onPointerUp={() => setIsResizing(false)}
        onPointerCancel={() => setIsResizing(false)}
        onKeyDown={resizeWithKeyboard}
        className="group absolute -left-1 top-0 z-20 hidden h-full w-2 cursor-col-resize lg:block"
      >
        <span className="absolute left-0 top-1/2 h-16 w-1 -translate-y-1/2 rounded-full bg-primary/20 transition-colors group-hover:bg-primary" />
      </div>
      {panelContent}
    </aside>
  );
}
