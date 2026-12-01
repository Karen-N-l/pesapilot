
"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { createClient } from "@/lib/supabase";

export default function Goals() {
  const supabase = useMemo(() => createClient(), []);

  const [goals, setGoals] = useState([]);
  const [goalAllocations, setGoalAllocations] = useState([]);

  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [date, setDate] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    async function loadGoals() {
      setLoading(true);
      setErrorMessage("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please sign in to view your goals.");

        setUserId(user.id);

        const [
          { data: goalData, error: goalError },
          { data: allocationData, error: allocationError },
        ] = await Promise.all([
          supabase
            .from("goals")
            .select("id, user_id, name, target, saved")
            .eq("user_id", user.id),

          supabase
            .from("goal_allocations")
            .select("id, user_id, goal_id, amount")
            .eq("user_id", user.id),
        ]);

        if (goalError) throw goalError;
        if (allocationError) throw allocationError;

        setGoals(
          (goalData || []).map((goal) => ({
            ...goal,
            target: Number(goal.target || 0),
            saved: Number(goal.saved || 0),
          }))
        );

        setGoalAllocations(
          (allocationData || []).map((allocation) => ({
            ...allocation,
            amount: Number(allocation.amount || 0),
          }))
        );
      } catch (error) {
        console.error("Could not load goals:", error);
        setErrorMessage(error.message || "Could not load your goals.");
      } finally {
        setLoading(false);
      }
    }

    loadGoals();
  }, [supabase]);

  const format = (amount) =>
    new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 0,
    }).format(Number(amount || 0));

  function getAllocatedAmount(goalId) {
    return goalAllocations
      .filter(
        (allocation) => String(allocation.goal_id) === String(goalId)
      )
      .reduce(
        (total, allocation) => total + Number(allocation.amount || 0),
        0
      );
  }

  function getTotalSaved(goal) {
    return Number(goal.saved || 0) + getAllocatedAmount(goal.id);
  }

  function resetForm() {
    setName("");
    setTarget("");
    setSaved("");
    setDate("");
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    const goalName = name.trim();
    const targetAmount = Number(target);
    const savedAmount = Number(saved || 0);

    if (!goalName || targetAmount <= 0 || savedAmount < 0) {
      setErrorMessage("Enter a valid goal name and target amount.");
      return;
    }

    if (!userId) {
      setErrorMessage("Please sign in before saving a goal.");
      return;
    }

    if (savedAmount > targetAmount) {
      setErrorMessage("The saved amount cannot exceed the target.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const goalData = {
        user_id: userId,
        name: goalName,
        target: targetAmount,
        saved: savedAmount,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from("goals")
          .update(goalData)
          .eq("id", editingId)
          .eq("user_id", userId)
          .select("id, user_id, name, target, saved")
          .single();

        if (error) throw error;

        setGoals((current) =>
          current.map((goal) =>
            String(goal.id) === String(editingId)
              ? {
                  ...data,
                  target: Number(data.target || 0),
                  saved: Number(data.saved || 0),
                }
              : goal
          )
        );

        setSuccessMessage("Goal updated successfully.");
      } else {
        const { data, error } = await supabase
          .from("goals")
          .insert(goalData)
          .select("id, user_id, name, target, saved")
          .single();

        if (error) throw error;

        setGoals((current) => [
          ...current,
          {
            ...data,
            target: Number(data.target || 0),
            saved: Number(data.saved || 0),
          },
        ]);

        setSuccessMessage("Goal added successfully.");
      }

      resetForm();
    } catch (error) {
      console.error("Could not save goal:", error);
      setErrorMessage(error.message || "Could not save the goal.");
    } finally {
      setSaving(false);
    }
  }

  function editGoal(goal) {
    setName(goal.name);
    setTarget(String(goal.target));
    setSaved(String(goal.saved));
    setDate("");
    setEditingId(goal.id);
    setErrorMessage("");
    setSuccessMessage("");
  }

  async function deleteGoal(goalId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this goal?"
    );

    if (!confirmed || saving) return;

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase
        .from("goals")
        .delete()
        .eq("id", goalId)
        .eq("user_id", userId);

      if (error) throw error;

      setGoals((current) =>
        current.filter((goal) => String(goal.id) !== String(goalId))
      );

      setGoalAllocations((current) =>
        current.filter(
          (allocation) => String(allocation.goal_id) !== String(goalId)
        )
      );

      if (String(editingId) === String(goalId)) {
        resetForm();
      }

      setSuccessMessage("Goal deleted successfully.");
    } catch (error) {
      console.error("Could not delete goal:", error);
      setErrorMessage(error.message || "Could not delete the goal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F5] text-[#282329] md:flex">
      <Sidebar />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold text-[#4B1028]">
            Goals
          </h1>

          <p className="mt-2 text-sm text-[#756A70]">
            Track the things you are saving for.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700"
            >
              {successMessage}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="my-6 grid gap-3 rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:grid-cols-2"
          >
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Goal name"
              required
              className="rounded-xl border border-[#E4D5DB] px-4 py-3"
            />

            <input
              type="number"
              min="1"
              step="1"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              placeholder="Target amount (KSh)"
              required
              className="rounded-xl border border-[#E4D5DB] px-4 py-3"
            />

            <input
              type="number"
              min="0"
              step="1"
              value={saved}
              onChange={(event) => setSaved(event.target.value)}
              placeholder="Amount saved (KSh)"
              className="rounded-xl border border-[#E4D5DB] px-4 py-3"
            />

            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="rounded-xl border border-[#E4D5DB] px-4 py-3"
            />

            <div className="flex gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4B1028] disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add goal"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-[#E4D5DB] px-5 py-3 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="space-y-3">
            {loading ? (
              <p className="rounded-xl bg-white p-8 text-center text-[#756A70]">
                Loading your goals...
              </p>
            ) : goals.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E4D5DB] p-8 text-center text-[#756A70]">
                No goals yet. Add your first savings goal above.
              </p>
            ) : (
              goals.map((goal) => {
                const totalSaved = getTotalSaved(goal);

                const progress =
                  goal.target > 0
                    ? Math.min((totalSaved / goal.target) * 100, 100)
                    : 0;

                return (
                  <article
                    key={goal.id}
                    className="rounded-xl border border-[#F2E6EA] bg-white p-4"
                  >
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <h2 className="font-semibold">{goal.name}</h2>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editGoal(goal)}
                          className="rounded-lg border px-3 py-1 text-sm"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteGoal(goal.id)}
                          disabled={saving}
                          className="rounded-lg border px-3 py-1 text-sm text-red-700 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    <p className="mt-4 text-sm text-[#756A70]">
                      {format(totalSaved)} saved of {format(goal.target)}
                    </p>

                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F2E6EA]">
                      <div
                        className="h-full bg-[#6F1D3A] transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <p className="mt-2 text-sm text-[#756A70]">
                      {progress.toFixed(1)}% complete
                    </p>

                    {getAllocatedAmount(goal.id) > 0 && (
                      <p className="mt-1 text-xs text-[#756A70]">
                        Includes {format(getAllocatedAmount(goal.id))} allocated
                        from income.
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
