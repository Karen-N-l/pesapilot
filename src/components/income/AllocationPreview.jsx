
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";

const formatAmount = (amount) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const getErrorMessage = (error) => {
  if (!error) return "An unknown error occurred.";

  if (typeof error === "string") return error;

  const parts = [
    error.message,
    error.details,
    error.hint,
    error.code ? `Code: ${error.code}` : "",
  ].filter(Boolean);

  return parts.length ? parts.join(" — ") : JSON.stringify(error);
};

export default function AllocationPreview({ incomeId, incomeAmount }) {
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState(null);
  const [activeCycleId, setActiveCycleId] = useState(null);

  const [expenses, setExpenses] = useState([]);
  const [goals, setGoals] = useState([]);
  const [expenseAllocations, setExpenseAllocations] = useState([]);
  const [goalAllocations, setGoalAllocations] = useState([]);

  const [expenseAmounts, setExpenseAmounts] = useState({});
  const [selectedGoalId, setSelectedGoalId] = useState("");
  const [goalAmount, setGoalAmount] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingExpenses, setSavingExpenses] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!incomeId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setErrorMessage("");
      setSuccessMessage("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please sign in to view allocations.");

        if (cancelled) return;

        setUserId(user.id);

        const cycleId = localStorage.getItem("pesapilot-active-cycle-id");
        if (cancelled) return;

        setActiveCycleId(cycleId);

        const savedExpenses = localStorage.getItem("pesapilot-expenses");
        const parsedExpenses = savedExpenses ? JSON.parse(savedExpenses) : [];
        const expenseList = Array.isArray(parsedExpenses)
          ? parsedExpenses
          : [];

        const uniqueExpenses = Array.from(
          new Map(
            expenseList
              .filter((expense) => expense?.id)
              .map((expense) => [String(expense.id), expense])
          ).values()
        );

        const activeExpenses = cycleId
          ? uniqueExpenses.filter((expense) => {
              const expenseCycleId = expense.cycle_id ?? expense.cycleId;

              return (
                !expenseCycleId ||
                String(expenseCycleId) === String(cycleId)
              );
            })
          : uniqueExpenses;

        const [
          { data: expenseAllocationData, error: expenseAllocationError },
          { data: goalAllocationData, error: goalAllocationError },
          { data: goalData, error: goalError },
        ] = await Promise.all([
          supabase
            .from("expense_allocations")
            .select("id, income_id, expense_id, cycle_id, amount")
            .eq("user_id", user.id),

          supabase
            .from("goal_allocations")
            .select("id, user_id, income_id, goal_id, amount, created_at")
            .eq("user_id", user.id),

          supabase
            .from("goals")
            .select("id, user_id, name, target, saved")
            .eq("user_id", user.id),
        ]);

        if (expenseAllocationError) throw expenseAllocationError;
        if (goalAllocationError) throw goalAllocationError;
        if (goalError) throw goalError;

        if (cancelled) return;

        setExpenses(activeExpenses);

        const loadedExpenseAllocations = (expenseAllocationData || []).map(
          (allocation) => ({
            id: allocation.id,
            incomeId: allocation.income_id,
            expenseId: allocation.expense_id,
            cycleId: allocation.cycle_id,
            amount: Number(allocation.amount || 0),
          })
        );

        const currentCycleExpenseAllocations = cycleId
          ? loadedExpenseAllocations.filter(
              (allocation) => String(allocation.cycleId) === String(cycleId)
            )
          : loadedExpenseAllocations;

        setExpenseAllocations(currentCycleExpenseAllocations);

        setGoalAllocations(
          (goalAllocationData || []).map((allocation) => ({
            id: allocation.id,
            incomeId: allocation.income_id,
            goalId: allocation.goal_id,
            amount: Number(allocation.amount || 0),
          }))
        );

        const loadedGoals = (goalData || []).map((goal) => ({
          id: goal.id,
          name: goal.name,
          target: Number(goal.target || 0),
          saved: Number(goal.saved || 0),
        }));

        setGoals(loadedGoals);

        if (loadedGoals.length > 0) {
          setSelectedGoalId(String(loadedGoals[0].id));
        } else {
          setSelectedGoalId("");
        }
      } catch (error) {
        console.error("Could not load allocation data:", error);

        if (!cancelled) {
          setErrorMessage(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [incomeId, supabase]);

  const expenseAllocationsForIncome = expenseAllocations.filter(
    (allocation) => String(allocation.incomeId) === String(incomeId)
  );

  const goalAllocationsForIncome = goalAllocations.filter(
    (allocation) => String(allocation.incomeId) === String(incomeId)
  );

  const reservedFromThisIncome =
    expenseAllocationsForIncome.reduce(
      (total, allocation) => total + allocation.amount,
      0
    ) +
    goalAllocationsForIncome.reduce(
      (total, allocation) => total + allocation.amount,
      0
    );

  const availableIncome = Math.max(
    Number(incomeAmount || 0) - reservedFromThisIncome,
    0
  );

  const reservedByExpense = useMemo(() => {
    return expenseAllocations.reduce((totals, allocation) => {
      const key = String(allocation.expenseId);
      totals[key] = (totals[key] || 0) + allocation.amount;
      return totals;
    }, {});
  }, [expenseAllocations]);

  const reservedByGoal = useMemo(() => {
    return goalAllocations.reduce((totals, allocation) => {
      const key = String(allocation.goalId);
      totals[key] = (totals[key] || 0) + allocation.amount;
      return totals;
    }, {});
  }, [goalAllocations]);

  const suggestions = useMemo(() => {
    const sortedExpenses = [...expenses].sort((a, b) => {
      const priorityDifference =
        Number(a.priority ?? 3) - Number(b.priority ?? 3);

      if (priorityDifference !== 0) return priorityDifference;

      const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;

      return dateA - dateB;
    });

    let incomeLeft = availableIncome;

    return sortedExpenses
      .map((expense) => {
        const alreadyReserved = reservedByExpense[String(expense.id)] || 0;
        const remainingTarget = Math.max(
          Number(expense.amount || 0) - alreadyReserved,
          0
        );

        const suggestedAmount = Math.min(incomeLeft, remainingTarget);
        incomeLeft -= suggestedAmount;

        return {
          ...expense,
          remainingTarget,
          suggestedAmount,
        };
      })
      .filter((expense) => expense.remainingTarget > 0);
  }, [expenses, availableIncome, reservedByExpense]);

  const displayedRows = suggestions.map((expense) => ({
    expenseId: expense.id,
    name: expense.name || "Expense",
    remainingTarget: expense.remainingTarget,
    amount:
      expenseAmounts[expense.id] === undefined
        ? expense.suggestedAmount
        : Number(expenseAmounts[expense.id] || 0),
  }));

  const totalSuggested = displayedRows.reduce(
    (total, row) => total + Math.max(Number(row.amount || 0), 0),
    0
  );

  const incomeLeftAfterSuggestions = Math.max(
    availableIncome - totalSuggested,
    0
  );

  const existingExpenseReservations = useMemo(() => {
    const grouped = new Map();

    expenseAllocationsForIncome.forEach((allocation) => {
      const expense = expenses.find(
        (item) => String(item.id) === String(allocation.expenseId)
      );

      const name = expense?.name?.trim() || "Expense";
      const key = name.toLowerCase();

      if (!grouped.has(key)) {
        grouped.set(key, { name, amount: 0 });
      }

      grouped.get(key).amount += allocation.amount;
    });

    return Array.from(grouped.values());
  }, [expenseAllocationsForIncome, expenses]);

  const existingGoalReservations = useMemo(() => {
    const grouped = new Map();

    goalAllocationsForIncome.forEach((allocation) => {
      const goal = goals.find(
        (item) => String(item.id) === String(allocation.goalId)
      );

      const name = goal?.name?.trim() || "Goal";
      const key = name.toLowerCase();

      if (!grouped.has(key)) {
        grouped.set(key, { name, amount: 0 });
      }

      grouped.get(key).amount += allocation.amount;
    });

    return Array.from(grouped.values());
  }, [goalAllocationsForIncome, goals]);

  const selectedGoal = goals.find(
    (goal) => String(goal.id) === String(selectedGoalId)
  );

  const selectedGoalReserved = selectedGoal
    ? reservedByGoal[String(selectedGoal.id)] || 0
    : 0;

  const selectedGoalRemaining = selectedGoal
    ? Math.max(
        selectedGoal.target - selectedGoal.saved - selectedGoalReserved,
        0
      )
    : 0;

  const safeGoalAmount = Math.min(
    Math.max(Number(goalAmount || 0), 0),
    availableIncome,
    selectedGoalRemaining
  );

  function handleExpenseAmountChange(expenseId, value) {
    const row = displayedRows.find(
      (item) => String(item.expenseId) === String(expenseId)
    );

    if (!row) return;

    const otherRowsTotal = displayedRows.reduce((total, item) => {
      if (String(item.expenseId) === String(expenseId)) return total;
      return total + Math.max(Number(item.amount || 0), 0);
    }, 0);

    const availableForThisRow = Math.max(
      availableIncome - otherRowsTotal,
      0
    );

    const maximumAllowed = Math.min(
      Number(row.remainingTarget || 0),
      availableForThisRow
    );

    const nextValue = value === "" ? "" : Number(value);
    const safeValue =
      nextValue === ""
        ? ""
        : Math.min(Math.max(nextValue, 0), maximumAllowed);

    setExpenseAmounts((current) => ({
      ...current,
      [expenseId]: safeValue,
    }));

    setSuccessMessage("");
    setErrorMessage("");
  }

  async function handleApproveExpenses() {
    if (savingExpenses || totalSuggested <= 0) return;

    if (!userId) {
      setErrorMessage("Please sign in before approving allocations.");
      return;
    }

    if (!activeCycleId) {
      setErrorMessage(
        "The active budget cycle ID is missing. Select your active budget cycle and try again."
      );
      return;
    }

    if (totalSuggested > availableIncome) {
      setErrorMessage("The expense allocation exceeds the available income.");
      return;
    }

    const newAllocations = displayedRows
      .filter((row) => Number(row.amount) > 0)
      .map((row) => ({
        user_id: userId,
        income_id: incomeId,
        expense_id: row.expenseId,
        cycle_id: activeCycleId,
        amount: Number(row.amount),
      }));

    setSavingExpenses(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { data, error } = await supabase
        .from("expense_allocations")
        .insert(newAllocations)
        .select("id, income_id, expense_id, cycle_id, amount");

      if (error) throw error;

      const savedAllocations = (data || []).map((allocation) => ({
        id: allocation.id,
        incomeId: allocation.income_id,
        expenseId: allocation.expense_id,
        cycleId: allocation.cycle_id,
        amount: Number(allocation.amount || 0),
      }));

      setExpenseAllocations((current) => [...current, ...savedAllocations]);
      setExpenseAmounts({});
      setSuccessMessage("Expense allocation approved and saved.");
    } catch (error) {
      console.error("Could not save expense allocations:", error);
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSavingExpenses(false);
    }
  }

  async function handleApproveGoal() {
    if (savingGoal || safeGoalAmount <= 0) return;

    if (!userId) {
      setErrorMessage("Please sign in before approving goal allocations.");
      return;
    }

    if (!incomeId) {
      setErrorMessage("No income entry is selected.");
      return;
    }

    if (!selectedGoal) {
      setErrorMessage("Please select a goal.");
      return;
    }

    if (safeGoalAmount > availableIncome) {
      setErrorMessage("The goal allocation exceeds the available income.");
      return;
    }

    if (safeGoalAmount > selectedGoalRemaining) {
      setErrorMessage(
        "The goal allocation exceeds the remaining goal target."
      );
      return;
    }

    const amountToSave = Number(safeGoalAmount);

    setSavingGoal(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const allocationToSave = {
        user_id: userId,
        income_id: incomeId,
        goal_id: selectedGoal.id,
        amount: amountToSave,
      };

      console.log("GOAL ALLOCATION INSERT DATA:", allocationToSave);

      const { error } = await supabase
        .from("goal_allocations")
        .insert(allocationToSave);

      if (error) {
        throw error;
      }

      setGoalAllocations((current) => [
        ...current,
        {
          id: `local-${Date.now()}`,
          incomeId,
          goalId: selectedGoal.id,
          amount: amountToSave,
        },
      ]);

      setGoalAmount("");
      setSuccessMessage("Goal allocation saved successfully.");
    } catch (error) {
      const errorDetails = {
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
        code: error?.code,
        errorString: String(error),
        errorProperties: Object.getOwnPropertyNames(error || {}),
      };

      console.error("GOAL ALLOCATION ERROR:", errorDetails, error);

      const readableError =
        error?.message ||
        error?.details ||
        error?.hint ||
        String(error) ||
        "Unknown error";

      setErrorMessage(
        `Goal allocation save failed: ${readableError}${
          error?.code ? ` (Code: ${error.code})` : ""
        }`
      );
    } finally {
      setSavingGoal(false);
    }
  }

  if (loading) {
    return (
      <section className="mt-4 rounded-2xl border border-[#F2E6EA] bg-white p-5">
        <p className="text-sm text-[#756A70]">
          Loading allocation preview...
        </p>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-[#4B1028]">
          Allocation preview
        </h2>
        <p className="mt-1 text-sm text-[#756A70]">
          Review existing reservations and allocate unreserved income to
          expenses or goals. Reserved money is not marked as paid.
        </p>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {errorMessage}
        </p>
      )}

      {successMessage && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {successMessage}
        </p>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[#FAF7F5] p-4">
          <p className="text-sm text-[#756A70]">Income to allocate</p>
          <p className="mt-1 text-xl font-semibold text-[#4B1028]">
            {formatAmount(incomeAmount)}
          </p>
        </div>

        <div className="rounded-xl bg-[#FAF7F5] p-4">
          <p className="text-sm text-[#756A70]">Already reserved</p>
          <p className="mt-1 text-xl font-semibold text-[#4B1028]">
            {formatAmount(reservedFromThisIncome)}
          </p>
        </div>
      </div>

      {(existingExpenseReservations.length > 0 ||
        existingGoalReservations.length > 0) && (
        <div className="mb-5">
          <h3 className="mb-3 font-semibold text-[#4B1028]">
            Existing reservations
          </h3>

          <div className="space-y-3">
            {existingExpenseReservations.map((reservation) => (
              <div
                key={`expense-${reservation.name.toLowerCase()}`}
                className="flex flex-col gap-2 rounded-xl border border-[#F2E6EA] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="font-semibold text-[#282329]">
                  {reservation.name}
                </p>
                <p className="font-semibold text-[#4B1028]">
                  Reserved {formatAmount(reservation.amount)}
                </p>
              </div>
            ))}

            {existingGoalReservations.map((reservation) => (
              <div
                key={`goal-${reservation.name.toLowerCase()}`}
                className="flex flex-col gap-2 rounded-xl border border-[#F2E6EA] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="font-semibold text-[#282329]">
                  Goal: {reservation.name}
                </p>
                <p className="font-semibold text-[#4B1028]">
                  Reserved {formatAmount(reservation.amount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[#FAF7F5] p-4">
          <p className="text-sm text-[#756A70]">Available to allocate</p>
          <p className="mt-1 text-xl font-semibold text-[#4B1028]">
            {formatAmount(availableIncome)}
          </p>
        </div>

        <div className="rounded-xl bg-[#FAF7F5] p-4">
          <p className="text-sm text-[#756A70]">
            Additional amount to reserve
          </p>
          <p className="mt-1 text-xl font-semibold text-[#4B1028]">
            {formatAmount(totalSuggested)}
          </p>
        </div>
      </div>

      {expenses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#E4D5DB] px-4 py-8 text-center text-sm text-[#756A70]">
          Add expenses on the Budget page to see allocation suggestions.
        </p>
      ) : suggestions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#E4D5DB] px-4 py-8 text-center text-sm text-[#756A70]">
          All expense targets are already reserved, or there is no unallocated
          income left.
        </p>
      ) : (
        <div className="space-y-3">
          {displayedRows.map((row) => (
            <div
              key={row.expenseId}
              className="flex flex-col gap-3 rounded-xl border border-[#F2E6EA] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-[#282329]">{row.name}</p>
                <p className="mt-1 text-sm text-[#756A70]">
                  Remaining target: {formatAmount(row.remainingTarget)}
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm text-[#756A70]">
                KSh
                <input
                  type="number"
                  min="0"
                  max={row.remainingTarget}
                  step="1"
                  value={row.amount}
                  onChange={(event) =>
                    handleExpenseAmountChange(
                      row.expenseId,
                      event.target.value
                    )
                  }
                  className="w-28 rounded-lg border border-[#E4D5DB] bg-white px-3 py-2 text-sm text-[#4B1028] outline-none focus:border-[#6F1D3A]"
                />
              </label>
            </div>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <>
          <p className="mt-4 rounded-xl bg-[#F2E6EA] p-4 text-sm text-[#4B1028]">
            {formatAmount(incomeLeftAfterSuggestions)} of the available income
            will remain unallocated after these expense suggestions.
          </p>

          <button
            type="button"
            onClick={handleApproveExpenses}
            disabled={savingExpenses || totalSuggested <= 0}
            className="mt-4 rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingExpenses
              ? "Saving expense allocation..."
              : "Approve expense allocation"}
          </button>
        </>
      )}

      <div className="mt-8 border-t border-[#F2E6EA] pt-6">
        <h3 className="text-lg font-semibold text-[#4B1028]">
          Goal allocation
        </h3>
        <p className="mt-1 text-sm text-[#756A70]">
          Reserve some of this income for one of your savings goals.
        </p>

        {goals.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#E4D5DB] px-4 py-6 text-center text-sm text-[#756A70]">
            Add a goal on the Goals page to allocate money toward it.
          </p>
        ) : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="goal-select"
                  className="mb-2 block text-sm font-medium text-[#756A70]"
                >
                  Select a goal
                </label>

                <select
                  id="goal-select"
                  value={selectedGoalId}
                  onChange={(event) => {
                    setSelectedGoalId(event.target.value);
                    setGoalAmount("");
                    setSuccessMessage("");
                    setErrorMessage("");
                  }}
                  className="w-full rounded-lg border border-[#E4D5DB] bg-white px-3 py-3 text-sm text-[#4B1028] outline-none focus:border-[#6F1D3A]"
                >
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl bg-[#FAF7F5] p-4">
                <p className="text-sm text-[#756A70]">
                  Remaining goal target
                </p>
                <p className="mt-1 text-xl font-semibold text-[#4B1028]">
                  {formatAmount(selectedGoalRemaining)}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <label
                htmlFor="goal-amount"
                className="mb-2 block text-sm font-medium text-[#756A70]"
              >
                Amount to reserve
              </label>

              <div className="flex items-center gap-2">
                <span className="text-sm text-[#756A70]">KSh</span>
                <input
                  id="goal-amount"
                  type="number"
                  min="0"
                  max={Math.min(availableIncome, selectedGoalRemaining)}
                  step="1"
                  value={goalAmount}
                  onChange={(event) => {
                    setGoalAmount(event.target.value);
                    setSuccessMessage("");
                    setErrorMessage("");
                  }}
                  placeholder="Enter amount"
                  className="w-full max-w-xs rounded-lg border border-[#E4D5DB] bg-white px-3 py-3 text-sm text-[#4B1028] outline-none focus:border-[#6F1D3A]"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FAF7F5] p-4">
                <p className="text-sm text-[#756A70]">Available income</p>
                <p className="mt-1 text-xl font-semibold text-[#4B1028]">
                  {formatAmount(availableIncome)}
                </p>
              </div>

              <div className="rounded-xl bg-[#FAF7F5] p-4">
                <p className="text-sm text-[#756A70]">
                  Goal amount to reserve
                </p>
                <p className="mt-1 text-xl font-semibold text-[#4B1028]">
                  {formatAmount(safeGoalAmount)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApproveGoal}
              disabled={savingGoal || safeGoalAmount <= 0}
              className="mt-4 rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingGoal
                ? "Saving goal allocation..."
                : "Approve goal allocation"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
