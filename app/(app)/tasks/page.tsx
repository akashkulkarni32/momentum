"use client";

import { useEffect, useState, useTransition } from "react";
import { format } from "date-fns";
import {
    Plus,
    Search,
    CheckCircle2,
    XCircle,
    Trash2,
    RotateCcw,
    Edit,
    Loader2,
    Flame,
    CalendarClock,
    Clock,
    Inbox,
    Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TaskForm } from "@/components/TaskForm";
import {
    getInboxTasks,
    deleteTask,
    restoreTask,
    permanentlyDeleteTask,
    markOccurrenceComplete,
    markOccurrencePending,
    getTaskStreaks,
} from "@/actions/tasks";
import { Task } from "@/lib/types";

type InboxTask = Awaited<ReturnType<typeof getInboxTasks>>[0];

const priorityConfig = {
    high: { label: "High", className: "bg-red-500/20 text-red-400 border-red-500/30" },
    med: { label: "Med", className: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
    low: { label: "Low", className: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
};

const modeConfig = {
    ANYTIME: { label: "Anytime", icon: Inbox, color: "text-blue-400" },
    DEADLINE: { label: "Deadline", icon: Clock, color: "text-amber-400" },
    SCHEDULED: { label: "Scheduled", icon: CalendarClock, color: "text-violet-400" },
};

function TaskCard({
    task,
    tab,
    onRefresh,
    onEdit,
}: {
    task: InboxTask;
    tab: string;
    onRefresh: () => void;
    onEdit: (task: Task) => void;
}) {
    const [loading, setLoading] = useState(false);
    const [streak, setStreak] = useState<{ currentStreak: number; bestStreak: number } | null>(null);

    const pri = priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.med;
    const modeInfo = modeConfig[task.mode as keyof typeof modeConfig];

    useEffect(() => {
        if (task.recurrenceRule) {
            getTaskStreaks(task.id).then(setStreak);
        }
    }, [task.id, task.recurrenceRule]);

    const latestOcc = task.occurrences[0];

    const handleToggleComplete = async () => {
        if (!latestOcc) return;
        setLoading(true);
        try {
            if (latestOcc.status === "COMPLETED") {
                await markOccurrencePending(latestOcc.id);
            } else {
                await markOccurrenceComplete(latestOcc.id);
            }
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        setLoading(true);
        try {
            await deleteTask(task.id);
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    const handleRestore = async () => {
        setLoading(true);
        try {
            await restoreTask(task.id);
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    const handlePermanentDelete = async () => {
        if (!confirm("Permanently delete this task? This cannot be undone.")) return;
        setLoading(true);
        try {
            await permanentlyDeleteTask(task.id);
            onRefresh();
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="task-card group flex items-start gap-3 p-4 rounded-xl border border-border/50 bg-card hover:border-primary/20 transition-all">
            {/* Checkbox */}
            {tab !== "deleted" && (
                <button
                    onClick={handleToggleComplete}
                    disabled={loading || tab === "failed"}
                    className="mt-0.5 flex-shrink-0"
                >
                    {loading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    ) : tab === "completed" || latestOcc?.status === "COMPLETED" ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : tab === "failed" ? (
                        <XCircle className="h-5 w-5 text-red-400" />
                    ) : (
                        <div className="h-5 w-5 rounded-full border-2 border-border group-hover:border-primary transition-colors" />
                    )}
                </button>
            )}

            <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2 flex-wrap">
                    <p
                        className={`text-sm font-medium ${tab === "completed" ? "line-through text-muted-foreground" : "text-foreground"
                            }`}
                    >
                        {task.title}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-xs px-1.5 py-0.5 rounded border ${pri.className}`}>
                            {pri.label}
                        </span>
                        {modeInfo && (
                            <span className={`text-xs ${modeInfo.color} flex items-center gap-0.5`}>
                                <modeInfo.icon className="h-3 w-3" />
                                {modeInfo.label}
                            </span>
                        )}
                        {task.recurrenceRule && (
                            <Badge variant="info" className="text-xs">
                                🔁 Recurring
                            </Badge>
                        )}
                    </div>
                </div>

                {task.notes && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{task.notes}</p>
                )}

                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    {task.deadlineAt && (
                        <span className="text-xs text-amber-400 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Due {format(new Date(task.deadlineAt), "MMM d")}
                        </span>
                    )}
                    {task.startAt && (
                        <span className="text-xs text-violet-400 flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" />
                            {format(new Date(task.startAt), "MMM d, h:mm a")}
                        </span>
                    )}
                    {streak && streak.currentStreak > 0 && (
                        <span className="text-xs text-amber-400 flex items-center gap-1">
                            <Flame className="h-3 w-3" />
                            {streak.currentStreak} day streak
                        </span>
                    )}
                    {streak && streak.bestStreak > 0 && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Star className="h-3 w-3" />
                            Best: {streak.bestStreak}
                        </span>
                    )}
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                {tab === "deleted" ? (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleRestore}
                            disabled={loading}
                            className="h-7 w-7 p-0 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                            title="Restore"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={handlePermanentDelete}
                            disabled={loading}
                            className="h-7 w-7 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            title="Delete permanently"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                    </>
                ) : (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onEdit(task as unknown as Task)}
                            disabled={loading}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                            title="Edit"
                        >
                            <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleDelete}
                            disabled={loading}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                            title="Delete"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}

function EmptyState({ tab }: { tab: string }) {
    const msgs = {
        pending: { icon: "📋", text: "No pending tasks. Add one!" },
        completed: { icon: "✅", text: "No completed tasks yet." },
        failed: { icon: "⚠️", text: "No failed tasks. Great work!" },
        deleted: { icon: "🗑️", text: "Trash is empty." },
    };
    const m = msgs[tab as keyof typeof msgs] || msgs.pending;
    return (
        <div className="text-center py-16 text-muted-foreground">
            <div className="text-4xl mb-3">{m.icon}</div>
            <p className="text-sm">{m.text}</p>
        </div>
    );
}

export default function TasksPage() {
    const [tab, setTab] = useState("pending");
    const [tasks, setTasks] = useState<InboxTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editTask, setEditTask] = useState<Task | null>(null);

    const fetchTasks = async () => {
        setLoading(true);
        try {
            const data = await getInboxTasks(tab as any);
            setTasks(data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTasks();
    }, [tab]);

    const filtered = tasks.filter((t) =>
        t.title.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="max-w-3xl mx-auto px-6 py-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold">Tasks</h1>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        Manage your task backlog
                    </p>
                </div>
                <Button
                    onClick={() => setShowForm(true)}
                    className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-lg shadow-violet-500/25"
                >
                    <Plus className="h-4 w-4" />
                    New Task
                </Button>
            </div>

            {/* Search */}
            <div className="relative mb-6">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tasks..."
                    className="pl-9"
                />
            </div>

            {/* Tabs */}
            <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="mb-6 grid w-full grid-cols-4">
                    <TabsTrigger value="pending">Pending</TabsTrigger>
                    <TabsTrigger value="completed">Completed</TabsTrigger>
                    <TabsTrigger value="failed">Failed</TabsTrigger>
                    <TabsTrigger value="deleted">Deleted</TabsTrigger>
                </TabsList>

                {(["pending", "completed", "failed", "deleted"] as const).map((t) => (
                    <TabsContent key={t} value={t}>
                        {loading ? (
                            <div className="flex items-center justify-center py-16">
                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            </div>
                        ) : filtered.length === 0 ? (
                            <EmptyState tab={t} />
                        ) : (
                            <div className="space-y-2">
                                {filtered.map((task) => (
                                    <TaskCard
                                        key={task.id}
                                        task={task}
                                        tab={t}
                                        onRefresh={fetchTasks}
                                        onEdit={(task) => {
                                            setEditTask(task);
                                            setShowForm(true);
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </TabsContent>
                ))}
            </Tabs>

            <TaskForm
                open={showForm}
                onClose={() => {
                    setShowForm(false);
                    setEditTask(null);
                    fetchTasks();
                }}
                editTask={editTask}
            />
        </div>
    );
}
