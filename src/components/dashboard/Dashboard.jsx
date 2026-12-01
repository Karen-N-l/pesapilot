"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";

const STORAGE_KEYS = {
  income: "pesapilot-income",
  allocations: "pesapilot-allocations",
  cycles: "pesapilot-cycles",
  activeCycleId: "pesapilot-active-cycle-id",
};

function formatAmount(amount) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function formatDate(dateString) {
  if (!dateString) return "";

  const date = new Date(`${dateString}T12:00:00`);

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString("en-KE", {
    month: "short",
    day: "numeric",
  });
}

function isDateWithinCycle(dateString, startDate, endDate) {
  if (!dateString || !startDate || !endDate) return false;

  return dateString >= startDate && dateString <= endDate;
}

export default function Dashboard() {
  const [incomeEntries, setIncomeEntries] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [activeCycle, setActiveCycle] = useState(null);
  const [storageLoaded, setStorageLoaded] = useState(false);

  useEffect(() => {
    try {
      const read = (key) => {
        const savedValue = localStorage.getItem(key);
        return savedValue ? JSON.parse(savedValue) : [];
      };

      const savedIncome = read(STORAGE_KEYS.income);
      const savedAllocations = read(STORAGE_KEYS.allocations);
      const savedCycles = read(STORAGE_KEYS.cycles);
      const activeCycleId = localStorage.getItem(
        STORAGE_KEYS.activeCycleId
      );

      const currentCycle =
        savedCycles.find((cycle) => cycle.id === activeCycleId) ||
        savedCycles[0] ||
        null;

      setIncomeEntries(savedIncome);
      setAllocations(savedAllocations);
      setActiveCycle(currentCycle);
    } catch (error) {
      console.error("Could not load dashboard data:", error);
    } finally {
      setStorageLoaded(true);
    }
  }, []);

  const cycleIncome = activeCycle
    ? incomeEntries.filter((entry) =>
        isDateWithinCycle(
          entry.date,
          activeCycle.startDate,
          activeCycle.endDate
        )
      )
    : [];

  const cycleIncomeTotal = cycleIncome.reduce(
    (total, entry) => total + Number(entry.amount || 0),
    0
  );

  const cycleAllocations = activeCycle
    ? allocations.filter(
        (allocation) =>
          allocation.cycleId === activeCycle.id ||
          (!allocation.cycleId &&
            cycleIncome.some((entry) => entry.id === allocation.incomeId))
      )
    : [];

  const allocatedTotal = cycleAllocations.reduce(
    (total, allocation) => total + Number(allocation.amount || 0),
    0
  );

  const stillToAllocate = Math.max(cycleIncomeTotal - allocatedTotal, 0);

  const allocationProgress =
    cycleIncomeTotal > 0
      ? Math.min(Math.round((allocatedTotal / cycleIncomeTotal) * 100), 100)
      : 0;

  const summaryCards = [
    {
      label: "Income received",
      amount: formatAmount(cycleIncomeTotal),
      note: "Money recorded this cycle",
      symbol: "↓",
      tone: "bg-[#f2e6ea] text-burgundy",
    },
    {
      label: "Allocated",
      amount: formatAmount(allocatedTotal),
      note: "Assigned to expenses",
      symbol: "↗",
      tone: "bg-[#e8f2ec] text-success",
    },
    {
      label: "Still to allocate",
      amount: formatAmount(stillToAllocate),
      note: "Available to plan",
      symbol: "○",
      tone: "bg-[#f3eee4] text-[#8a642c]",
    },
  ];

  const cycleLabel = activeCycle
    ? `${formatDate(activeCycle.startDate)} – ${formatDate(activeCycle.endDate)}`
    : "No active cycle";

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <div className="mx-auto w-full max-w-7xl">
          <header className="dashboard-enter mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-muted">
                Your money, at a glance
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-burgundy sm:text-4xl">
                Dashboard
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted sm:text-base">
                A clear view of what’s coming in, what’s planned, and what’s
                still available.
              </p>
            </div>

            <div className="flex w-fit items-center gap-2 rounded-full border border-[#eadde2] bg-white px-4 py-2 text-sm shadow-sm">
              <span className="h-2 w-2 rounded-full bg-success" />
              <span className="font-medium text-foreground">
                {storageLoaded ? cycleLabel : "Loading cycle…"}
              </span>
            </div>
          </header>

          <section aria-label="Budget summary">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">
                This budget cycle
              </h2>
              <span className="text-xs font-medium text-muted">
                Cycle overview
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {summaryCards.map((card, index) => (
                <article
                  key={card.label}
                  style={{ animationDelay: `${index * 100}ms` }}
                  className="dashboard-enter group rounded-2xl border border-[#eadde2] bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#d8b8c5] hover:shadow-md sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-muted">
                      {card.label}
                    </p>
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl font-semibold ${card.tone}`}
                    >
                      {card.symbol}
                    </span>
                  </div>

                  <p className="mt-5 text-3xl font-bold tracking-tight text-foreground">
                    {storageLoaded ? card.amount : "—"}
                  </p>
                  <p className="mt-2 text-xs text-muted">{card.note}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-5">
            <article className="dashboard-enter rounded-2xl border border-[#eadde2] bg-white p-5 shadow-sm [animation-delay:300ms] sm:p-6 lg:col-span-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-muted">
                    A good place to start
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Add your income
                  </h2>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blush text-xl text-burgundy">
                  +
                </span>
              </div>

              <p className="mt-3 max-w-lg text-sm leading-6 text-muted">
                When money comes in, record it here. PesaPilot can then help you
                plan how to assign it across your outstanding expenses.
              </p>

              <Link
                href="/income"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-burgundy px-5 py-3 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-burgundy-dark hover:shadow-md focus:outline-none focus:ring-2 focus:ring-burgundy focus:ring-offset-2"
              >
                Add income
                <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="dashboard-enter rounded-2xl border border-[#eadde2] bg-white p-5 shadow-sm [animation-delay:400ms] sm:p-6 lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-muted">Your budget</p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Allocation progress
                  </h2>
                </div>
                <span className="text-sm font-semibold text-burgundy">
                  {storageLoaded ? `${allocationProgress}%` : "—"}
                </span>
              </div>

              <div
                className="mt-6 h-3 overflow-hidden rounded-full bg-blush"
                role="progressbar"
                aria-label="Budget allocation progress"
                aria-valuenow={allocationProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-burgundy transition-all duration-500"
                  style={{ width: `${allocationProgress}%` }}
                />
              </div>

              <p className="mt-3 text-sm leading-6 text-muted">
                {cycleIncomeTotal > 0
                  ? `${formatAmount(allocatedTotal)} of ${formatAmount(
                      cycleIncomeTotal
                    )} has been allocated this cycle.`
                  : "Your progress will appear here after you record income and allocate money to expenses."}
              </p>
            </article>
          </section>
        </div>
      </main>
    </div>
  );
}