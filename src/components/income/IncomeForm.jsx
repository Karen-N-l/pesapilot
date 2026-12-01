"use client";

import { useState } from "react";

export default function IncomeForm({ initialIncome, onSubmit, onCancel }) {
  const [source, setSource] = useState(initialIncome?.source || "");
  const [amount, setAmount] = useState(initialIncome?.amount || "");
  const [date, setDate] = useState(initialIncome?.date || "");

  const handleSubmit = (event) => {
    event.preventDefault();

    onSubmit({
      source: source.trim(),
      amount: Number(amount),
      date,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="income-source"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Income source
          </label>
          <input
            id="income-source"
            type="text"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder="e.g. Freelance payment"
            required
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          />
        </div>

        <div>
          <label
            htmlFor="income-amount"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Amount (KSh)
          </label>
          <input
            id="income-amount"
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="e.g. 15000"
            required
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="income-date"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Date received
          </label>
          <input
            id="income-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#E4D5DB] px-5 py-3 text-sm font-semibold text-[#4B1028] transition hover:bg-[#FAF7F5]"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={!source.trim() || Number(amount) <= 0 || !date}
          className="rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {initialIncome ? "Save changes" : "Add income"}
        </button>
      </div>
    </form>
  );
}