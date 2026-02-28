"use client";

import { useEffect, useState, useRef } from "react";
import { format, startOfDay, getHours, getMinutes, differenceInMinutes } from "date-fns";
import { Plus, CheckCircle2, XCircle, Loader2, Clock, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TaskForm } from "@/components/TaskForm";
import {
    getTodayData,
    markOccurrenceComplete,
    markOccurrencePending,
} from "@/actions/tasks";

type OccurrenceWithTask = Awaited<ReturnType<typeof getTodayData>>["scheduledItems"][0];

const HOUR_HEIGHT = 64; // px per hour
const DAY_START_HOUR = 6; // 6 AM
const DAY_END_HOUR = 23;  // 11 PM
const TOTAL_HOURS = DAY_END_HOUR - DAY_START_HOUR;

const priorityConfig = {
    high: { dot: "bg-red-400", card: "border-red-500/40 bg-red-500/10", text: "text-red-300" },
    med: { dot: "bg-amber-400", card: "border-amber-500/40 bg-amber-500/10", text: "text-amber-300" },
    low: { dot: "bg-emerald-400", card: "border-emerald-500/40 bg-emerald-500/10", text: "text-emerald-300" },
};

/** Convert a datetime to pixel offset from DAY_START_HOUR */
function timeToY(dt: Date): number {
    const h = getHours(dt);
    const m = getMinutes(dt);
    return ((h - DAY_START_HOUR) + m / 60) * HOUR_HEIGHT;
}

function ScheduledBlock({
    occ,
    onRefresh,
}: {
    occ: OccurrenceWithTask;
    onRefresh: () => void;
}) {
    const [loading, setLoading] = useState(false);

    const start = occ.dueStartAt ? new Date(occ.dueStartAt) : new Date(occ.dueDate);
    const end = occ.dueEndAt ? new Date(occ.dueEndAt) : new Date(start.getTime() + 60 * 60 * 1000);

    const top = Math.max(0, timeToY(start));
    const height = Math.max(30, (differenceInMinutes(end, start) / 60) * HOUR_HEIGHT);
    const pri = priorityConfig[occ.task.priority as keyof typeof priorityConfig] || priorityConfig.med;
    const isCompleted = occ.status === "COMPLETED";
    const isFailed = occ.status === "FAILED";

    const toggle = async () => {
        setLoading(true);
        try {
            if (isCompleted) await markOccurrencePending(occ.id);
            else await markOccurrenceComplete(occ.id);
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className={`absolute left-1 right-1 rounded-lg border px-2.5 py-1.5 overflow-hidden transition-all cursor-pointer group ${isCompleted
                    ? "border-emerald-500/30 bg-emerald-500/10 opacity-70"
                    : isFailed
                        ? "border-red-500/30 bg-red-500/10 opacity-60"
                        : `${pri.card} hover:brightness-125`
                }`}
            style={{ top: `${top}px`, height: `${height}px` }}
            onClick={!isFailed && !loading ? toggle : undefined}
        >
            <div className="flex items-start gap-1.5 h-full">
                <div className="mt-0.5 flex-shrink-0">
                    {loading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    ) : isCompleted ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : isFailed ? (
                        <XCircle className="h-3.5 w-3.5 text-red-400" />
                    ) : (
                        <div className={`h-3.5 w-3.5 rounded-full border-2 border-current ${pri.text} group-hover:bg-current/20 transition-colors`} />
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <p
                        className={`text-xs font-semibold truncate leading-tight ${isCompleted ? "line-through text-muted-foreground" : "text-foreground"
                            }`}
                    >
                        {occ.task.title}
                    </p>
                    {height > 40 && (
                        <p className={`text-[10px] mt-0.5 ${pri.text}`}>
                            {format(start, "h:mm a")} – {format(end, "h:mm a")}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}

function FreeTaskRow({
    occ,
    onRefresh,
}: {
    occ: OccurrenceWithTask;
    onRefresh: () => void;
}) {
    const [loading, setLoading] = useState(false);
    const pri = priorityConfig[occ.task.priority as keyof typeof priorityConfig] || priorityConfig.med;
    const isCompleted = occ.status === "COMPLETED";
    const isFailed = occ.status === "FAILED";

    const toggle = async () => {
        setLoading(true);
        try {
            if (isCompleted) await markOccurrencePending(occ.id);
            else await markOccurrenceComplete(occ.id);
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className={`task-card group flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all ${isCompleted
                    ? "border-emerald-500/20 bg-emerald-500/5 opacity-70"
                    : isFailed
                        ? "border-red-500/20 bg-red-500/5 opacity-60"
                        : "border-border/50 bg-card hover:border-primary/30"
                }`}
        >
            <button
                onClick={!isFailed ? toggle : undefined}
                disabled={loading || isFailed}
                className="flex-shrink-0"
            >
                {loading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-muted-foreground" />
                ) : isCompleted ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                ) : isFailed ? (
                    <XCircle className="h-4.5 w-4.5 text-red-400" />
                ) : (
                    <div className={`h-4.5 w-4.5 rounded-full border-2 border-border group-hover:border-primary transition-colors`} style={{ width: 18, height: 18 }} />
                )}
            </button>

            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className={`text-sm font-medium truncate ${isCompleted ? "line-through text-muted-foreground" : ""}`}>
                        {occ.task.title}
                    </span>
                    <span className={`flex-shrink-0 w-1.5 h-1.5 rounded-full ${pri.dot}`} />
                </div>
                {occ.task.notes && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{occ.task.notes}</p>
                )}
            </div>

            <div className="flex-shrink-0">
                {occ.task.mode === "DEADLINE" && occ.task.deadlineAt && (
                    <span className="text-xs text-amber-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(occ.task.deadlineAt), "h:mm a")}
                    </span>
                )}
            </div>
        </div>
    );
}

/** Current time red line */
function CurrentTimeLine({ now }: { now: Date }) {
    const y = timeToY(now);
    if (y < 0 || y > TOTAL_HOURS * HOUR_HEIGHT) return null;
    return (
        <div
            className="absolute left-0 right-0 z-10 pointer-events-none"
            style={{ top: `${y}px` }}
        >
            <div className="flex items-center gap-0">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0 -ml-1.5" />
                <div className="flex-1 h-px bg-red-500" />
            </div>
        </div>
    );
}

export default function TodayPage() {
    const [data, setData] = useState<{
        scheduledItems: OccurrenceWithTask[];
        freeItems: OccurrenceWithTask[];
    } | null>(null);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [now, setNow] = useState(new Date());
    const timelineRef = useRef<HTMLDivElement>(null);

    const fetchData = async () => {
        try {
            const result = await getTodayData();
            setData(result as any);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const timer = setInterval(() => setNow(new Date()), 60_000);
        return () => clearInterval(timer);
    }, []);

    // Scroll timeline to current time on load
    useEffect(() => {
        if (!loading && timelineRef.current) {
            const y = timeToY(now) - 80;
            timelineRef.current.scrollTop = Math.max(0, y);
        }
    }, [loading]);

    const todayStr = format(new Date(), "EEEE, MMMM d");
    const hours = Array.from({ length: TOTAL_HOURS }, (_, i) => DAY_START_HOUR + i);

    return (
        <div className="h-screen flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/30 flex-shrink-0">
                <div>
                    <h1 className="text-xl font-bold">{todayStr}</h1>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        {format(now, "h:mm a")} · {data ? `${data.scheduledItems.length} scheduled · ${data.freeItems.length} free` : "Loading..."}
                    </p>
                </div>
                <Button
                    onClick={() => setShowForm(true)}
                    className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-lg shadow-violet-500/25"
                >
                    <Plus className="h-4 w-4" />
                    Quick Add
                </Button>
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : (
                <div className="flex-1 flex overflow-hidden">
                    {/* ── Timeline Column ─────────────────────────────── */}
                    <div className="flex-1 overflow-y-auto" ref={timelineRef}>
                        <div className="flex">
                            {/* Hour labels */}
                            <div className="w-16 flex-shrink-0 select-none">
                                {hours.map((h) => (
                                    <div
                                        key={h}
                                        className="flex items-start justify-end pr-3 text-[11px] text-muted-foreground"
                                        style={{ height: HOUR_HEIGHT }}
                                    >
                                        <span className="-mt-1.5">
                                            {h === 0 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            {/* Grid + Scheduled tasks */}
                            <div
                                className="flex-1 relative border-l border-border/30"
                                style={{ height: TOTAL_HOURS * HOUR_HEIGHT }}
                            >
                                {/* Hour grid lines */}
                                {hours.map((h) => (
                                    <div
                                        key={h}
                                        className="absolute left-0 right-0 border-t border-border/20"
                                        style={{ top: (h - DAY_START_HOUR) * HOUR_HEIGHT }}
                                    />
                                ))}

                                {/* Current time line */}
                                <CurrentTimeLine now={now} />

                                {/* Scheduled task blocks */}
                                {data?.scheduledItems.map((occ) => (
                                    <ScheduledBlock key={occ.id} occ={occ} onRefresh={fetchData} />
                                ))}

                                {/* Empty state for scheduled */}
                                {data?.scheduledItems.length === 0 && (
                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                        <p className="text-sm text-muted-foreground/40">No scheduled blocks today</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ── Free Time Sidebar ────────────────────────────── */}
                    <div className="w-80 flex-shrink-0 border-l border-border/30 flex flex-col">
                        <div className="px-4 py-3 border-b border-border/20 flex-shrink-0">
                            <div className="flex items-center gap-2">
                                <Inbox className="h-4 w-4 text-indigo-400" />
                                <h2 className="text-sm font-semibold text-foreground">Free Time</h2>
                                {data && data.freeItems.length > 0 && (
                                    <Badge variant="secondary" className="text-xs ml-auto">
                                        {data.freeItems.filter((o) => o.status === "PENDING").length} pending
                                    </Badge>
                                )}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-3 space-y-2">
                            {data?.freeItems.length === 0 ? (
                                <div className="text-center py-12 text-muted-foreground">
                                    <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                    <p className="text-sm">All clear!</p>
                                </div>
                            ) : (
                                data?.freeItems.map((occ) => (
                                    <FreeTaskRow key={occ.id} occ={occ} onRefresh={fetchData} />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            <TaskForm
                open={showForm}
                onClose={() => {
                    setShowForm(false);
                    fetchData();
                }}
            />
        </div>
    );
}
