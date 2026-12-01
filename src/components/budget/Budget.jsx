"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import ExpenseForm from "@/components/budget/ExpenseForm";
import { createClient } from "@/lib/supabase";

const STORAGE = {
  expenses: "pesapilot-expenses",
  allocations: "pesapilot-allocations",
  cycles: "pesapilot-cycles",
  activeCycleId: "pesapilot-active-cycle-id",
  lastCreatedCycle: "pesapilot-last-created-cycle",
};

function createId() {
  return crypto.randomUUID();
}

async function getSignedInUser(supabase) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error("You must be signed in to save your budget.");

  return user;
}

function showSaveError(message, error) {
  console.error(message, error);
  window.alert(`${message} ${error?.message || "Please try again."}`);
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function formatDate(dateString) {
  if (!dateString) return "";

  return new Date(`${dateString}T12:00:00`).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function Budget() {
  const [expenses, setExpenses] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [activeCycleId, setActiveCycleId] = useState("");
  const [newStartDate, setNewStartDate] = useState("");
  const [newEndDate, setNewEndDate] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [lastCreatedCycle, setLastCreatedCycle] = useState(null);
  const [notification, setNotification] = useState("");
  const [storageLoaded, setStorageLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadBudgetData() {
      try {
        const supabase = createClient();
        const user = await getSignedInUser(supabase);

        const [
          { data: cycleRows, error: cyclesError },
          { data: expenseRows, error: expensesError },
          { data: allocationRows, error: allocationsError },
          { data: preferences, error: preferencesError },
        ] = await Promise.all([
          supabase.from("budget_cycles").select("*").order("start_date"),
          supabase.from("expenses").select("*"),
          supabase.from("expense_allocations").select("*"),
          supabase
            .from("user_preferences")
            .select("active_cycle_id, last_created_cycle")
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);

        if (cyclesError) throw cyclesError;
        if (expensesError) throw expensesError;
        if (allocationsError) throw allocationsError;
        if (preferencesError) throw preferencesError;

        const loadedCycles = (cycleRows || []).map((cycle) => ({
          id: cycle.id,
          startDate: cycle.start_date,
          endDate: cycle.end_date,
        }));

        const loadedExpenses = (expenseRows || []).map((expense) => ({
          id: expense.id,
          name: expense.name,
          amount: Number(expense.amount || 0),
          type: expense.type,
          category: expense.category,
          priority: expense.priority,
          dueDate: expense.due_date || "",
          cycleId: expense.cycle_id,
          paid: Boolean(expense.paid),
        }));

        const loadedAllocations = (allocationRows || []).map((allocation) => ({
          id: allocation.id,
          incomeId: allocation.income_id,
          expenseId: allocation.expense_id,
          cycleId: allocation.cycle_id,
          amount: Number(allocation.amount || 0),
        }));

        const preferredCycleId = preferences?.active_cycle_id;
        const activeCycle =
          loadedCycles.find((cycle) => cycle.id === preferredCycleId) ||
          loadedCycles[loadedCycles.length - 1];

        if (cancelled) return;

        setCycles(loadedCycles);
        setExpenses(loadedExpenses);
        setAllocations(loadedAllocations);
        setActiveCycleId(activeCycle?.id || "");
        setLastCreatedCycle(preferences?.last_created_cycle || null);
      } catch (error) {
        console.error("Could not load budget data from Supabase:", error);

        try {
          const savedExpenses = JSON.parse(
            localStorage.getItem(STORAGE.expenses) || "[]"
          );
          const savedAllocations = JSON.parse(
            localStorage.getItem(STORAGE.allocations) || "[]"
          );
          const savedCycles = JSON.parse(
            localStorage.getItem(STORAGE.cycles) || "[]"
          );

          if (cancelled) return;

          setExpenses(Array.isArray(savedExpenses) ? savedExpenses : []);
          setAllocations(
            Array.isArray(savedAllocations) ? savedAllocations : []
          );
          setCycles(Array.isArray(savedCycles) ? savedCycles : []);
          setActiveCycleId(
            localStorage.getItem(STORAGE.activeCycleId) || ""
          );
          setLastCreatedCycle(
            JSON.parse(
              localStorage.getItem(STORAGE.lastCreatedCycle) || "null"
            )
          );

          window.alert(
            "Could not load from Supabase. Showing your saved browser data instead."
          );
        } catch (localError) {
          console.error("Could not load local budget backup:", localError);
          window.alert("Could not load your budget data.");
        }
      } finally {
        if (!cancelled) setStorageLoaded(true);
      }
    }

    loadBudgetData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep a local backup. Supabase remains the main shared data store.
  useEffect(() => {
    if (!storageLoaded) return;

    localStorage.setItem(STORAGE.expenses, JSON.stringify(expenses));
    localStorage.setItem(STORAGE.allocations, JSON.stringify(allocations));
    localStorage.setItem(STORAGE.cycles, JSON.stringify(cycles));

    if (activeCycleId) {
      localStorage.setItem(STORAGE.activeCycleId, activeCycleId);
    }

    if (lastCreatedCycle) {
      localStorage.setItem(
        STORAGE.lastCreatedCycle,
        JSON.stringify(lastCreatedCycle)
      );
    } else {
      localStorage.removeItem(STORAGE.lastCreatedCycle);
    }
  }, [
    expenses,
    allocations,
    cycles,
    activeCycleId,
    lastCreatedCycle,
    storageLoaded,
  ]);

  useEffect(() => {
    if (!notification) return;

    const timeoutId = setTimeout(() => setNotification(""), 4000);
    return () => clearTimeout(timeoutId);
  }, [notification]);

  const activeCycle = cycles.find((cycle) => cycle.id === activeCycleId);
  const activeExpenses = expenses.filter(
    (expense) => expense.cycleId === activeCycleId
  );
  const activeAllocations = allocations.filter(
    (allocation) => allocation.cycleId === activeCycleId
  );

  const reservedByExpense = activeAllocations.reduce((totals, allocation) => {
    totals[allocation.expenseId] =
      (totals[allocation.expenseId] || 0) + Number(allocation.amount || 0);
    return totals;
  }, {});

  const sortedExpenses = [...activeExpenses].sort((a, b) => {
    const priorityDifference =
      Number(a.priority ?? 3) - Number(b.priority ?? 3);

    if (priorityDifference) return priorityDifference;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;

    return a.dueDate.localeCompare(b.dueDate);
  });

  const totalExpenses = activeExpenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  );

  function closeExpenseForm() {
    setFormOpen(false);
    setEditingExpense(null);
  }

  async function saveExpense(data) {
    const normalizedName = data.name.trim().toLowerCase();

    const duplicate = activeExpenses.some(
      (expense) =>
        expense.name.trim().toLowerCase() === normalizedName &&
        expense.id !== editingExpense?.id
    );

    if (duplicate) {
      window.alert("An expense with this name already exists in this cycle.");
      return;
    }

    if (!activeCycleId) {
      window.alert("Create a budget cycle before adding an expense.");
      return;
    }

    const supabase = createClient();

    try {
      const user = await getSignedInUser(supabase);

      if (editingExpense) {
        const updatedExpense = {
          ...editingExpense,
          ...data,
          id: editingExpense.id,
          cycleId: editingExpense.cycleId,
          paid: Boolean(editingExpense.paid),
        };

        const { error } = await supabase
          .from("expenses")
          .update({
            name: updatedExpense.name,
            amount: Number(updatedExpense.amount),
            type: updatedExpense.type,
            category: updatedExpense.category,
            priority: Number(updatedExpense.priority),
            due_date: updatedExpense.dueDate || null,
          })
          .eq("id", editingExpense.id)
          .eq("user_id", user.id);

        if (error) throw error;

        setExpenses((current) =>
          current.map((expense) =>
            expense.id === editingExpense.id ? updatedExpense : expense
          )
        );
      } else {
        const newExpense = {
          ...data,
          id: createId(),
          cycleId: activeCycleId,
          paid: false,
        };

        const { error } = await supabase.from("expenses").insert({
          id: newExpense.id,
          user_id: user.id,
          name: newExpense.name,
          amount: Number(newExpense.amount),
          type: newExpense.type,
          category: newExpense.category,
          priority: Number(newExpense.priority),
          due_date: newExpense.dueDate || null,
          cycle_id: newExpense.cycleId,
          paid: false,
        });

        if (error) throw error;

        setExpenses((current) => [...current, newExpense]);
      }

      closeExpenseForm();
    } catch (error) {
      showSaveError("Could not save the expense to Supabase.", error);
    }
  }

  async function deleteExpense(expenseId) {
    const supabase = createClient();

    try {
      const user = await getSignedInUser(supabase);

      const { error: allocationError } = await supabase
        .from("expense_allocations")
        .delete()
        .eq("expense_id", expenseId)
        .eq("cycle_id", activeCycleId)
        .eq("user_id", user.id);

      if (allocationError) throw allocationError;

      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseId)
        .eq("user_id", user.id);

      if (error) throw error;

      setExpenses((current) =>
        current.filter((expense) => expense.id !== expenseId)
      );
      setAllocations((current) =>
        current.filter(
          (allocation) =>
            !(
              allocation.expenseId === expenseId &&
              allocation.cycleId === activeCycleId
            )
        )
      );

      if (editingExpense?.id === expenseId) closeExpenseForm();
    } catch (error) {
      showSaveError("Could not delete the expense from Supabase.", error);
    }
  }

  async function togglePaid(expenseId) {
    const expense = expenses.find((item) => item.id === expenseId);
    if (!expense) return;

    const nextPaid = !expense.paid;
    const supabase = createClient();

    try {
      const user = await getSignedInUser(supabase);

      const { error } = await supabase
        .from("expenses")
        .update({ paid: nextPaid })
        .eq("id", expenseId)
        .eq("user_id", user.id);

      if (error) throw error;

      setExpenses((current) =>
        current.map((item) =>
          item.id === expenseId ? { ...item, paid: nextPaid } : item
        )
      );
    } catch (error) {
      showSaveError("Could not update the paid status.", error);
    }
  }

  async function createCycle() {
    if (!newStartDate || !newEndDate) {
      window.alert("Enter a start date and an end date.");
      return;
    }

    if (newEndDate < newStartDate) {
      window.alert("The end date must be on or after the start date.");
      return;
    }

    const cycleAlreadyExists = cycles.some(
      (cycle) =>
        cycle.startDate === newStartDate && cycle.endDate === newEndDate
    );

    if (cycleAlreadyExists) {
      window.alert("A cycle with these dates already exists.");
      return;
    }

    const newCycle = {
      id: createId(),
      startDate: newStartDate,
      endDate: newEndDate,
    };

    const recurringExpenses = activeExpenses
      .filter((expense) => expense.type !== "one-time")
      .map((expense) => ({
        ...expense,
        id: createId(),
        cycleId: newCycle.id,
        paid: false,
      }));

    const previousCycleId = activeCycleId || null;
    const cycleUndo = { id: newCycle.id, previousCycleId };
    const supabase = createClient();

    try {
      const user = await getSignedInUser(supabase);

      const { error: cycleError } = await supabase
        .from("budget_cycles")
        .insert({
          id: newCycle.id,
          user_id: user.id,
          start_date: newCycle.startDate,
          end_date: newCycle.endDate,
        });

      if (cycleError) throw cycleError;

      if (recurringExpenses.length > 0) {
        const rows = recurringExpenses.map((expense) => ({
          id: expense.id,
          user_id: user.id,
          name: expense.name,
          amount: Number(expense.amount),
          type: expense.type,
          category: expense.category,
          priority: Number(expense.priority),
          due_date: expense.dueDate || null,
          cycle_id: expense.cycleId,
          paid: false,
        }));

        const { error: recurringError } = await supabase
          .from("expenses")
          .insert(rows);

        if (recurringError) {
          await supabase
            .from("budget_cycles")
            .delete()
            .eq("id", newCycle.id)
            .eq("user_id", user.id);

          throw recurringError;
        }
      }

      const { error: preferencesError } = await supabase
        .from("user_preferences")
        .upsert({
          user_id: user.id,
          active_cycle_id: newCycle.id,
          last_created_cycle: cycleUndo,
        });

      if (preferencesError) throw preferencesError;

      setExpenses((current) => [...current, ...recurringExpenses]);
      setCycles((current) => [...current, newCycle]);
      setLastCreatedCycle(cycleUndo);
      setActiveCycleId(newCycle.id);
      setNewStartDate("");
      setNewEndDate("");
      setNotification(
        `Budget cycle created successfully: ${formatDate(
          newCycle.startDate
        )} – ${formatDate(newCycle.endDate)}`
      );

      closeExpenseForm();
    } catch (error) {
      showSaveError("Could not create the budget cycle in Supabase.", error);
    }
  }

  async function undoLastCycle() {
    if (!lastCreatedCycle) return;

    const confirmed = window.confirm(
      "Undo the last cycle? Its expenses and allocations will be removed."
    );

    if (!confirmed) return;

    const cycleId = lastCreatedCycle.id;
    const previousCycleId = lastCreatedCycle.previousCycleId || null;
    const supabase = createClient();

    try {
      const user = await getSignedInUser(supabase);

      const { error: allocationsError } = await supabase
        .from("expense_allocations")
        .delete()
        .eq("cycle_id", cycleId)
        .eq("user_id", user.id);

      if (allocationsError) throw allocationsError;

      const { error: expensesError } = await supabase
        .from("expenses")
        .delete()
        .eq("cycle_id", cycleId)
        .eq("user_id", user.id);

      if (expensesError) throw expensesError;

      const { error: cycleError } = await supabase
        .from("budget_cycles")
        .delete()
        .eq("id", cycleId)
        .eq("user_id", user.id);

      if (cycleError) throw cycleError;

      const { error: preferencesError } = await supabase
        .from("user_preferences")
        .upsert({
          user_id: user.id,
          active_cycle_id: previousCycleId,
          last_created_cycle: null,
        });

      if (preferencesError) throw preferencesError;

      setExpenses((current) =>
        current.filter((expense) => expense.cycleId !== cycleId)
      );
      setAllocations((current) =>
        current.filter((allocation) => allocation.cycleId !== cycleId)
      );
      setCycles((current) =>
        current.filter((cycle) => cycle.id !== cycleId)
      );
      setActiveCycleId(previousCycleId || "");
      setLastCreatedCycle(null);
      setNotification("The last cycle was undone.");

      closeExpenseForm();
    } catch (error) {
      showSaveError("Could not undo the budget cycle.", error);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F5] text-[#282329] md:flex">
      <Sidebar />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="mb-2 text-sm font-medium text-[#756A70]">
                Your money, organized
              </p>
              <h1 className="text-3xl font-bold text-[#4B1028]">Budget</h1>
              <p className="mt-2 text-sm text-[#756A70]">
                Manage expenses and track what you have paid.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setFormOpen(true);
              }}
              className="rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028]"
            >
              + Add expense
            </button>
          </header>

          {notification && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800"
            >
              {notification}
            </div>
          )}

          {activeCycle && (
            <section className="mb-6 rounded-2xl border border-[#E4D5DB] bg-[#F2E6EA] p-5 sm:p-6">
              <p className="text-sm font-semibold uppercase tracking-wide text-[#756A70]">
                Active budget cycle
              </p>
              <p className="mt-2 text-xl font-bold text-[#4B1028] sm:text-2xl">
                {formatDate(activeCycle.startDate)} –{" "}
                {formatDate(activeCycle.endDate)}
              </p>
            </section>
          )}

          <section className="mb-8 rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[#4B1028]">
              Create a new budget cycle
            </h2>
            <p className="mt-1 text-sm text-[#756A70]">
              Enter the dates for the cycle. Recurring expenses will be copied
              when you create it.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[#756A70]">
                  Start date
                </span>
                <input
                  type="date"
                  value={newStartDate}
                  onChange={(event) => setNewStartDate(event.target.value)}
                  className="w-full rounded-xl border border-[#E4D5DB] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6F1D3A]"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[#756A70]">
                  End date
                </span>
                <input
                  type="date"
                  min={newStartDate || undefined}
                  value={newEndDate}
                  onChange={(event) => setNewEndDate(event.target.value)}
                  className="w-full rounded-xl border border-[#E4D5DB] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6F1D3A]"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={createCycle}
                className="rounded-xl border border-[#6F1D3A] px-4 py-2.5 text-sm font-semibold text-[#6F1D3A] transition hover:bg-[#F2E6EA]"
              >
                Create cycle
              </button>

              {lastCreatedCycle && (
                <button
                  type="button"
                  onClick={undoLastCycle}
                  className="rounded-xl border border-[#E4D5DB] px-4 py-2.5 text-sm font-semibold text-[#756A70] transition hover:bg-[#FAF7F5]"
                >
                  Undo last cycle
                </button>
              )}
            </div>
          </section>

          <section className="mb-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#F2E6EA] bg-white p-5">
              <p className="text-sm text-[#756A70]">Total expenses</p>
              <p className="mt-2 text-2xl font-bold text-[#4B1028]">
                {formatAmount(totalExpenses)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#F2E6EA] bg-white p-5">
              <p className="text-sm text-[#756A70]">Expenses in this cycle</p>
              <p className="mt-2 text-2xl font-bold text-[#4B1028]">
                {activeExpenses.length}
              </p>
            </div>
          </section>

          {formOpen && (
            <section className="mb-8 rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:p-6">
              <h2 className="mb-5 text-lg font-semibold text-[#4B1028]">
                {editingExpense
                  ? `Edit ${editingExpense.name}`
                  : "Add an expense"}
              </h2>

              <ExpenseForm
                key={editingExpense?.id || "new-expense"}
                initialExpense={editingExpense}
                onSubmit={saveExpense}
                onCancel={closeExpenseForm}
              />
            </section>
          )}

          <section className="rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-[#4B1028]">
                Your expenses
              </h2>
              <p className="mt-1 text-sm text-[#756A70]">
                Expenses are ordered by priority, then due date. Paid status
                does not change the reserved amount.
              </p>
            </div>

            {activeExpenses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E4D5DB] px-4 py-10 text-center">
                <p className="font-medium text-[#4B1028]">
                  No expenses in this cycle
                </p>
                <p className="mt-2 text-sm text-[#756A70]">
                  Add an expense to start planning this cycle.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedExpenses.map((expense) => {
                  const reserved = reservedByExpense[expense.id] || 0;
                  const remaining = Math.max(
                    Number(expense.amount || 0) - reserved,
                    0
                  );

                  return (
                    <article
                      key={expense.id}
                      className="rounded-xl border border-[#F2E6EA] p-4"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-[#282329]">
                              {expense.name}
                            </h3>
                            <span className="rounded-full bg-[#FAF7F5] px-3 py-1 text-xs font-medium text-[#756A70]">
                              {expense.paid ? "Paid" : "Not paid"}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#756A70]">
                            <span className="rounded-full bg-[#F2E6EA] px-3 py-1 text-xs font-medium text-[#4B1028]">
                              {expense.category || "Other"}
                            </span>
                            <span className="rounded-full bg-[#FAF7F5] px-3 py-1 text-xs font-medium text-[#4B1028]">
                              Priority {expense.priority ?? 3}
                            </span>
                            <span>
                              {expense.type === "one-time"
                                ? "One-time"
                                : "Recurring"}
                            </span>
                            {expense.dueDate && (
                              <span>Due {expense.dueDate}</span>
                            )}
                          </div>

                          <p className="mt-2 font-semibold text-[#4B1028]">
                            Target: {formatAmount(expense.amount)}
                          </p>
                          <div className="mt-2 space-y-1 text-sm text-[#756A70]">
                            <p>Reserved: {formatAmount(reserved)}</p>
                            <p>Remaining target: {formatAmount(remaining)}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => togglePaid(expense.id)}
                            className="rounded-lg border border-[#E4D5DB] px-3 py-2 text-sm font-medium text-[#4B1028] hover:bg-[#FAF7F5]"
                          >
                            Mark {expense.paid ? "not paid" : "paid"}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpense(expense);
                              setFormOpen(true);
                            }}
                            className="rounded-lg border border-[#E4D5DB] px-3 py-2 text-sm font-medium text-[#4B1028] hover:bg-[#FAF7F5]"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteExpense(expense.id)}
                            className="rounded-lg border border-[#E4D5DB] px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}