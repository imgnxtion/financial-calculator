"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

type LoanInputs = {
  principal: number;
  rate: number;
  years: number;
  extra: number;
};

type AmortizationRow = {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
};

type LoanResult = {
  feasible: boolean;
  message?: string;
  basePayment: number;
  actualPayment: number;
  payoffMonths: number;
  totalInterest: number;
  totalPaid: number;
  schedule: AmortizationRow[];
  lastPayment: number;
};

type SavingsFrequency = "monthly" | "biweekly" | "weekly";

type SavingsInputs = {
  initial: number;
  contribution: number;
  rate: number;
  years: number;
  frequency: SavingsFrequency;
};

type SavingsProjectionItem = {
  label: string;
  years: number;
  value: number;
};

type SavingsResult = {
  futureValue: number;
  totalContributed: number;
  growth: number;
  goal: number;
  periodsToGoal?: number;
  contributionPerYear: number;
  valuesByYear: SavingsProjectionItem[];
};

const PERIODS_PER_YEAR: Record<SavingsFrequency, number> = {
  monthly: 12,
  biweekly: 26,
  weekly: 52,
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const formatCurrency = (value: number) =>
  currencyFormatter.format(Number.isFinite(value) ? value : 0);

const formatCompactCurrency = (value: number) =>
  compactCurrencyFormatter.format(Number.isFinite(value) ? value : 0);

const formatRate = (value: number) =>
  percentFormatter.format(Math.max(value, 0) / 100);

function formatMonths(totalMonths: number): string {
  const months = Math.max(0, Math.round(totalMonths));
  const years = Math.floor(months / 12);
  const remaining = months % 12;
  const parts: string[] = [];
  if (years > 0) {
    parts.push(`${years} yr${years === 1 ? "" : "s"}`);
  }
  if (remaining > 0) {
    parts.push(`${remaining} mo${remaining === 1 ? "" : "s"}`);
  }
  if (parts.length === 0) {
    return "0 months";
  }
  return parts.join(" ");
}

function formatGoalTimeline(
  periods: number | undefined,
  frequency: SavingsFrequency,
): string | null {
  if (periods === undefined) {
    return null;
  }
  if (periods === 0) {
    return "Already at goal";
  }
  const perYear = PERIODS_PER_YEAR[frequency];
  const years = Math.floor(periods / perYear);
  const remainingPeriods = periods - years * perYear;
  const months = Math.round((remainingPeriods / perYear) * 12);
  const parts: string[] = [];
  if (years > 0) {
    parts.push(`${years} yr${years === 1 ? "" : "s"}`);
  }
  if (months > 0) {
    parts.push(`${months} mo${months === 1 ? "" : "s"}`);
  }
  return parts.length ? parts.join(" ") : "Under 1 year";
}

function amortizeLoan(inputs: LoanInputs): LoanResult {
  const principal = Math.max(inputs.principal, 0);
  const rate = Math.max(inputs.rate, 0);
  const years = Math.max(inputs.years, 0.1);
  const extra = Math.max(inputs.extra, 0);

  const totalPeriods = Math.max(1, Math.round(years * 12));
  const monthlyRate = rate / 100 / 12;

  const basePayment =
    monthlyRate === 0
      ? principal / totalPeriods
      : principal *
        ((monthlyRate * Math.pow(1 + monthlyRate, totalPeriods)) /
          (Math.pow(1 + monthlyRate, totalPeriods) - 1));

  const actualPayment = basePayment + extra;

  if (principal === 0) {
    return {
      feasible: true,
      basePayment: 0,
      actualPayment: 0,
      payoffMonths: 0,
      totalInterest: 0,
      totalPaid: 0,
      schedule: [],
      lastPayment: 0,
      message: "Enter a loan amount to see the amortization details.",
    };
  }

  if (monthlyRate > 0 && actualPayment <= principal * monthlyRate) {
    return {
      feasible: false,
      message:
        "Increase the payment or lower the rate — the current payment does not reduce the balance.",
      basePayment,
      actualPayment,
      payoffMonths: 0,
      totalInterest: 0,
      totalPaid: 0,
      schedule: [],
      lastPayment: 0,
    };
  }

  let balance = principal;
  let month = 0;
  let totalInterest = 0;
  let totalPaid = 0;
  let lastPayment = actualPayment;
  const schedule: AmortizationRow[] = [];
  const safetyCap = totalPeriods + 1200;

  while (balance > 0 && month < safetyCap) {
    month += 1;
    const interestPortion = monthlyRate === 0 ? 0 : balance * monthlyRate;
    let principalPortion = actualPayment - interestPortion;

    if (principalPortion <= 0 && monthlyRate > 0) {
      return {
        feasible: false,
        message:
          "Increase the monthly payment — the loan balance is not decreasing.",
        basePayment,
        actualPayment,
        payoffMonths: 0,
        totalInterest: 0,
        totalPaid: 0,
        schedule: [],
        lastPayment: 0,
      };
    }

    if (principalPortion > balance) {
      principalPortion = balance;
    }

    const paymentThisMonth = interestPortion + principalPortion;
    const endingBalance = Math.max(0, balance - principalPortion);

    totalInterest += interestPortion;
    totalPaid += paymentThisMonth;
    lastPayment = paymentThisMonth;

    if (month <= 12) {
      schedule.push({
        month,
        payment: paymentThisMonth,
        interest: interestPortion,
        principal: principalPortion,
        balance: endingBalance,
      });
    }

    balance = endingBalance;
    if (endingBalance <= 0.01) {
      balance = 0;
    }
  }

  return {
    feasible: true,
    basePayment,
    actualPayment,
    payoffMonths: month,
    totalInterest,
    totalPaid,
    schedule,
    lastPayment,
  };
}

function futureValue(
  initial: number,
  contribution: number,
  rate: number,
  years: number,
  frequency: SavingsFrequency,
): number {
  const perYear = PERIODS_PER_YEAR[frequency];
  const safeYears = Math.max(years, 0);
  const totalPeriods = Math.round(safeYears * perYear);
  const ratePerPeriod = Math.max(rate, 0) / 100 / perYear;

  if (ratePerPeriod === 0) {
    return initial + contribution * totalPeriods;
  }

  const compoundGrowth = Math.pow(1 + ratePerPeriod, totalPeriods);
  return (
    initial * compoundGrowth +
    contribution * ((compoundGrowth - 1) / ratePerPeriod)
  );
}

function projectSavings(inputs: SavingsInputs): SavingsResult {
  const perYear = PERIODS_PER_YEAR[inputs.frequency];
  const years = Math.max(inputs.years, 0);
  const totalPeriods = Math.round(years * perYear);

  const futureValueTotal = futureValue(
    inputs.initial,
    inputs.contribution,
    inputs.rate,
    years,
    inputs.frequency,
  );

  const totalContributed = inputs.initial + inputs.contribution * totalPeriods;
  const growth = futureValueTotal - totalContributed;

  const goal = 100_000;
  const ratePerPeriod = Math.max(inputs.rate, 0) / 100 / perYear;
  let periodsToGoal: number | undefined;

  if (inputs.initial >= goal) {
    periodsToGoal = 0;
  } else if (inputs.contribution > 0 || ratePerPeriod > 0) {
    let value = inputs.initial;
    for (let period = 1; period <= perYear * 120; period += 1) {
      value = value * (1 + ratePerPeriod) + inputs.contribution;
      if (value >= goal) {
        periodsToGoal = period;
        break;
      }
    }
  }

  const markers = [5, 10, 20];
  const valuesByYear: SavingsResult["valuesByYear"] = [];
  const seen = new Set<number>();

  markers.forEach((marker) => {
    const horizon = Math.min(marker, years);
    if (horizon <= 0 || seen.has(horizon)) {
      return;
    }
    seen.add(horizon);
    const label =
      Math.abs(horizon - marker) < 0.01
        ? `${marker}-year outlook`
        : `${horizon.toFixed(1)}-year outlook`;
    valuesByYear.push({
      label,
      years: horizon,
      value: futureValue(
        inputs.initial,
        inputs.contribution,
        inputs.rate,
        horizon,
        inputs.frequency,
      ),
    });
  });

  if (valuesByYear.length === 0) {
    valuesByYear.push({
      label: `${years.toFixed(1)}-year outlook`,
      years,
      value: futureValueTotal,
    });
  }

  return {
    futureValue: futureValueTotal,
    totalContributed,
    growth,
    goal,
    periodsToGoal,
    contributionPerYear: inputs.contribution * perYear,
    valuesByYear,
  };
}

interface PanelProps {
  title: string;
  description: string;
  children: ReactNode;
}

function Panel({ title, description, children }: PanelProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-xl shadow-emerald-500/5 backdrop-blur">
      <header className="mb-6 space-y-2">
        <h2 className="text-xl font-semibold text-white sm:text-2xl">
          {title}
        </h2>
        <p className="text-sm text-slate-300">{description}</p>
      </header>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
  suffix?: string;
  helper?: string;
}

function NumberField({
  label,
  value,
  onChange,
  prefix,
  suffix,
  helper,
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string>(() =>
    Number.isFinite(value) ? value.toString() : "",
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(Number.isFinite(value) ? value.toString() : "");
    }
  }, [value, isFocused]);

  return (
    <label className="block space-y-2 text-sm">
      <span className="text-slate-300">{label}</span>
      <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/60">
        {prefix ? (
          <span className="text-slate-400">{prefix}</span>
        ) : null}
        <input
          type="text"
          inputMode="decimal"
          value={draft}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            setDraft(Number.isFinite(value) ? value.toString() : "");
          }}
          onChange={(event) => {
            const raw = event.target.value.replace(/[^0-9.\-]/g, "");
            setDraft(raw);
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) {
              onChange(parsed);
            }
          }}
          className="w-full bg-transparent text-base text-white outline-none"
        />
        {suffix ? (
          <span className="text-slate-400">{suffix}</span>
        ) : null}
      </div>
      {helper ? <p className="text-xs text-slate-400">{helper}</p> : null}
    </label>
  );
}

interface SelectFieldProps {
  label: string;
  value: SavingsFrequency;
  onChange: (value: SavingsFrequency) => void;
  options: Array<{ value: SavingsFrequency; label: string }>;
  helper?: string;
}

function SelectField({
  label,
  value,
  onChange,
  options,
  helper,
}: SelectFieldProps) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="text-slate-300">{label}</span>
      <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/60">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value as SavingsFrequency)}
          className="w-full bg-transparent text-base text-white outline-none"
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              className="bg-slate-900 text-white"
            >
              {option.label}
            </option>
          ))}
        </select>
      </div>
      {helper ? <p className="text-xs text-slate-400">{helper}</p> : null}
    </label>
  );
}

interface ResultRowProps {
  label: string;
  value: string;
  accent?: boolean;
}

function ResultRow({ label, value, accent }: ResultRowProps) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm sm:text-base">
      <span className="text-slate-300">{label}</span>
      <span
        className={`font-medium ${
          accent ? "text-emerald-300" : "text-white"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

const frequencyOptions: Array<{ value: SavingsFrequency; label: string }> = [
  { value: "monthly", label: "Monthly (12x)" },
  { value: "biweekly", label: "Bi-weekly (26x)" },
  { value: "weekly", label: "Weekly (52x)" },
];

export default function Home() {
  const [loanInputs, setLoanInputs] = useState<LoanInputs>({
    principal: 325_000,
    rate: 6.35,
    years: 30,
    extra: 150,
  });

  const [savingsInputs, setSavingsInputs] = useState<SavingsInputs>({
    initial: 15_000,
    contribution: 600,
    rate: 6.5,
    years: 20,
    frequency: "monthly",
  });

  const { principal, rate, years, extra } = loanInputs;

  const loanBaseline = useMemo(
    () => amortizeLoan({ principal, rate, years, extra: 0 }),
    [principal, rate, years],
  );

  const loanScenario = useMemo(
    () => amortizeLoan(loanInputs),
    [principal, rate, years, extra],
  );

  const savingsProjection = useMemo(
    () => projectSavings(savingsInputs),
    [
      savingsInputs.initial,
      savingsInputs.contribution,
      savingsInputs.rate,
      savingsInputs.years,
      savingsInputs.frequency,
    ],
  );

  const interestSaved =
    loanScenario.feasible && loanBaseline.feasible
      ? Math.max(loanBaseline.totalInterest - loanScenario.totalInterest, 0)
      : 0;

  const monthsSaved =
    loanScenario.feasible && loanBaseline.feasible
      ? Math.max(loanBaseline.payoffMonths - loanScenario.payoffMonths, 0)
      : 0;

  const monthlyInvestment =
    (savingsInputs.contribution *
      PERIODS_PER_YEAR[savingsInputs.frequency]) /
    12;

  const goalTimeline = formatGoalTimeline(
    savingsProjection.periodsToGoal,
    savingsInputs.frequency,
  );

  const insightItems: Array<{
    label: string;
    value: string;
    helper: string;
  }> = [
    {
      label: "Loan payoff",
      value: loanScenario.feasible
        ? formatMonths(loanScenario.payoffMonths)
        : "—",
      helper:
        monthsSaved > 0
          ? `Accelerated by ${formatMonths(monthsSaved)} vs the standard schedule.`
          : "Matches the standard amortization cadence.",
    },
    {
      label: "Interest saved",
      value: interestSaved > 0 ? formatCurrency(interestSaved) : "—",
      helper:
        interestSaved > 0
          ? "Lifetime interest avoided with the current extra payment."
          : "Add or increase an extra payment to cut total interest.",
    },
    {
      label: "Annual investing",
      value: formatCurrency(savingsProjection.contributionPerYear),
      helper: `≈ ${formatCurrency(
        monthlyInvestment,
      )} directed to savings every month.`,
    },
    {
      label: `${Math.max(Math.round(savingsInputs.years), 1)}-year balance`,
      value: formatCompactCurrency(savingsProjection.futureValue),
      helper: `Net growth of ${formatCurrency(
        savingsProjection.growth,
      )} over contributions.`,
    },
  ];

  if (goalTimeline) {
    insightItems.push({
      label: "Time to $100k",
      value: goalTimeline,
      helper:
        goalTimeline === "Already at goal"
          ? "Current balances already clear the $100k mark."
          : "Projected timeline to reach a six-figure balance.",
    });
  }

  const sampleSchedule = loanScenario.schedule.slice(0, 6);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <main className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-12 sm:px-10 lg:py-16">
        <header className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-slate-900/70 to-transparent p-8 shadow-2xl shadow-emerald-500/10">
          <div className="grid gap-6 lg:grid-cols-[2.2fr,1fr] lg:items-start">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-300">
                FinCalc Recovery
              </p>
              <h1 className="text-4xl font-semibold text-white sm:text-5xl">
                Rebuilt financial calculator toolkit
              </h1>
              <p className="max-w-2xl text-base text-slate-200 sm:text-lg">
                Model loan payoff strategies, track compound growth, and keep
                cash-flow decisions grounded in numbers. This resurrected
                version brings the essentials of the original FinCalc back to
                life.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-200/90">
                Quick snapshot
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-300">Required payment</dt>
                  <dd className="text-base font-semibold text-white">
                    {loanBaseline.feasible
                      ? `${formatCurrency(loanBaseline.basePayment)}/mo`
                      : "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-300">With extra applied</dt>
                  <dd className="text-base font-semibold text-emerald-300">
                    {loanScenario.feasible
                      ? `${formatCurrency(loanScenario.actualPayment)}/mo`
                      : "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-300">Savings projection</dt>
                  <dd className="text-base font-semibold text-white">
                    {formatCurrency(savingsProjection.futureValue)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-300">Annual return target</dt>
                  <dd className="text-base font-semibold text-white">
                    {formatRate(savingsInputs.rate)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </header>

        <section className="grid gap-10 lg:grid-cols-2">
          <Panel
            title="Debt payoff planner"
            description="Compare standard amortization against accelerated payments and surface the first-year schedule instantly."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Loan amount"
                prefix="$"
                value={loanInputs.principal}
                onChange={(value) =>
                  setLoanInputs((previous) => ({
                    ...previous,
                    principal: Math.max(value, 0),
                  }))
                }
              />
              <NumberField
                label="Rate (APR)"
                suffix="%"
                value={loanInputs.rate}
                onChange={(value) =>
                  setLoanInputs((previous) => ({
                    ...previous,
                    rate: Math.max(value, 0),
                  }))
                }
              />
              <NumberField
                label="Term (years)"
                value={loanInputs.years}
                onChange={(value) =>
                  setLoanInputs((previous) => ({
                    ...previous,
                    years: Math.max(value, 0.1),
                  }))
                }
              />
              <NumberField
                label="Extra payment"
                prefix="$"
                value={loanInputs.extra}
                onChange={(value) =>
                  setLoanInputs((previous) => ({
                    ...previous,
                    extra: Math.max(value, 0),
                  }))
                }
                helper="Applied every month on top of the required payment."
              />
            </div>

            {loanScenario.feasible ? (
              <div className="space-y-4">
                <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <ResultRow
                    label="Required payment"
                    value={`${formatCurrency(loanBaseline.basePayment)}/mo`}
                  />
                  <ResultRow
                    label={
                      loanInputs.extra > 0
                        ? "Payment with extra"
                        : "Current monthly payment"
                    }
                    value={`${formatCurrency(loanScenario.actualPayment)}/mo`}
                    accent={loanInputs.extra > 0}
                  />
                  <ResultRow
                    label="Time to payoff"
                    value={formatMonths(loanScenario.payoffMonths)}
                  />
                  <ResultRow
                    label="Total interest"
                    value={formatCurrency(loanScenario.totalInterest)}
                  />
                  {loanInputs.extra > 0 && interestSaved > 0 ? (
                    <ResultRow
                      label="Interest saved vs standard"
                      value={formatCurrency(interestSaved)}
                      accent
                    />
                  ) : null}
                  <ResultRow
                    label="Total paid over life"
                    value={formatCurrency(loanScenario.totalPaid)}
                  />
                </div>

                {sampleSchedule.length > 0 ? (
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                      First-year breakdown
                    </p>
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                      <table className="min-w-full text-left text-xs text-slate-200 sm:text-sm">
                        <thead className="bg-white/5 text-slate-300">
                          <tr>
                            <th className="px-4 py-3 font-medium">Month</th>
                            <th className="px-4 py-3 font-medium">Payment</th>
                            <th className="px-4 py-3 font-medium">Interest</th>
                            <th className="px-4 py-3 font-medium">
                              Principal
                            </th>
                            <th className="px-4 py-3 font-medium">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {sampleSchedule.map((entry) => (
                            <tr key={entry.month} className="hover:bg-white/5">
                              <td className="px-4 py-2 font-medium text-white">
                                {entry.month}
                              </td>
                              <td className="px-4 py-2">
                                {formatCurrency(entry.payment)}
                              </td>
                              <td className="px-4 py-2 text-rose-200">
                                {formatCurrency(entry.interest)}
                              </td>
                              <td className="px-4 py-2 text-emerald-200">
                                {formatCurrency(entry.principal)}
                              </td>
                              <td className="px-4 py-2">
                                {formatCurrency(entry.balance)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-3 text-xs text-slate-400">
                      Last payment estimated at {formatCurrency(
                        loanScenario.lastPayment,
                      )}
                      .
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100">
                {loanScenario.message ??
                  "Unable to calculate this loan scenario. Check the inputs and try again."}
              </p>
            )}
          </Panel>

          <Panel
            title="Growth & savings forecaster"
            description="Project how recurring contributions compound over time and track the pace toward common wealth milestones."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Starting balance"
                prefix="$"
                value={savingsInputs.initial}
                onChange={(value) =>
                  setSavingsInputs((previous) => ({
                    ...previous,
                    initial: Math.max(value, 0),
                  }))
                }
              />
              <NumberField
                label="Contribution per period"
                prefix="$"
                value={savingsInputs.contribution}
                onChange={(value) =>
                  setSavingsInputs((previous) => ({
                    ...previous,
                    contribution: Math.max(value, 0),
                  }))
                }
                helper="Recurs at the selected cadence below."
              />
              <NumberField
                label="Expected return"
                suffix="%"
                value={savingsInputs.rate}
                onChange={(value) =>
                  setSavingsInputs((previous) => ({
                    ...previous,
                    rate: Math.max(value, 0),
                  }))
                }
              />
              <NumberField
                label="Time horizon (years)"
                value={savingsInputs.years}
                onChange={(value) =>
                  setSavingsInputs((previous) => ({
                    ...previous,
                    years: Math.max(value, 0),
                  }))
                }
              />
              <SelectField
                label="Contribution cadence"
                value={savingsInputs.frequency}
                onChange={(value) =>
                  setSavingsInputs((previous) => ({
                    ...previous,
                    frequency: value,
                  }))
                }
                options={frequencyOptions}
                helper={`≈ ${formatCurrency(
                  monthlyInvestment,
                )} each month at this cadence.`}
              />
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
              <ResultRow
                label="Projected balance"
                value={formatCurrency(savingsProjection.futureValue)}
                accent
              />
              <ResultRow
                label="Total contributions"
                value={formatCurrency(savingsProjection.totalContributed)}
              />
              <ResultRow
                label="Growth generated"
                value={formatCurrency(savingsProjection.growth)}
              />
              <ResultRow
                label="Annual contribution"
                value={formatCurrency(savingsProjection.contributionPerYear)}
              />
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                Milestones
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {savingsProjection.valuesByYear.map((item) => (
                  <li
                    key={`${item.label}-${item.years}`}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4"
                  >
                    <p className="text-xs uppercase tracking-wide text-slate-300">
                      {item.label}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {formatCurrency(item.value)}
                    </p>
                  </li>
                ))}
              </ul>
              {goalTimeline ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                  <p className="font-medium">
                    Six-figure checkpoint: {goalTimeline}
                  </p>
                  <p className="text-xs text-emerald-100/90">
                    Timeline to reach {formatCurrency(savingsProjection.goal)} with
                    the current plan.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Increase contributions or extend the time horizon to reach a
                  six-figure milestone faster.
                </p>
              )}
            </div>
          </Panel>
        </section>

        <Panel
          title="Integrated cash-flow insight"
          description="Keep debt payoff, investing, and savings decisions aligned inside a single view."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {insightItems.map((insight) => (
              <div
                key={insight.label}
                className="rounded-2xl border border-white/10 bg-white/5 p-4"
              >
                <p className="text-xs uppercase tracking-wide text-slate-300">
                  {insight.label}
                </p>
                <p className="mt-1 text-lg font-semibold text-white">
                  {insight.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {insight.helper}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400">
            Use the panels above to iterate through scenarios — tweaks to extra
            debt payments or contribution cadence update these insights in real
            time.
          </p>
        </Panel>
      </main>
    </div>
  );
}
