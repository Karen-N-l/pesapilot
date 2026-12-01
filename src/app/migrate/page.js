"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase";

const STORAGE_KEYS = {
  cycles: "pesapilot-cycles",
  expenses: "pesapilot-expenses",
  income: "pesapilot-income",
  allocations: "pesapilot-allocations",
  goals: "pesapilot-goals",
  goalAllocations: "pesapilot-goal-allocations",
  activeCycleId: "pesapilot-active-cycle-id",
  lastCreatedCycle: "pesapilot-last-created-cycle",
};

function readArray(key) {
  const value = localStorage.getItem(key);
  if (!value) return [];

  const parsed = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error(`The saved data for "${key}" is not a list.`);
  }

  return parsed;
}

function readJson(key, fallback = null) {
  const value = localStorage.getItem(key);
  return value ? JSON.parse(value) : fallback;
}

export default function MigratePage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function migrateData() {
    setBusy(true);
    setMessage("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) {
        throw new Error("You must be signed in to migrate your data.");
      }

      const activeCycleId =
        localStorage.getItem(STORAGE_KEYS.activeCycleId) || null;

      const cycles = readArray(STORAGE_KEYS.cycles).map((cycle) => ({
        id: cycle.id,
        user_id: user.id,
        start_date: cycle.startDate,
        end_date: cycle.endDate,
      }));

      const expenses = readArray(STORAGE_KEYS.expenses).map((expense) => ({
        id: expense.id,
        user_id: user.id,
        cycle_id: expense.cycleId || activeCycleId,
        name: expense.name,
        amount: Number(expense.amount || 0),
        type: expense.type || "recurring",
        category: expense.category || "Other",
        priority: Number(expense.priority ?? 3),
        due_date: expense.dueDate || null,
        paid: Boolean(expense.paid),
      }));

      const income = readArray(STORAGE_KEYS.income).map((entry) => ({
        id: entry.id,
        user_id: user.id,
        source: entry.source,
        amount: Number(entry.amount || 0),
        date: entry.date,
      }));

      const allocations = readArray(STORAGE_KEYS.allocations).map(
        (allocation) => ({
          id: allocation.id,
          user_id: user.id,
          income_id: allocation.incomeId,
          expense_id: allocation.expenseId,
          cycle_id: allocation.cycleId || activeCycleId,
          amount: Number(allocation.amount || 0),
        })
      );

      const goals = readArray(STORAGE_KEYS.goals).map((goal) => ({
        id: goal.id,
        user_id: user.id,
        name: goal.name,
        target: Number(goal.target ?? goal.targetAmount ?? 0),
        saved: Number(goal.saved ?? goal.savedAmount ?? 0),
        date: goal.date || null,
      }));

      const goalAllocations = readArray(
        STORAGE_KEYS.goalAllocations
      ).map((allocation) => ({
        id: allocation.id,
        user_id: user.id,
        income_id: allocation.incomeId,
        goal_id: allocation.goalId,
        amount: Number(allocation.amount || 0),
      }));

      const saveRows = async (table, rows) => {
        if (rows.length === 0) return;

        const { error } = await supabase.from(table).upsert(rows);
        if (error) {
          throw new Error(`Could not save ${table}: ${error.message}`);
        }
      };

      // Save parent records before records that reference them.
      await saveRows("budget_cycles", cycles);
      await saveRows("expenses", expenses);
      await saveRows("income", income);
      await saveRows("goals", goals);
      await saveRows("expense_allocations", allocations);
      await saveRows("goal_allocations", goalAllocations);

      const preferences = {
        user_id: user.id,
        active_cycle_id: activeCycleId,
        last_created_cycle: readJson(
          STORAGE_KEYS.lastCreatedCycle,
          null
        ),
        updated_at: new Date().toISOString(),
      };

      const { error: preferencesError } = await supabase
        .from("user_preferences")
        .upsert(preferences, { onConflict: "user_id" });

      if (preferencesError) {
        throw new Error(
          `Could not save user preferences: ${preferencesError.message}`
        );
      }

      setMessage(
        `Migration completed. Copied ${cycles.length} cycles, ${expenses.length} expenses, ${income.length} income entries, ${allocations.length} expense allocations, ${goals.length} goals, and ${goalAllocations.length} goal allocations. Your local data was not deleted.`
      );
    } catch (error) {
      console.error("Migration error:", error);
      setMessage(error.message || "Migration failed. Check the browser console.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold text-[#4B1028]">
        PesaPilot data migration
      </h1>

      <p className="mt-3 text-sm text-gray-600">
        This copies your saved browser data into Supabase. It does not delete
        or clear your local data.
      </p>

      <button
        type="button"
        onClick={migrateData}
        disabled={busy}
        className="mt-6 rounded-xl bg-[#6F1D3A] px-5 py-3 font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Migrating..." : "Copy my data to Supabase"}
      </button>

      {message && (
        <p className="mt-5 rounded-xl bg-gray-100 p-4 text-sm" role="status">
          {message}
        </p>
      )}
    </main>
  );
}