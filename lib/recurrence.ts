import {
    addDays,
    addWeeks,
    addMonths,
    startOfDay,
    endOfDay,
    isBefore,
    isAfter,
    parseISO,
    format,
    getDay,
    getDate,
    differenceInCalendarDays,
} from "date-fns";
import { RecurrenceRule, RecurrenceFrequency } from "@/lib/types";

/**
 * Normalizes a date to midnight UTC for storage as "date-only" value
 */
export function normalizeDateToMidnight(date: Date): Date {
    return startOfDay(date);
}

/**
 * Generate all occurrence dates for a recurrence rule within a given range.
 */
export function generateOccurrenceDates(
    rule: RecurrenceRule,
    rangeStart: Date,
    rangeEnd: Date
): Date[] {
    const dates: Date[] = [];
    const ruleStartDate = parseISO(rule.startDate);
    const ruleEndDate = rule.endDate ? parseISO(rule.endDate) : null;

    // Effective start: max(rangeStart, ruleStartDate)
    let current = isBefore(ruleStartDate, rangeStart)
        ? startOfDay(rangeStart)
        : startOfDay(ruleStartDate);

    const effectiveEnd = ruleEndDate
        ? isBefore(ruleEndDate, rangeEnd)
            ? startOfDay(ruleEndDate)
            : startOfDay(rangeEnd)
        : startOfDay(rangeEnd);

    let safetyCount = 0;
    const maxIterations = 1000;

    while (!isAfter(current, effectiveEnd) && safetyCount < maxIterations) {
        safetyCount++;

        if (shouldIncludeDate(current, rule)) {
            dates.push(new Date(current));
        }

        // Advance to next candidate
        switch (rule.frequency) {
            case "DAILY":
                current = addDays(current, rule.interval || 1);
                break;
            case "WEEKLY":
                current = addDays(current, 1); // check each day for byWeekdays
                break;
            case "MONTHLY":
                // Jump to next month
                if ((rule.byWeekdays?.length ?? 0) === 0 && !rule.monthDay) {
                    current = addMonths(current, rule.interval || 1);
                } else {
                    current = addDays(current, 1);
                }
                break;
        }
    }

    return dates;
}

function shouldIncludeDate(date: Date, rule: RecurrenceRule): boolean {
    const ruleStartDate = parseISO(rule.startDate);

    // Must be on or after rule start
    if (isBefore(date, startOfDay(ruleStartDate))) return false;

    switch (rule.frequency) {
        case "DAILY": {
            const diff = differenceInCalendarDays(date, startOfDay(ruleStartDate));
            return diff % (rule.interval || 1) === 0;
        }
        case "WEEKLY": {
            const diff = differenceInCalendarDays(date, startOfDay(ruleStartDate));
            const weekDiff = Math.floor(diff / 7);
            if (weekDiff % (rule.interval || 1) !== 0) return false;
            if (rule.byWeekdays && rule.byWeekdays.length > 0) {
                return rule.byWeekdays.includes(getDay(date));
            }
            // Default: same weekday as start date
            return getDay(date) === getDay(ruleStartDate);
        }
        case "MONTHLY": {
            const targetDay = rule.monthDay ?? getDate(ruleStartDate);
            return getDate(date) === targetDay;
        }
        default:
            return false;
    }
}

/**
 * Checks if a date falls within a recurrence rule's schedule
 */
export function isDateInRecurrenceRange(
    date: Date,
    rule: RecurrenceRule
): boolean {
    const ruleStart = parseISO(rule.startDate);
    if (isBefore(date, ruleStart)) return false;
    if (rule.endDate) {
        const ruleEnd = parseISO(rule.endDate);
        if (isAfter(date, ruleEnd)) return false;
    }
    return true;
}

/**
 * Compute the current streak for a recurring task given ordered occurrences
 */
export function computeStreaks(
    occurrences: Array<{ dueDate: Date; status: string }>
): { currentStreak: number; bestStreak: number } {
    if (occurrences.length === 0) return { currentStreak: 0, bestStreak: 0 };

    // Sort by dueDate ascending
    const sorted = [...occurrences].sort(
        (a, b) => a.dueDate.getTime() - b.dueDate.getTime()
    );

    const today = startOfDay(new Date());

    // Filter only past/present occurrences (not future)
    const past = sorted.filter((o) => !isAfter(startOfDay(o.dueDate), today));

    if (past.length === 0) return { currentStreak: 0, bestStreak: 0 };

    let bestStreak = 0;
    let currentRun = 0;

    for (let i = 0; i < past.length; i++) {
        if (past[i].status === "COMPLETED") {
            currentRun++;
            if (currentRun > bestStreak) bestStreak = currentRun;
        } else {
            currentRun = 0;
        }
    }

    // Current streak: count from the end backwards until non-completed
    let currentStreak = 0;
    for (let i = past.length - 1; i >= 0; i--) {
        if (past[i].status === "COMPLETED") {
            currentStreak++;
        } else {
            break;
        }
    }

    return { currentStreak, bestStreak };
}

/**
 * Format a date for display
 */
export function formatDate(date: Date, pattern = "MMM d, yyyy"): string {
    return format(date, pattern);
}

/**
 * Format time (e.g. "2:30 PM")
 */
export function formatTime(date: Date): string {
    return format(date, "h:mm a");
}

/**
 * Get end of day (23:59:59) for a given date
 */
export function getEndOfDay(date: Date): Date {
    return endOfDay(date);
}
