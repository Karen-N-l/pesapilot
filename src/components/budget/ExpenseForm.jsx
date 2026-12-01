"use client";

import { useState } from "react";

const categories = [
  "Bills",
  "Family",
  "Transport",
  "Food",
  "Savings",
  "Shopping",
  "Health",
  "Other",
];

export default function ExpenseForm({
  initialExpense,
  onSubmit,
  onCancel,
}) {
  const [name, setName] = useState(initialExpense?.name || "");
  const [amount, setAmount] = useState(initialExpense?.amount || "");
  const [type, setType] = useState(initialExpense?.type || "recurring");
  const [category, setCategory] = useState(
    initialExpense?.category || "Other"
  );
  const [priority, setPriority] = useState(
    String(initialExpense?.priority ?? 3)
  );
  const [dueDate, setDueDate] = useState(initialExpense?.dueDate || "");

  const handleSubmit = (event) => {
    event.preventDefault();

    onSubmit({
      name: name.trim(),
      amount: Number(amount),
      type,
      category,
      priority: Number(priority),
      dueDate,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="expense-name"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Expense name
          </label>
          <input
            id="expense-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Wi-Fi"
            required
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          />
        </div>

        <div>
          <label
            htmlFor="expense-amount"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Amount (KSh)
          </label>
          <input
            id="expense-amount"
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="e.g. 2000"
            required
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          />
        </div>

        <div>
          <label
            htmlFor="expense-category"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Category
          </label>
          <select
            id="expense-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="expense-type"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Expense type
          </label>
          <select
            id="expense-type"
            value={type}
            onChange={(event) => setType(event.target.value)}
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          >
            <option value="recurring">Recurring</option>
            <option value="one-time">One-time</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="expense-priority"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Priority
          </label>
          <select
            id="expense-priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            className="w-full rounded-xl border border-[#E4D5DB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#6F1D3A]"
          >
            <option value="1">1 - Highest</option>
            <option value="2">2 - High</option>
            <option value="3">3 - Medium</option>
            <option value="4">4 - Low</option>
            <option value="5">5 - Lowest</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="expense-due-date"
            className="mb-2 block text-sm font-medium text-[#4B1028]"
          >
            Due date{" "}
            <span className="font-normal text-[#756A70]">(optional)</span>
          </label>
          <input
            id="expense-due-date"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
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
          disabled={!name.trim() || Number(amount) <= 0}
          className="rounded-xl bg-[#6F1D3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {initialExpense ? "Save changes" : "Add expense"}
        </button>
      </div>
    </form>
  );
}