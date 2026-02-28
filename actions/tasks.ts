"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { RecurrenceRule } from "@/lib/types";
import { generateOccurrenceDates, normalizeDateToMidnight } from "@/lib/recurrence";
import { startOfDay, endOfDay, addDays } from "date-fns";

const recurrenceSchema = z.object({
    frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
    interval: z.number().min(1).default(1),
    byWeekdays: z.array(z.number().min(0).max(6)).optional(),
    monthDay: z.number().min(1).max(31).optional(),
    startDate: z.string(),
    endDate: z.string().nullable().optional(),
}).nullable().optional();

const taskSchema = z.object({
    title: z.string().min(1, "Title is required"),
    notes: z.string().optional(),
    priority: z.enum(["low", "med", "high"]).default("med"),
    mode: z.enum(["ANYTIME", "DEADLINE", "SCHEDULED"]),
    deadlineAt: z.string().nullable().optional(),
    startAt: z.string().nullable().optional(),
    endAt: z.string().nullable().optional(),
    recurrenceRule: recurrenceSchema,
});

async function requireAuth() {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) throw new Error("Unauthorized");
    return session.user.id;
}

export async function createTask(formData: z.infer<typeof taskSchema>) {
    const userId = await requireAuth();
    const data = taskSchema.parse(formData);

    const task = await db.task.create({
        data: {
            userId,
            title: data.title,
            notes: data.notes,
            priority: data.priority,
            mode: data.mode,
            deadlineAt: data.deadlineAt ? new Date(data.deadlineAt) : null,
            startAt: data.startAt ? new Date(data.startAt) : null,
            endAt: data.endAt ? new Date(data.endAt) : null,
            recurrenceRule: data.recurrenceRule ?? undefined,
        },
    });

    // Generate occurrences for today + 60 days
    await ensureOccurrencesForRange(
        userId,
        startOfDay(new Date()),
        addDays(new Date(), 60),
        task.id
    );

    revalidatePath("/");
    return { success: true, taskId: task.id };
}

export async function updateTask(
    taskId: string,
    formData: z.infer<typeof taskSchema>
) {
    const userId = await requireAuth();
    const data = taskSchema.parse(formData);

    const task = await db.task.findFirst({
        where: { id: taskId, userId },
    });
    if (!task) throw new Error("Task not found");

    await db.task.update({
        where: { id: taskId },
        data: {
            title: data.title,
            notes: data.notes,
            priority: data.priority,
            mode: data.mode,
            deadlineAt: data.deadlineAt ? new Date(data.deadlineAt) : null,
            startAt: data.startAt ? new Date(data.startAt) : null,
            endAt: data.endAt ? new Date(data.endAt) : null,
            recurrenceRule: data.recurrenceRule ?? undefined,
        },
    });

    // Regenerate future occurrences
    await db.taskOccurrence.deleteMany({
        where: {
            taskId,
            dueDate: { gte: startOfDay(new Date()) },
            status: "PENDING",
        },
    });

    await ensureOccurrencesForRange(
        userId,
        startOfDay(new Date()),
        addDays(new Date(), 60),
        taskId
    );

    revalidatePath("/");
    return { success: true };
}

export async function deleteTask(taskId: string) {
    const userId = await requireAuth();

    await db.task.update({
        where: { id: taskId, userId },
        data: { isDeleted: true },
    });

    revalidatePath("/");
    return { success: true };
}

export async function restoreTask(taskId: string) {
    const userId = await requireAuth();

    await db.task.update({
        where: { id: taskId, userId },
        data: { isDeleted: false },
    });

    revalidatePath("/");
    return { success: true };
}

export async function permanentlyDeleteTask(taskId: string) {
    const userId = await requireAuth();

    await db.task.delete({
        where: { id: taskId, userId },
    });

    revalidatePath("/");
    return { success: true };
}

export async function markOccurrenceComplete(occurrenceId: string) {
    const userId = await requireAuth();

    await db.taskOccurrence.update({
        where: { id: occurrenceId, userId },
        data: {
            status: "COMPLETED",
            completedAt: new Date(),
        },
    });

    revalidatePath("/");
    return { success: true };
}

export async function markOccurrencePending(occurrenceId: string) {
    const userId = await requireAuth();

    await db.taskOccurrence.update({
        where: { id: occurrenceId, userId },
        data: {
            status: "PENDING",
            completedAt: null,
        },
    });

    revalidatePath("/");
    return { success: true };
}

export async function markOccurrenceFailed(occurrenceId: string) {
    const userId = await requireAuth();

    await db.taskOccurrence.update({
        where: { id: occurrenceId, userId },
        data: { status: "FAILED" },
    });

    revalidatePath("/");
    return { success: true };
}

/**
 * Core occurrence generation engine.
 * Generates TaskOccurrence rows for a given task (or all recurring tasks
 * of a user) within the specified date range.
 */
export async function ensureOccurrencesForRange(
    userId: string,
    rangeStart: Date,
    rangeEnd: Date,
    specificTaskId?: string
) {
    const where: Record<string, unknown> = {
        userId,
        isDeleted: false,
    };
    if (specificTaskId) {
        where.id = specificTaskId;
    }

    const tasks = await db.task.findMany({ where: where as any });

    for (const task of tasks) {
        if (task.recurrenceRule) {
            // Recurring task: generate each occurrence in range
            const rule = task.recurrenceRule as unknown as RecurrenceRule;
            const dates = generateOccurrenceDates(rule, rangeStart, rangeEnd);

            for (const date of dates) {
                const dueDate = normalizeDateToMidnight(date);
                try {
                    await db.taskOccurrence.upsert({
                        where: {
                            taskId_dueDate: {
                                taskId: task.id,
                                dueDate,
                            },
                        },
                        update: {}, // don't overwrite status
                        create: {
                            taskId: task.id,
                            userId,
                            dueDate,
                            dueStartAt:
                                task.mode === "SCHEDULED" && task.startAt
                                    ? buildScheduledDateTime(date, task.startAt)
                                    : null,
                            dueEndAt:
                                task.mode === "SCHEDULED" && task.endAt
                                    ? buildScheduledDateTime(date, task.endAt)
                                    : null,
                            status: "PENDING",
                        },
                    });
                } catch {
                    // unique constraint violation — occurrence already exists, skip
                }
            }
        } else {
            // Non-recurring task: ensure exactly one occurrence
            let dueDate: Date;
            if (task.mode === "SCHEDULED" && task.startAt) {
                dueDate = normalizeDateToMidnight(task.startAt);
            } else if (task.mode === "DEADLINE" && task.deadlineAt) {
                dueDate = normalizeDateToMidnight(task.deadlineAt);
            } else {
                // ANYTIME: use task creation date
                dueDate = normalizeDateToMidnight(task.createdAt);
            }

            // Only generate if falls within range
            if (dueDate >= rangeStart && dueDate <= rangeEnd) {
                try {
                    await db.taskOccurrence.upsert({
                        where: {
                            taskId_dueDate: {
                                taskId: task.id,
                                dueDate,
                            },
                        },
                        update: {},
                        create: {
                            taskId: task.id,
                            userId,
                            dueDate,
                            dueStartAt: task.mode === "SCHEDULED" ? task.startAt : null,
                            dueEndAt: task.mode === "SCHEDULED" ? task.endAt : null,
                            status: "PENDING",
                        },
                    });
                } catch {
                    // already exists, skip
                }
            }
        }
    }
}

/**
 * Helper: given an occurrence date and a template time (from the task's startAt/endAt),
 * return a DateTime combining the occurrence date with the template time's time component.
 */
function buildScheduledDateTime(occurrenceDate: Date, templateTime: Date): Date {
    const result = new Date(occurrenceDate);
    result.setHours(
        templateTime.getHours(),
        templateTime.getMinutes(),
        templateTime.getSeconds(),
        0
    );
    return result;
}

/**
 * Auto-fail scheduled occurrences where endAt has passed and still PENDING
 */
export async function autoFailExpiredScheduled(userId: string) {
    const now = new Date();
    await db.taskOccurrence.updateMany({
        where: {
            userId,
            status: "PENDING",
            task: { mode: "SCHEDULED" },
            dueEndAt: { lt: now },
        },
        data: { status: "FAILED" },
    });
}

export async function getInboxTasks(filter: "pending" | "completed" | "failed" | "deleted") {
    const userId = await requireAuth();

    // Ensure occurrences for a wide range
    const now = new Date();
    await ensureOccurrencesForRange(
        userId,
        addDays(now, -30),
        addDays(now, 60)
    );

    if (filter === "deleted") {
        const tasks = await db.task.findMany({
            where: { userId, isDeleted: true },
            include: {
                occurrences: {
                    orderBy: { dueDate: "desc" },
                    take: 1,
                },
            },
            orderBy: { updatedAt: "desc" },
        });
        return tasks;
    }

    const statusMap: Record<string, string> = {
        pending: "PENDING",
        completed: "COMPLETED",
        failed: "FAILED",
    };

    const tasks = await db.task.findMany({
        where: { userId, isDeleted: false },
        include: {
            occurrences: {
                where: { status: statusMap[filter] },
                orderBy: { dueDate: "desc" },
                take: 5,
            },
        },
        orderBy: { createdAt: "desc" },
    });

    return tasks.filter((t: { occurrences: unknown[] }) => t.occurrences.length > 0 || filter === "pending");
}

export async function getTodayData() {
    const userId = await requireAuth();
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);

    // Ensure occurrences for today + 60 days
    await ensureOccurrencesForRange(userId, todayStart, addDays(now, 60));

    // Auto-fail expired scheduled
    await db.taskOccurrence.updateMany({
        where: {
            userId,
            status: "PENDING",
            dueEndAt: { lt: now },
        },
        data: { status: "FAILED" },
    });

    const occurrences = await db.taskOccurrence.findMany({
        where: {
            userId,
            dueDate: { gte: todayStart, lte: todayEnd },
            task: { isDeleted: false },
        },
        include: { task: true },
        orderBy: { dueStartAt: "asc" },
    });

    const scheduledItems = occurrences.filter((o: { task: { mode: string } }) => o.task.mode === "SCHEDULED");
    const freeItems = occurrences.filter((o: { task: { mode: string } }) => o.task.mode !== "SCHEDULED");

    return { scheduledItems, freeItems };
}

export async function getMonthCalendarData(year: number, month: number) {
    const userId = await requireAuth();

    // month is 1-indexed
    const rangeStart = startOfDay(new Date(year, month - 1, 1));
    const rangeEnd = endOfDay(new Date(year, month, 0)); // last day of month

    await ensureOccurrencesForRange(userId, rangeStart, rangeEnd);

    // Auto-fail expired scheduled
    await db.taskOccurrence.updateMany({
        where: {
            userId,
            status: "PENDING",
            dueEndAt: { lt: new Date() },
        },
        data: { status: "FAILED" },
    });

    const occurrences = await db.taskOccurrence.findMany({
        where: {
            userId,
            dueDate: { gte: rangeStart, lte: rangeEnd },
            task: { isDeleted: false },
        },
        include: { task: true },
        orderBy: { dueDate: "asc" },
    });

    return occurrences;
}

export async function getTaskStreaks(taskId: string) {
    const userId = await requireAuth();
    const { computeStreaks } = await import("@/lib/recurrence");

    const occurrences = await db.taskOccurrence.findMany({
        where: { taskId, userId },
        orderBy: { dueDate: "asc" },
    });

    return computeStreaks(occurrences);
}

export async function getAllTasks() {
    const userId = await requireAuth();
    return db.task.findMany({
        where: { userId, isDeleted: false },
        include: {
            occurrences: {
                orderBy: { dueDate: "asc" },
            },
        },
        orderBy: { createdAt: "desc" },
    });
}
