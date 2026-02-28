"use client";

import { useEffect, useState } from "react";
import {
    format,
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    eachDayOfInterval,
    isSameMonth,
    isToday,
    isSameDay,
    addMonths,
    subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getMonthCalendarData, markOccurrenceComplete, markOccurrencePending } from "@/actions/tasks";
import { cn } from "@/lib/utils";

type OccurrenceWithTask = Awaited<ReturnType<typeof getMonthCalendarData>>[0];

const priorityDots = {
    high: "bg-red-400",
    med: "bg-amber-400",
    low: "bg-emerald-400",
};

function DayOccurrences({ occ }: { occ: OccurrenceWithTask }) {
    const dot = priorityDots[occ.task.priority as keyof typeof priorityDots] || priorityDots.med;
    return (
        <div className="flex items-center gap-1 text-xs truncate">
            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dot}`} />
            <span
                className={`truncate ${occ.status === "COMPLETED" ? "line-through text-muted-foreground" : ""
                    }`}
            >
                {occ.task.title}
            </span>
        </div>
    );
}

function SidePanel({
    date,
    occurrences,
    onClose,
    onRefresh,
}: {
    date: Date;
    occurrences: OccurrenceWithTask[];
    onClose: () => void;
    onRefresh: () => void;
}) {
    const [loading, setLoading] = useState<string | null>(null);

    const toggle = async (occ: OccurrenceWithTask) => {
        setLoading(occ.id);
        try {
            if (occ.status === "COMPLETED") {
                await markOccurrencePending(occ.id);
            } else {
                await markOccurrenceComplete(occ.id);
            }
            onRefresh();
        } finally {
            setLoading(null);
        }
    };

    return (
        <div className="fixed right-0 top-0 h-full w-80 bg-card border-l border-border/50 shadow-2xl z-40 flex flex-col animate-slide-in">
            <div className="flex items-center justify-between p-4 border-b border-border/30">
                <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                        {format(date, "EEEE")}
                    </p>
                    <h3 className="text-lg font-bold">{format(date, "MMMM d, yyyy")}</h3>
                </div>
                <Button
                    size="icon"
                    variant="ghost"
                    onClick={onClose}
                    className="h-8 w-8"
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {occurrences.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                        <div className="text-3xl mb-2">📅</div>
                        <p className="text-sm">No tasks for this day</p>
                    </div>
                ) : (
                    occurrences.map((occ) => (
                        <div
                            key={occ.id}
                            className={`p-3 rounded-lg border transition-all ${occ.status === "COMPLETED"
                                    ? "border-emerald-500/20 bg-emerald-500/5"
                                    : occ.status === "FAILED"
                                        ? "border-red-500/20 bg-red-500/5"
                                        : "border-border/50 bg-background"
                                }`}
                        >
                            <div className="flex items-start gap-2">
                                <button
                                    onClick={() => toggle(occ)}
                                    disabled={!!loading || occ.status === "FAILED"}
                                    className="mt-0.5 flex-shrink-0"
                                >
                                    {loading === occ.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                    ) : occ.status === "COMPLETED" ? (
                                        <div className="h-4 w-4 rounded-full bg-emerald-500 flex items-center justify-center">
                                            <div className="w-2 h-1 border-l-2 border-b-2 border-white rotate-[-45deg] translate-y-[-1px]" />
                                        </div>
                                    ) : (
                                        <div className="h-4 w-4 rounded-full border-2 border-border hover:border-primary transition-colors" />
                                    )}
                                </button>
                                <div className="flex-1 min-w-0">
                                    <p
                                        className={`text-sm font-medium ${occ.status === "COMPLETED"
                                                ? "line-through text-muted-foreground"
                                                : ""
                                            }`}
                                    >
                                        {occ.task.title}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                        <span
                                            className={`text-xs ${occ.task.mode === "SCHEDULED"
                                                    ? "text-violet-400"
                                                    : occ.task.mode === "DEADLINE"
                                                        ? "text-amber-400"
                                                        : "text-blue-400"
                                                }`}
                                        >
                                            {occ.task.mode === "SCHEDULED"
                                                ? `${occ.dueStartAt ? format(new Date(occ.dueStartAt), "h:mm a") : ""} – ${occ.dueEndAt ? format(new Date(occ.dueEndAt), "h:mm a") : ""}`
                                                : occ.task.mode}
                                        </span>
                                        {occ.status === "FAILED" && (
                                            <Badge variant="destructive" className="text-xs py-0">
                                                Failed
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

export default function CalendarPage() {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [occurrences, setOccurrences] = useState<OccurrenceWithTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);

    const fetchData = async () => {
        setLoading(true);
        try {
            const data = await getMonthCalendarData(
                currentDate.getFullYear(),
                currentDate.getMonth() + 1
            );
            setOccurrences(data as any);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [currentDate]);

    // Build calendar grid days
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const gridStart = startOfWeek(monthStart);
    const gridEnd = endOfWeek(monthEnd);
    const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

    const getOccurrencesForDay = (day: Date) =>
        occurrences.filter((o) => isSameDay(new Date(o.dueDate), day));

    const selectedDayOccurrences = selectedDate
        ? getOccurrencesForDay(selectedDate)
        : [];

    return (
        <div className={`h-screen flex flex-col ${selectedDate ? "pr-80" : ""} transition-all duration-300`}>
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/30 flex-shrink-0">
                <div className="flex items-center gap-4">
                    <h1 className="text-xl font-bold">
                        {format(currentDate, "MMMM yyyy")}
                    </h1>
                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setCurrentDate(subMonths(currentDate, 1))}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setCurrentDate(addMonths(currentDate, 1))}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentDate(new Date())}
                    className="text-xs"
                >
                    Today
                </Button>
            </div>

            {/* Day headers */}
            <div className="calendar-grid border-b border-border/30 flex-shrink-0">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div
                        key={d}
                        className="py-2 text-center text-xs font-medium text-muted-foreground uppercase tracking-wider"
                    >
                        {d}
                    </div>
                ))}
            </div>

            {/* Calendar grid */}
            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : (
                <div className="calendar-grid flex-1 overflow-auto">
                    {days.map((day) => {
                        const dayOccs = getOccurrencesForDay(day);
                        const isCurrentMonth = isSameMonth(day, currentDate);
                        const isTodayDate = isToday(day);
                        const isSelected = selectedDate && isSameDay(day, selectedDate);

                        return (
                            <div
                                key={day.toISOString()}
                                onClick={() => {
                                    if (selectedDate && isSameDay(day, selectedDate)) {
                                        setSelectedDate(null);
                                    } else {
                                        setSelectedDate(day);
                                    }
                                }}
                                className={cn(
                                    "border-b border-r border-border/20 p-2 cursor-pointer min-h-[100px] transition-colors hover:bg-accent/30",
                                    !isCurrentMonth && "opacity-40",
                                    isSelected && "bg-primary/10",
                                    "flex flex-col"
                                )}
                            >
                                {/* Day number */}
                                <div className="flex items-center justify-between mb-1">
                                    <span
                                        className={cn(
                                            "text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full",
                                            isTodayDate
                                                ? "bg-primary text-primary-foreground font-bold"
                                                : isCurrentMonth
                                                    ? "text-foreground"
                                                    : "text-muted-foreground"
                                        )}
                                    >
                                        {format(day, "d")}
                                    </span>
                                    {dayOccs.length > 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            {dayOccs.length}
                                        </span>
                                    )}
                                </div>

                                {/* Occurrences preview */}
                                <div className="space-y-0.5 overflow-hidden flex-1">
                                    {dayOccs.slice(0, 3).map((occ) => (
                                        <DayOccurrences key={occ.id} occ={occ} />
                                    ))}
                                    {dayOccs.length > 3 && (
                                        <p className="text-xs text-muted-foreground pl-2.5">
                                            +{dayOccs.length - 3} more
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Side Panel */}
            {selectedDate && (
                <SidePanel
                    date={selectedDate}
                    occurrences={selectedDayOccurrences}
                    onClose={() => setSelectedDate(null)}
                    onRefresh={fetchData}
                />
            )}
        </div>
    );
}
