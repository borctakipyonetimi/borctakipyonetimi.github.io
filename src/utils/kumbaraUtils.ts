import { Expense, ExpenseCategory, KumbaraEntry, KumbaraType } from "../types";
import { normalizeToYMD } from "./dateUtils";

/**
 * Determines whether an expense record represents a Kumbara (piggy bank / savings) transfer.
 */
export function isKumbaraExpense(
  expense: Partial<Expense> | null | undefined,
  expenseCategories?: ExpenseCategory[]
): boolean {
  if (!expense) return false;
  if (expense.isKumbara === true) return true;
  if (expense.kumbaraId !== undefined && expense.kumbaraId !== null) return true;

  if (typeof expense.category === "string" && expense.category.toLocaleLowerCase("tr-TR").includes("kumbara")) {
    return true;
  }
  if (typeof expense.paymentMethod === "string" && expense.paymentMethod.toLocaleLowerCase("tr-TR").includes("kumbara")) {
    return true;
  }
  if (Array.isArray(expenseCategories) && expense.categoryId !== undefined) {
    const cat = expenseCategories.find((c) => c.id === expense.categoryId);
    if (cat && typeof cat.name === "string" && cat.name.toLocaleLowerCase("tr-TR").includes("kumbara")) {
      return true;
    }
  }
  return false;
}

const VALID_KUMBARA_TYPES: KumbaraType[] = ["birikim", "yatirim", "acil_durum", "hedef"];

function normalizeKumbaraType(raw: unknown): KumbaraType {
  if (typeof raw === "string" && (VALID_KUMBARA_TYPES as string[]).includes(raw)) {
    return raw as KumbaraType;
  }
  return "birikim";
}

function normalizeEntryName(raw: string | undefined | null): string {
  return (raw || "Kumbara Birikimi").trim().toLocaleLowerCase("tr-TR");
}

function getEntryDateKey(raw: string | undefined | null): string {
  if (!raw) return "";
  return normalizeToYMD(raw) || String(raw).slice(0, 10);
}

/**
 * Reconciles kumbaraEntries with Kumbara-tagged expenses so that past or orphaned
 * "Kumbara Birikimi" expense records are never lost from total savings or history.
 */
export function reconcileKumbaraEntriesWithExpenses(
  entries: KumbaraEntry[] | null | undefined,
  expenses: Expense[] | null | undefined,
  expenseCategories?: ExpenseCategory[]
): { merged: KumbaraEntry[]; recoveredCount: number } {
  const safeEntries: KumbaraEntry[] = Array.isArray(entries)
    ? entries.filter((k) => k && Number(k.amount) > 0).map((k) => ({ ...k }))
    : [];
  const safeExpenses: Expense[] = Array.isArray(expenses) ? expenses : [];

  const linkedExpenseIds = new Set<number>();
  const usedEntryIds = new Set<number>();
  let maxEntryId = 0;

  for (const entry of safeEntries) {
    const numId = Number(entry.id);
    if (!isNaN(numId) && numId > 0) {
      usedEntryIds.add(numId);
      if (numId > maxEntryId) maxEntryId = numId;
    }
    if (entry.linkedExpenseId !== undefined && entry.linkedExpenseId !== null) {
      linkedExpenseIds.add(Number(entry.linkedExpenseId));
    }
  }

  let recoveredCount = 0;

  for (const exp of safeExpenses) {
    if (!exp || !isKumbaraExpense(exp, expenseCategories)) continue;
    const expAmt = Number(exp.amount) || 0;
    if (expAmt <= 0) continue;

    const expId = Number(exp.id);
    const expKumbaraId = exp.kumbaraId !== undefined && exp.kumbaraId !== null ? Number(exp.kumbaraId) : undefined;

    // 1. Already directly linked by linkedExpenseId or kumbaraId
    if (!isNaN(expId) && linkedExpenseIds.has(expId)) continue;
    if (expKumbaraId !== undefined && usedEntryIds.has(expKumbaraId)) {
      const target = safeEntries.find((k) => Number(k.id) === expKumbaraId);
      if (target && !target.linkedExpenseId && !isNaN(expId)) {
        target.linkedExpenseId = expId;
        linkedExpenseIds.add(expId);
      }
      continue;
    }

    // 2. Soft-match an unlinked entry with same amount, date, and name to avoid duplicates
    const expName = (exp.kumbaraName || exp.description || "Kumbara Birikimi").trim();
    const expNameKey = normalizeEntryName(expName);
    const expDateKey = getEntryDateKey(exp.date);

    const softMatch = safeEntries.find((k) => {
      if (k.linkedExpenseId !== undefined && k.linkedExpenseId !== null) return false;
      const sameAmt = Math.abs((Number(k.amount) || 0) - expAmt) < 0.01;
      const sameDate = getEntryDateKey(k.date) === expDateKey;
      const sameName = normalizeEntryName(k.name) === expNameKey;
      return sameAmt && sameDate && sameName;
    });

    if (softMatch) {
      if (!isNaN(expId)) {
        softMatch.linkedExpenseId = expId;
        linkedExpenseIds.add(expId);
      }
      continue;
    }

    // 3. Reconstruct missing KumbaraEntry from the orphaned Kumbara expense
    let nextId: number;
    if (expKumbaraId !== undefined && expKumbaraId > 0 && !usedEntryIds.has(expKumbaraId)) {
      nextId = expKumbaraId;
    } else if (!isNaN(expId) && expId > 0 && !usedEntryIds.has(900000 + expId)) {
      nextId = 900000 + expId;
    } else {
      nextId = Math.max(maxEntryId, 900000) + 1;
    }
    usedEntryIds.add(nextId);
    if (nextId > maxEntryId) maxEntryId = nextId;
    if (!isNaN(expId)) linkedExpenseIds.add(expId);

    safeEntries.push({
      id: nextId,
      name: expName,
      type: normalizeKumbaraType(exp.kumbaraType),
      amount: expAmt,
      date: exp.date || new Date().toISOString().slice(0, 10),
      linkedExpenseId: !isNaN(expId) ? expId : undefined,
      createdAt: exp.date || new Date().toISOString(),
    });
    recoveredCount++;
  }

  return { merged: safeEntries, recoveredCount };
}
