"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format, parse } from "date-fns";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { createTask, updateTask } from "@/actions/tasks";
import { Task, RecurrenceRule } from "@/lib/types";
import { Loader2, Repeat, AlertCircle, Clock } from "lucide-react";

interface TaskFormProps {
    open: boolean;
    onClose: () => void;
    editTask?: Task | null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Generate time options in 15-min increments */
function generateTimeOptions() {
    const options: { label: string; value: string }[] = [];
    for (let h = 0; h < 24; h++) {
        for (let m = 0; m < 60; m += 15) {
            const date = new Date(2000, 0, 1, h, m);
            const label = format(date, "h:mm a");
            const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
            options.push({ label, value });
        }
    }
    return options;
}

const TIME_OPTIONS = generateTimeOptions();

/** Combine a date string (yyyy-MM-dd) + time string (HH:mm) into ISO datetime */
function combineDatetime(dateStr: string, timeStr: string): string {
    return `${dateStr}T${timeStr}:00`;
}

/** Split ISO datetime into { date: "yyyy-MM-dd", time: "HH:mm" } */
function splitDatetime(iso: Date | string | null | undefined): { date: string; time: string } {
    if (!iso) return { date: format(new Date(), "yyyy-MM-dd"), time: "09:00" };
    const d = new Date(iso);
    const h = d.getHours();
    const m = d.getMinutes();
    // Round to nearest 15 min
    const roundedM = Math.round(m / 15) * 15;
    const hAdj = roundedM === 60 ? (h + 1) % 24 : h;
    const mAdj = roundedM === 60 ? 0 : roundedM;
    return {
        date: format(d, "yyyy-MM-dd"),
        time: `${String(hAdj).padStart(2, "0")}:${String(mAdj).padStart(2, "0")}`,
    };
}

/** Accessible time picker with 15-min selects */
function TimePicker({
    id,
    date,
    time,
    onDateChange,
    onTimeChange,
}: {
    id: string;
    date: string;
    time: string;
    onDateChange: (v: string) => void;
    onTimeChange: (v: string) => void;
}) {
    return (
        <div className="flex gap-2">
            <Input
                id={id}
                type="date"
                value={date}
                onChange={(e) => onDateChange(e.target.value)}
                className="flex-1"
            />
            <Select value={time} onValueChange={onTimeChange}>
                <SelectTrigger className="w-36">
                    <Clock className="h-3.5 w-3.5 mr-1 text-muted-foreground flex-shrink-0" />
                    <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                    {TIME_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export function TaskForm({ open, onClose, editTask }: TaskFormProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const rr = editTask?.recurrenceRule as RecurrenceRule | null | undefined;

    const [title, setTitle] = useState(editTask?.title || "");
    const [notes, setNotes] = useState(editTask?.notes || "");
    const [priority, setPriority] = useState<"low" | "med" | "high">(
        editTask?.priority || "med"
    );
    const [mode, setMode] = useState<"ANYTIME" | "DEADLINE" | "SCHEDULED">(
        editTask?.mode || "ANYTIME"
    );

    // Deadline fields (date + time separately)
    const splitDeadline = splitDatetime(editTask?.deadlineAt);
    const [deadlineDate, setDeadlineDate] = useState(splitDeadline.date);
    const [deadlineTime, setDeadlineTime] = useState(splitDeadline.time);

    // Scheduled fields
    const splitStart = splitDatetime(editTask?.startAt);
    const splitEnd = splitDatetime(editTask?.endAt);
    const [startDate, setStartDate] = useState(splitStart.date);
    const [startTime, setStartTime] = useState(splitStart.time);
    const [endDate, setEndDate] = useState(splitEnd.date);
    const [endTime, setEndTime] = useState(splitEnd.time);

    // Recurrence state
    const [isRecurring, setIsRecurring] = useState(!!editTask?.recurrenceRule);
    const [frequency, setFrequency] = useState<"DAILY" | "WEEKLY" | "MONTHLY">(
        rr?.frequency || "DAILY"
    );
    const [interval, setInterval] = useState(rr?.interval || 1);
    const [byWeekdays, setByWeekdays] = useState<number[]>(rr?.byWeekdays || []);
    const [monthDay, setMonthDay] = useState<number>(rr?.monthDay || 1);
    const [recurrenceStartDate, setRecurrenceStartDate] = useState(
        rr?.startDate || format(new Date(), "yyyy-MM-dd")
    );
    const [recurrenceEndDate, setRecurrenceEndDate] = useState(rr?.endDate || "");

    const toggleWeekday = (day: number) => {
        setByWeekdays((prev) =>
            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!title.trim()) {
            setError("Title is required");
            return;
        }
        if (mode === "SCHEDULED" && (!startDate || !endDate)) {
            setError("Scheduled tasks require start and end times");
            return;
        }

        const recurrenceRule: RecurrenceRule | null = isRecurring
            ? {
                frequency,
                interval,
                byWeekdays: frequency === "WEEKLY" ? byWeekdays : undefined,
                monthDay: frequency === "MONTHLY" ? monthDay : undefined,
                startDate: recurrenceStartDate,
                endDate: recurrenceEndDate || null,
            }
            : null;

        startTransition(async () => {
            try {
                const payload = {
                    title: title.trim(),
                    notes: notes.trim() || undefined,
                    priority,
                    mode,
                    deadlineAt:
                        mode === "DEADLINE" && deadlineDate
                            ? combineDatetime(deadlineDate, deadlineTime)
                            : null,
                    startAt:
                        mode === "SCHEDULED" && startDate
                            ? combineDatetime(startDate, startTime)
                            : null,
                    endAt:
                        mode === "SCHEDULED" && endDate
                            ? combineDatetime(endDate, endTime)
                            : null,
                    recurrenceRule,
                };

                if (editTask) {
                    await updateTask(editTask.id, payload);
                } else {
                    await createTask(payload);
                }

                router.refresh();
                onClose();
            } catch (err: any) {
                setError(err.message || "Something went wrong");
            }
        });
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {editTask ? "Edit Task" : "Create New Task"}
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
                            <AlertCircle className="h-4 w-4 flex-shrink-0" />
                            {error}
                        </div>
                    )}

                    {/* Title */}
                    <div className="space-y-1.5">
                        <Label htmlFor="title">Title *</Label>
                        <Input
                            id="title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="What needs to be done?"
                            autoFocus
                        />
                    </div>

                    {/* Notes */}
                    <div className="space-y-1.5">
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea
                            id="notes"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Add details..."
                            rows={2}
                        />
                    </div>

                    {/* Priority + Mode */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Priority</Label>
                            <Select
                                value={priority}
                                onValueChange={(v) => setPriority(v as any)}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="low">🟢 Low</SelectItem>
                                    <SelectItem value="med">🟡 Medium</SelectItem>
                                    <SelectItem value="high">🔴 High</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Mode</Label>
                            <Select value={mode} onValueChange={(v) => setMode(v as any)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ANYTIME">📋 Anytime</SelectItem>
                                    <SelectItem value="DEADLINE">⏰ Deadline</SelectItem>
                                    <SelectItem value="SCHEDULED">📅 Scheduled</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* DEADLINE: date + 15-min time picker */}
                    {mode === "DEADLINE" && (
                        <div className="space-y-1.5">
                            <Label>Deadline</Label>
                            <TimePicker
                                id="deadline"
                                date={deadlineDate}
                                time={deadlineTime}
                                onDateChange={setDeadlineDate}
                                onTimeChange={setDeadlineTime}
                            />
                        </div>
                    )}

                    {/* SCHEDULED: start + end with 15-min time pickers */}
                    {mode === "SCHEDULED" && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Start Time *</Label>
                                <TimePicker
                                    id="start"
                                    date={startDate}
                                    time={startTime}
                                    onDateChange={setStartDate}
                                    onTimeChange={setStartTime}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>End Time *</Label>
                                <TimePicker
                                    id="end"
                                    date={endDate}
                                    time={endTime}
                                    onDateChange={setEndDate}
                                    onTimeChange={setEndTime}
                                />
                            </div>
                        </div>
                    )}

                    {/* Recurrence Toggle */}
                    <div className="border border-border/50 rounded-lg p-3 space-y-3">
                        <button
                            type="button"
                            onClick={() => setIsRecurring(!isRecurring)}
                            className="flex items-center gap-2 text-sm font-medium text-foreground hover:text-primary transition-colors w-full"
                        >
                            <Repeat className="h-4 w-4" />
                            {isRecurring ? "Recurring (on)" : "Make Recurring"}
                            <div
                                className={`ml-auto w-10 h-5 rounded-full transition-colors ${isRecurring ? "bg-primary" : "bg-muted"
                                    } relative flex-shrink-0`}
                            >
                                <div
                                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${isRecurring ? "translate-x-5" : "translate-x-0"
                                        }`}
                                />
                            </div>
                        </button>

                        {isRecurring && (
                            <div className="space-y-3 pt-2 border-t border-border/30">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <Label>Frequency</Label>
                                        <Select
                                            value={frequency}
                                            onValueChange={(v) => setFrequency(v as any)}
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="DAILY">Daily</SelectItem>
                                                <SelectItem value="WEEKLY">Weekly</SelectItem>
                                                <SelectItem value="MONTHLY">Monthly</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Every</Label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type="number"
                                                min={1}
                                                max={12}
                                                value={interval}
                                                onChange={(e) =>
                                                    setInterval(Math.max(1, parseInt(e.target.value) || 1))
                                                }
                                            />
                                            <span className="text-sm text-muted-foreground whitespace-nowrap">
                                                {frequency === "DAILY"
                                                    ? "day(s)"
                                                    : frequency === "WEEKLY"
                                                        ? "wk(s)"
                                                        : "mo(s)"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {frequency === "WEEKLY" && (
                                    <div className="space-y-1.5">
                                        <Label>On days</Label>
                                        <div className="flex gap-1 flex-wrap">
                                            {WEEKDAYS.map((day, i) => (
                                                <button
                                                    key={day}
                                                    type="button"
                                                    onClick={() => toggleWeekday(i)}
                                                    className={`px-2 py-1 rounded text-xs font-medium transition-colors ${byWeekdays.includes(i)
                                                            ? "bg-primary text-primary-foreground"
                                                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                                                        }`}
                                                >
                                                    {day}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {frequency === "MONTHLY" && (
                                    <div className="space-y-1.5">
                                        <Label>Day of month</Label>
                                        <Input
                                            type="number"
                                            min={1}
                                            max={31}
                                            value={monthDay}
                                            onChange={(e) =>
                                                setMonthDay(
                                                    Math.min(31, Math.max(1, parseInt(e.target.value) || 1))
                                                )
                                            }
                                        />
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <Label>Starts</Label>
                                        <Input
                                            type="date"
                                            value={recurrenceStartDate}
                                            onChange={(e) => setRecurrenceStartDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Ends (optional)</Label>
                                        <Input
                                            type="date"
                                            value={recurrenceEndDate}
                                            onChange={(e) => setRecurrenceEndDate(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending}>
                            {isPending ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Saving...
                                </>
                            ) : editTask ? (
                                "Update Task"
                            ) : (
                                "Create Task"
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
