
"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import IncomeForm from "@/components/income/IncomeForm";
import AllocationPreview from "@/components/income/AllocationPreview";
import { createClient } from "@/lib/supabase";

const supabase = createClient();

function getErrorMessage(error) {
  if (typeof error === "string") return error;

  return (
    error?.message ||
    error?.details ||
    error?.hint ||
    error?.code ||
    "An unexpected error occurred."
  );
}

export default function Income() {
  const [incomeEntries, setIncomeEntries] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const [selectedIncomeId, setSelectedIncomeId] = useState(null);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadIncome() {
      setLoading(true);
      setErrorMessage("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please sign in to view your income.");

        setUserId(user.id);

        const { data, error } = await supabase
          .from("income")
          .select("id, source, amount, date")
          .eq("user_id", user.id)
          .order("date", { ascending: false });

        if (error) throw error;

        const entries = (data || []).map((entry) => ({
          ...entry,
          amount: Number(entry.amount || 0),
        }));

        setIncomeEntries(entries);
        localStorage.setItem("pesapilot-income", JSON.stringify(entries));
      } catch (error) {
        console.error("Income load error:", error);
        setErrorMessage(`Could not load income: ${getErrorMessage(error)}`);
      } finally {
        setLoading(false);
      }
    }

    loadIncome();
  }, []);

  useEffect(() => {
    if (loading) return;

    try {
      localStorage.setItem("pesapilot-income", JSON.stringify(incomeEntries));
    } catch (error) {
      console.error("Could not save local income backup:", error);
    }
  }, [incomeEntries, loading]);

  const totalIncome = incomeEntries.reduce(
    (total, entry) => total + Number(entry.amount || 0),
    0
  );

  const sortedIncome = [...incomeEntries].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  const formatAmount = (amount) =>
    new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 0,
    }).format(Number(amount || 0));

  const handleAddIncome = () => {
    setErrorMessage("");
    setEditingIncome(null);
    setFormOpen(true);
  };

  const handleEditIncome = (entry) => {
    setErrorMessage("");
    setEditingIncome(entry);
    setFormOpen(true);
  };

  const handlePreviewAllocation = (incomeId) => {
    setSelectedIncomeId((currentId) =>
      currentId === incomeId ? null : incomeId
    );
    setPreviewVersion((version) => version + 1);
  };

  const handleSaveIncome = async (incomeData) => {
    if (!userId) {
      setErrorMessage("Please sign in before saving income.");
      return;
    }

    const source = incomeData.source.trim();
    const normalizedSource = source.toLowerCase();

    const duplicateSource = incomeEntries.some(
      (entry) =>
        entry.source.trim().toLowerCase() === normalizedSource &&
        entry.id !== editingIncome?.id
    );

    if (duplicateSource) {
      window.alert("An income entry with this source already exists.");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const entryData = {
        source,
        amount: Number(incomeData.amount),
        date: incomeData.date,
        user_id: userId,
      };

      if (editingIncome) {
        const { data, error } = await supabase
          .from("income")
          .update(entryData)
          .eq("id", editingIncome.id)
          .eq("user_id", userId)
          .select("id, source, amount, date")
          .single();

        if (error) throw error;

        setIncomeEntries((entries) =>
          entries.map((entry) =>
            entry.id === editingIncome.id
              ? { ...data, amount: Number(data.amount || 0) }
              : entry
          )
        );
      } else {
        const { data, error } = await supabase
          .from("income")
          .insert({
            id: crypto.randomUUID(),
            ...entryData,
          })
          .select("id, source, amount, date")
          .single();

        if (error) throw error;

        setIncomeEntries((entries) => [
          ...entries,
          { ...data, amount: Number(data.amount || 0) },
        ]);
      }

      setFormOpen(false);
      setEditingIncome(null);
    } catch (error) {
      console.error("Income save error:", error);
      setErrorMessage(`Could not save income: ${getErrorMessage(error)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncome = async (incomeId) => {
    const confirmed = window.confirm(
      "Delete this income entry and its saved allocations?"
    );

    if (!confirmed) return;

    setErrorMessage("");

    try {
      if (!userId) throw new Error("Please sign in before deleting income.");

      const { error } = await supabase
        .from("income")
        .delete()
        .eq("id", incomeId)
        .eq("user_id", userId);

      if (error) throw error;

      setIncomeEntries((entries) =>
        entries.filter((entry) => entry.id !== incomeId)
      );

      if (selectedIncomeId === incomeId) {
        setSelectedIncomeId(null);
      }

      const savedAllocations = localStorage.getItem("pesapilot-allocations");
      const allocations = savedAllocations
        ? JSON.parse(savedAllocations)
        : [];

      const remainingAllocations = Array.isArray(allocations)
        ? allocations.filter((allocation) => allocation.incomeId !== incomeId)
        : [];

      localStorage.setItem(
        "pesapilot-allocations",
        JSON.stringify(remainingAllocations)
      );
    } catch (error) {
      console.error("Income delete error:", error);
      setErrorMessage(`Could not delete income: ${getErrorMessage(error)}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] text-[#282329] md:flex">
      <Sidebar />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="mb-2 text-sm font-medium text-[#756A70]">
                Track money coming in
              </p>

              <h1 className="text-3xl font-bold text-[#4B1028]">
                Income
              </h1>

              <p className="mt-2 text-sm text-[#756A70]">
                Record the income you receive and keep track of your total.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddIncome}
              disabled={loading || saving}
              className="rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028] disabled:opacity-50"
            >
              + Add income
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <section className="mb-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#F2E6EA] bg-white p-5">
              <p className="text-sm text-[#756A70]">
                Total income recorded
              </p>

              <p className="mt-2 text-2xl font-bold text-[#4B1028]">
                {formatAmount(totalIncome)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#F2E6EA] bg-white p-5">
              <p className="text-sm text-[#756A70]">
                Income entries
              </p>

              <p className="mt-2 text-2xl font-bold text-[#4B1028]">
                {incomeEntries.length}
              </p>
            </div>
          </section>

          {formOpen && (
            <section className="mb-8 rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:p-6">
              <h2 className="mb-5 text-lg font-semibold text-[#4B1028]">
                {editingIncome ? "Edit income" : "Add income"}
              </h2>

              <IncomeForm
                initialIncome={editingIncome}
                onSubmit={handleSaveIncome}
                onCancel={() => {
                  setFormOpen(false);
                  setEditingIncome(null);
                }}
              />

              {saving && (
                <p className="mt-3 text-sm text-[#756A70]">
                  Saving income...
                </p>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-[#F2E6EA] bg-white p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-[#4B1028]">
                Income history
              </h2>

              <p className="mt-1 text-sm text-[#756A70]">
                Your income entries are saved to your account and shown newest
                first.
              </p>
            </div>

            {loading ? (
              <p className="py-8 text-center text-sm text-[#756A70]">
                Loading income...
              </p>
            ) : incomeEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E4D5DB] px-4 py-10 text-center">
                <p className="font-medium text-[#4B1028]">
                  No income recorded yet
                </p>

                <p className="mt-2 text-sm text-[#756A70]">
                  Add an income entry to start tracking money received.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedIncome.map((entry) => {
                  const isSelected = selectedIncomeId === entry.id;

                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-[#F2E6EA] p-4"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="font-semibold text-[#282329]">
                            {entry.source}
                          </h3>

                          <p className="mt-1 text-sm text-[#756A70]">
                            Received {entry.date}
                          </p>

                          <p className="mt-2 font-semibold text-[#4B1028]">
                            {formatAmount(entry.amount)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handlePreviewAllocation(entry.id)
                            }
                            className="rounded-lg border border-[#E4D5DB] px-4 py-2 text-sm font-medium text-[#4B1028] transition hover:bg-[#FAF7F5]"
                          >
                            {isSelected
                              ? "Close preview"
                              : "Preview allocation"}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditIncome(entry)}
                            className="rounded-lg border border-[#E4D5DB] px-4 py-2 text-sm font-medium text-[#4B1028] transition hover:bg-[#FAF7F5]"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteIncome(entry.id)}
                            className="rounded-lg border border-[#E4D5DB] px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="mt-5 border-t border-[#F2E6EA] pt-5">
                          <AllocationPreview
                            key={`${entry.id}-${previewVersion}`}
                            incomeId={entry.id}
                            incomeAmount={entry.amount}
                          />
                        </div>
                      )}
                    </div>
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
