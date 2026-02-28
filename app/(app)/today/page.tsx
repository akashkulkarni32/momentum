"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Plus, Clock, CheckCircle2, XCircle, RotateCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TaskForm } from "@/components/TaskForm";
import {
    getTodayData,
    markOccurrenceComplete,
    markOccurrencePending,
} from "@/actions/tasks";

type OccurrenceWithTask = Awaited<ReturnType<typeof getTodayData>>["scheduledItems"][0];

const priorityConfig = {
    high: { label: "High", className: "bg-red-500/20 text-red-400 border-red-500/30" },
    med: { label: "Med", className: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
    low: { label: "Low", className: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
};

function OccurrenceCard({ occ, onRefresh }: { occ: OccurrenceWithTask; onRefresh: () => void }) {
    const [loading, setLoading] = useState(false);
    const pri = priorityConfig[occ.task.priority as keyof typeof priorityConfig] || priorityConfig.med;
    const isCompleted = occ.status === "COMPLETED";
    const isFailed = occ.status === "FAILED";

    const toggle = async () => {
        setLoading(true);
        try {
            if (isCompleted) {
                await markOccurrencePending(occ.id);
            } else {
                await markOccurrenceComplete(occ.id);
            }
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className={`task-card group flex items-start gap-3 p-3.5 rounded-xl border transition-all ${isCompleted
                    ? "border-emerald-500/20 bg-emerald-500/5 opacity-70"
                    : isFailed
                        ? "border-red-500/20 bg-red-500/5 opacity-60"
                        : "border-border/50 bg-card hover:border-primary/30"
                }`}
        >
            <button
                onClick={toggle}
                disabled={loading || isFailed}
                className="mt-0.5 flex-shrink-0"
            >
                {loading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                ) : isCompleted ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : isFailed ? (
                    <XCircle className="h-5 w-5 text-red-400" />
                ) : (
                    <div className="h-5 w-5 rounded-full border-2 border-border group-hover:border-primary transition-colors" />
                )}
            </button>

            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                    <p
                        className={`text-sm font-medium truncate ${isCompleted ? "line-through text-muted-foreground" : ""
                            }`}
                    >
                        {occ.task.title}
                    </p>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span
                            className={`text-xs px-1.5 py-0.5 rounded border ${pri.className}`}
                        >
                            {pri.label}
                        </span>
                        {isFailed && (
                            <span className="text-xs px-1.5 py-0.5 rounded border bg-red-500/20 text-red-400 border-red-500/30">
                                Failed
                            </span>
                        )}
                    </div>
                </div>

                {occ.dueStartAt && occ.dueEndAt && (
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(occ.dueStartAt), "h:mm a")} –{" "}
                        {format(new Date(occ.dueEndAt), "h:mm a")}
                    </p>
                )}

                {occ.task.notes && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {occ.task.notes}
                    </p>
                )}
            </div>
        </div>
    );
}

// Simple time-based scheduled timeline
function ScheduledTimeline({
    items,
    onRefresh,
}: {
    items: OccurrenceWithTask[];
    onRefresh: () => void;
}) {
    if (items.length === 0) {
        return (
            <div className="text-center py-8 text-muted-foreground text-sm">
                <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
                No scheduled blocks today
            </div>
        );
    }

    // Sort by start time
    const sorted = [...items].sort(
        (a, b) =>
            new Date(a.dueStartAt || a.dueDate).getTime() -
            new Date(b.dueStartAt || b.dueDate).getTime()
    );

    return (
        <div className="space-y-2">
            {sorted.map((occ) => (
                <OccurrenceCard key={occ.id} occ={occ} onRefresh={onRefresh} />
            ))}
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
    }, []);

    const todayStr = format(new Date(), "EEEE, MMMM d");

    return (
        <div className="max-w-3xl mx-auto px-6 py-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-bold">{todayStr}</h1>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        {data
                            ? `${data.scheduledItems.length + data.freeItems.length} tasks total`
                            : "Loading your day..."}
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
                <div className="flex items-center justify-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : (
                <div className="space-y-8">
                    {/* Scheduled Timeline */}
                    <section>
                        <div className="flex items-center gap-2 mb-4">
                            <div className="w-2 h-2 rounded-full bg-violet-400" />
                            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
                                Scheduled Blocks
                            </h2>
                            {data && data.scheduledItems.length > 0 && (
                                <Badge variant="secondary" className="text-xs">
                                    {data.scheduledItems.length}
                                </Badge>
                            )}
                        </div>
                        <ScheduledTimeline
                            items={data?.scheduledItems || []}
                            onRefresh={fetchData}
                        />
                    </section>

                    {/* Free Time / Anytime + Deadline */}
                    <section>
                        <div className="flex items-center gap-2 mb-4">
                            <div className="w-2 h-2 rounded-full bg-indigo-400" />
                            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
                                Free Time
                            </h2>
                            {data && data.freeItems.length > 0 && (
                                <Badge variant="secondary" className="text-xs">
                                    {data.freeItems.length}
                                </Badge>
                            )}
                        </div>
                        {data && data.freeItems.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground text-sm">
                                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                All clear! No pending tasks.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {(data?.freeItems || []).map((occ) => (
                                    <OccurrenceCard key={occ.id} occ={occ} onRefresh={fetchData} />
                                ))}
                            </div>
                        )}
                    </section>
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
