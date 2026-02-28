// Core TypeScript types for Momentum

export type TaskMode = "ANYTIME" | "DEADLINE" | "SCHEDULED";
export type TaskPriority = "low" | "med" | "high";
export type OccurrenceStatus = "PENDING" | "COMPLETED" | "FAILED";
export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

export interface RecurrenceRule {
    frequency: RecurrenceFrequency;
    interval: number; // default 1
    byWeekdays?: number[]; // 0=Sun, 1=Mon... 6=Sat (for WEEKLY)
    monthDay?: number; // 1-31 (for MONTHLY)
    startDate: string; // ISO date string
    endDate?: string | null; // ISO date string or null
}

export interface Task {
    id: string;
    userId: string;
    title: string;
    notes?: string | null;
    priority: TaskPriority;
    isDeleted: boolean;
    mode: TaskMode;
    deadlineAt?: Date | null;
    startAt?: Date | null;
    endAt?: Date | null;
    recurrenceRule?: RecurrenceRule | null;
    createdAt: Date;
    updatedAt: Date;
    occurrences?: TaskOccurrence[];
}

export interface TaskOccurrence {
    id: string;
    taskId: string;
    userId: string;
    dueDate: Date;
    dueStartAt?: Date | null;
    dueEndAt?: Date | null;
    status: OccurrenceStatus;
    completedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
    task?: Task;
}

export interface TaskWithOccurrence extends Task {
    nextOccurrence?: TaskOccurrence | null;
    todayOccurrence?: TaskOccurrence | null;
    currentStreak?: number;
    bestStreak?: number;
}

export interface TodayData {
    scheduledItems: Array<TaskOccurrence & { task: Task }>;
    freeItems: Array<TaskOccurrence & { task: Task }>;
}

export interface CalendarDay {
    date: Date;
    occurrences: Array<TaskOccurrence & { task: Task }>;
}
