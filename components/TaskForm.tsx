"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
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
import { Badge } from "@/components/ui/badge";
import { createTask, updateTask } from "@/actions/tasks";
import { Task, RecurrenceRule } from "@/lib/types";
import { Loader2, Repeat, AlertCircle } from "lucide-react";

interface TaskFormProps {
    open: boolean;
    onClose: () => void;
    editTask?: Task | null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
    const [deadlineAt, setDeadlineAt] = useState(
        editTask?.deadlineAt
            ? format(new Date(editTask.deadlineAt), "yyyy-MM-dd'T'HH:mm")
            : ""
    );
    const [startAt, setStartAt] = useState(
        editTask?.startAt
            ? format(new Date(editTask.startAt), "yyyy-MM-dd'T'HH:mm")
            : ""
    );
    const [endAt, setEndAt] = useState(
        editTask?.endAt
            ? format(new Date(editTask.endAt), "yyyy-MM-dd'T'HH:mm")
            : ""
    );

    // Recurrence state
    const [isRecurring, setIsRecurring] = useState(!!editTask?.recurrenceRule);
    const [frequency, setFrequency] = useState<"DAILY" | "WEEKLY" | "MONTHLY">(
        rr?.frequency || "DAILY"
    );
    const [interval, setInterval] = useState(rr?.interval || 1);
    const [byWeekdays, setByWeekdays] = useState<number[]>(
        rr?.byWeekdays || []
    );
    const [monthDay, setMonthDay] = useState<number>(rr?.monthDay || 1);
    const [recurrenceStartDate, setRecurrenceStartDate] = useState(
        rr?.startDate || format(new Date(), "yyyy-MM-dd")
    );
    const [recurrenceEndDate, setRecurrenceEndDate] = useState(
        rr?.endDate || ""
    );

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

        if (mode === "SCHEDULED" && (!startAt || !endAt)) {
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
                    deadlineAt: mode === "DEADLINE" && deadlineAt ? deadlineAt : null,
                    startAt: mode === "SCHEDULED" && startAt ? startAt : null,
                    endAt: mode === "SCHEDULED" && endAt ? endAt : null,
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

    const priorityColors = {
        low: "success" as const,
        med: "warning" as const,
        high: "destructive" as const,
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

                    {/* Priority + Mode row */}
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

                    {/* Mode-specific fields */}
                    {mode === "DEADLINE" && (
                        <div className="space-y-1.5">
                            <Label htmlFor="deadlineAt">Deadline</Label>
                            <Input
                                id="deadlineAt"
                                type="datetime-local"
                                value={deadlineAt}
                                onChange={(e) => setDeadlineAt(e.target.value)}
                            />
                        </div>
                    )}

                    {mode === "SCHEDULED" && (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="startAt">Start Time *</Label>
                                <Input
                                    id="startAt"
                                    type="datetime-local"
                                    value={startAt}
                                    onChange={(e) => setStartAt(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="endAt">End Time *</Label>
                                <Input
                                    id="endAt"
                                    type="datetime-local"
                                    value={endAt}
                                    onChange={(e) => setEndAt(e.target.value)}
                                />
                            </div>
                        </div>
                    )}

                    {/* Recurrence Toggle */}
                    <div className="border border-border/50 rounded-lg p-3 space-y-3">
                        <button
                            type="button"
                            onClick={() => setIsRecurring(!isRecurring)}
                            className="flex items-center gap-2 text-sm font-medium text-foreground hover:text-primary transition-colors"
                        >
                            <Repeat className="h-4 w-4" />
                            {isRecurring ? "Recurring (on)" : "Make Recurring"}
                            <div
                                className={`ml-auto w-10 h-5 rounded-full transition-colors ${isRecurring ? "bg-primary" : "bg-muted"
                                    } relative`}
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
                                            <span className="text-sm text-muted-foreground">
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
