import { useMemo, useState } from 'react';
import { Calendar, Percent, Printer } from 'lucide-react';
import { formatINR, toDateInputValue } from '../../../lib/format';

/* -------------------- 1. Retail Calculator -------------------- */
export function RetailCalculatorTool() {
  const [cost, setCost] = useState('500');
  const [marginPct, setMarginPct] = useState('25');
  const [gstPct, setGstPct] = useState('18');
  const [discountPct, setDiscountPct] = useState('0');
  const [gstInclusive, setGstInclusive] = useState(false);

  const [expr, setExpr] = useState('0');
  const calc = useMemo(() => {
    const c = Math.max(0, Number(cost) || 0);
    const m = Number(marginPct) || 0;
    const g = Math.max(0, Number(gstPct) || 0);
    const d = Math.max(0, Math.min(100, Number(discountPct) || 0));

    const sellBeforeDisc = c * (1 + m / 100);
    const discountAmt = (sellBeforeDisc * d) / 100;
    const afterDisc = sellBeforeDisc - discountAmt;

    let basePrice = afterDisc;
    let gstAmt = 0;
    let finalPrice = afterDisc;
    if (gstInclusive) {
      basePrice = g > 0 ? afterDisc / (1 + g / 100) : afterDisc;
      gstAmt = afterDisc - basePrice;
      finalPrice = afterDisc;
    } else {
      gstAmt = (afterDisc * g) / 100;
      finalPrice = afterDisc + gstAmt;
    }

    const profit = basePrice - c;
    const realMargin = basePrice > 0 ? (profit / basePrice) * 100 : 0;

    return { sellBeforeDisc, discountAmt, basePrice, gstAmt, finalPrice, profit, realMargin };
  }, [cost, marginPct, gstPct, discountPct, gstInclusive]);

  const handlePad = (val: string) => {
    if (val === 'C') {
      setExpr('0');
      return;
    }
    if (val === '←') {
      setExpr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (val === '=') {
      try {
        const sanitized = expr.replace(/[^0-9+\-*/.%()]/g, '');
        if (!sanitized) return;
        const result = Function(`"use strict"; return (${sanitized})`)();
        if (typeof result === 'number' && Number.isFinite(result)) {
          setExpr(String(Number(result.toFixed(4))));
        }
      } catch {
        setExpr('Error');
      }
      return;
    }
    setExpr((prev) => (prev === '0' || prev === 'Error' ? val : prev + val));
  };

  const keys = ['C', '←', '%', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', '00', '.', '='];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="pro-card space-y-4 p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Percent className="h-4 w-4 text-blue-600 dark:text-sky-400" />
            Margin, Discount & GST Calculator
          </h3>
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setGstInclusive(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                !gstInclusive ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              GST Extra
            </button>
            <button
              type="button"
              onClick={() => setGstInclusive(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                gstInclusive ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              GST Incl.
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Cost Price (₹)
            <input
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Markup (%)
            <input
              type="number"
              value={marginPct}
              onChange={(e) => setMarginPct(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Discount (%)
            <input
              type="number"
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            GST Rate (%)
            <select
              value={gstPct}
              onChange={(e) => setGstPct(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {[0, 5, 12, 18, 28].map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-900/70">
            <p className="text-[11px] text-slate-500">Taxable Price</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{formatINR(calc.basePrice, true)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-900/70">
            <p className="text-[11px] text-slate-500">GST Amount</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-600 dark:text-sky-400">
              {formatINR(calc.gstAmt, true)}
            </p>
          </div>
          <div className="col-span-2 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] p-3.5 text-white sm:col-span-1">
            <p className="text-[11px] text-blue-100">Final Selling Price</p>
            <p className="mt-1 font-mono text-lg font-extrabold tabular-nums">
              {formatINR(calc.finalPrice, true)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm dark:bg-emerald-500/15">
          <span className="font-semibold text-emerald-800 dark:text-emerald-300">
            Net Profit per Unit
          </span>
          <span className="font-mono font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
            {formatINR(calc.profit, true)} ({calc.realMargin.toFixed(1)}% margin)
          </span>
        </div>
      </div>

      {/* Quick Keypad Calculator */}
      <div className="pro-card p-5 lg:col-span-5">
        <div className="mb-3 rounded-2xl bg-[#0B122E] px-4 py-4 text-right font-mono text-2xl font-bold tabular-nums text-white break-all">
          {expr}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {keys.map((k) => {
            const isOp = ['/', '*', '-', '+', '='].includes(k);
            const isClear = k === 'C' || k === '←';
            return (
              <button
                key={k}
                type="button"
                onClick={() => handlePad(k)}
                className={`h-11 rounded-xl font-mono text-sm font-bold transition-transform active:scale-95 ${
                  k === '='
                    ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white'
                    : isOp
                      ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-sky-500/20 dark:text-sky-300'
                      : isClear
                        ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/20 dark:text-rose-300'
                        : 'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-white'
                }`}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------- 2. Unit Converter -------------------- */
const UNIT_GROUPS: Record<string, { label: string; base: string; units: Record<string, number> }> = {
  weight: {
    label: 'Weight',
    base: 'g',
    units: {
      Gram: 1,
      Kilogram: 1000,
      Milligram: 0.001,
      Pound: 453.592,
      Ounce: 28.3495,
      Quintal: 100000,
      Ton: 1000000,
    },
  },
  length: {
    label: 'Length',
    base: 'm',
    units: {
      Meter: 1,
      Centimeter: 0.01,
      Millimeter: 0.001,
      Inch: 0.0254,
      Foot: 0.3048,
      Yard: 0.9144,
      Kilometer: 1000,
    },
  },
  area: {
    label: 'Land / Area',
    base: 'sqft',
    units: {
      'Sq. Feet': 1,
      'Sq. Meter': 10.7639,
      'Sq. Yard (Gaj)': 9,
      Decimal: 435.6,
      'Katha (WB)': 720,
      'Bigha (WB)': 14400,
      Acre: 43560,
    },
  },
  volume: {
    label: 'Volume',
    base: 'ml',
    units: {
      Milliliter: 1,
      Liter: 1000,
      'Fluid Oz': 29.5735,
      Gallon: 3785.41,
    },
  },
  data: {
    label: 'Storage / Data',
    base: 'MB',
    units: {
      KB: 1 / 1024,
      MB: 1,
      GB: 1024,
      TB: 1024 * 1024,
    },
  },
};

export function UnitConverterTool() {
  const [groupKey, setGroupKey] = useState('area');
  const group = UNIT_GROUPS[groupKey];
  const unitNames = Object.keys(group.units);
  const [fromUnit, setFromUnit] = useState(unitNames[4] || unitNames[0]);
  const [toUnit, setToUnit] = useState(unitNames[0]);
  const [amount, setAmount] = useState('1');

  const handleGroupChange = (nextKey: string) => {
    setGroupKey(nextKey);
    const names = Object.keys(UNIT_GROUPS[nextKey].units);
    setFromUnit(names[0]);
    setToUnit(names[1] || names[0]);
  };

  const num = Number(amount) || 0;
  const fromFactor = group.units[fromUnit] ?? 1;
  const toFactor = group.units[toUnit] ?? 1;
  const result = (num * fromFactor) / toFactor;

  return (
    <div className="pro-card max-w-3xl space-y-5 p-5">
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(UNIT_GROUPS).map(([key, g]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleGroupChange(key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              groupKey === key
                ? 'bg-[#11183C] text-white dark:bg-sky-500'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Value
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-base font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          From Unit
          <select
            value={fromUnit}
            onChange={(e) => setFromUnit(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            {unitNames.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          To Unit
          <select
            value={toUnit}
            onChange={(e) => setToUnit(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            {unitNames.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#EA580C] p-5 text-white shadow-lg shadow-orange-500/20">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">
          Converted Result
        </p>
        <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums sm:text-3xl">
          {Number(result.toFixed(6))} {toUnit}
        </p>
        <p className="mt-1 text-xs text-amber-100">
          {num} {fromUnit} = {Number(result.toFixed(6))} {toUnit}
        </p>
      </div>
    </div>
  );
}

/* -------------------- 3. Bangla Calendar -------------------- */
const BANGLA_MONTHS = [
  'Boishakh',
  'Jyoishtho',
  'Asharh',
  'Shrabon',
  'Bhadro',
  'Ashwin',
  'Kartik',
  'Agrahayon',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitro',
];

const BANGLA_RITUS = [
  'Grishmo (Summer)',
  'Borsha (Monsoon)',
  'Shorot (Autumn)',
  'Hemonto (Late Autumn)',
  'Sheet (Winter)',
  'Boshonto (Spring)',
];

const BANGLA_DAYS = ['Robibar', 'Sombar', 'Mongolbar', 'Budhbar', 'Brihospotibar', 'Shukrobar', 'Shonibar'];

function getBanglaDate(date: Date) {
  const gYear = date.getFullYear();
  const isLeap = (gYear % 4 === 0 && gYear % 100 !== 0) || gYear % 400 === 0;
  // Standard Pohela Boishakh approximation (14 April in West Bengal / Bangladesh civil alignment)
  const startOfBanglaYear = new Date(gYear, 3, 14);
  let refDate = startOfBanglaYear;
  let bYear = gYear - 593;
  if (date < startOfBanglaYear) {
    refDate = new Date(gYear - 1, 3, 14);
    bYear = gYear - 594;
  }
  const diffDays = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(refDate.getFullYear(), refDate.getMonth(), refDate.getDate())) /
      86400000
  );
  const monthDays = [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, isLeap ? 30 : 29, 30];
  let rem = diffDays;
  let mIdx = 0;
  while (mIdx < 11 && rem >= monthDays[mIdx]) {
    rem -= monthDays[mIdx];
    mIdx += 1;
  }
  return {
    day: rem + 1,
    monthIndex: mIdx,
    monthName: BANGLA_MONTHS[mIdx],
    year: bYear,
    season: BANGLA_RITUS[Math.floor(mIdx / 2)],
    weekday: BANGLA_DAYS[date.getDay()],
    daysInMonth: monthDays[mIdx],
  };
}

export function BanglaCalendarTool() {
  const [selectedYmd, setSelectedYmd] = useState(toDateInputValue());
  const dateObj = useMemo(() => new Date(`${selectedYmd}T00:00:00`), [selectedYmd]);
  const bDate = useMemo(() => getBanglaDate(dateObj), [dateObj]);
  const cells = Array.from({ length: bDate.daysInMonth }, (_, i) => i + 1);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#06B6D4] to-[#0891B2] p-6 text-white shadow-lg shadow-cyan-600/20 lg:col-span-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-100">
            <Calendar className="h-4 w-4" />
            Bangla Panjika Date
          </div>
          <p className="mt-4 font-mono text-5xl font-extrabold tabular-nums">{bDate.day}</p>
          <p className="mt-1 text-2xl font-bold">
            {bDate.monthName}, {bDate.year} BS
          </p>
          <p className="mt-2 text-sm text-cyan-100">
            {bDate.weekday} · {bDate.season}
          </p>
        </div>

        <label className="mt-6 block text-xs font-semibold text-cyan-50">
          Pick Gregorian Date
          <input
            type="date"
            value={selectedYmd}
            onChange={(e) => setSelectedYmd(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl bg-white/20 px-3 text-sm font-semibold text-white outline-none ring-1 ring-white/30"
          />
        </label>
      </div>

      <div className="pro-card p-5 lg:col-span-7">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {bDate.monthName} {bDate.year} ({bDate.daysInMonth} days)
          </h3>
          <button
            type="button"
            onClick={() => setSelectedYmd(toDateInputValue())}
            className="rounded-lg bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300"
          >
            Today
          </button>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {cells.map((d) => (
            <div
              key={d}
              className={`flex h-11 items-center justify-center rounded-xl font-mono text-sm font-bold tabular-nums ${
                d === bDate.day
                  ? 'bg-gradient-to-br from-[#06B6D4] to-[#0891B2] text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
              }`}
            >
              {d}
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400">
          Solar civil Bangabda alignment (Pohela Boishakh = 14 April). Ideal for quick date lookup
          and regional festival/form planning.
        </p>
      </div>
    </div>
  );
}

/* -------------------- 4. Age Calculator -------------------- */
export function AgeCalculatorTool() {
  const [dob, setDob] = useState('2000-01-15');
  const [asOf, setAsOf] = useState(toDateInputValue());

  const stats = useMemo(() => {
    const start = new Date(`${dob}T00:00:00`);
    const end = new Date(`${asOf}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;

    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();

    if (days < 0) {
      const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
      days += prevMonth.getDate();
      months -= 1;
    }
    if (months < 0) {
      months += 12;
      years -= 1;
    }

    const totalDays = Math.floor((end.getTime() - start.getTime()) / 86400000);
    const totalWeeks = Math.floor(totalDays / 7);
    const nextBday = new Date(end.getFullYear(), start.getMonth(), start.getDate());
    if (nextBday < end) nextBday.setFullYear(end.getFullYear() + 1);
    const daysToBday = Math.ceil((nextBday.getTime() - end.getTime()) / 86400000);

    return { years, months, days, totalDays, totalWeeks, daysToBday };
  }, [dob, asOf]);

  return (
    <div className="pro-card max-w-3xl space-y-5 p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Date of Birth
          <input
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Calculate Age As Of
          <input
            type="date"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
      </div>

      {stats ? (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#EA580C] p-4 text-center text-white">
              <p className="font-mono text-3xl font-extrabold tabular-nums">{stats.years}</p>
              <p className="text-xs font-semibold text-amber-100">Years</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] p-4 text-center text-white">
              <p className="font-mono text-3xl font-extrabold tabular-nums">{stats.months}</p>
              <p className="text-xs font-semibold text-blue-100">Months</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-[#10B981] to-[#059669] p-4 text-center text-white">
              <p className="font-mono text-3xl font-extrabold tabular-nums">{stats.days}</p>
              <p className="text-xs font-semibold text-emerald-100">Days</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3.5 text-center dark:bg-slate-900/70">
              <p className="text-xs text-slate-500">Total Weeks</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                {stats.totalWeeks.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 text-center dark:bg-slate-900/70">
              <p className="text-xs text-slate-500">Total Days Lived</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                {stats.totalDays.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 text-center dark:bg-slate-900/70">
              <p className="text-xs text-slate-500">Next Birthday In</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {stats.daysToBday} days
              </p>
            </div>
          </div>
        </>
      ) : (
        <p className="text-sm text-rose-600">Date of Birth must be before the target date.</p>
      )}
    </div>
  );
}

/* -------------------- 5. Property Tax Estimator -------------------- */
export function PropertyTaxTool() {
  const [owner, setOwner] = useState('');
  const [areaSqft, setAreaSqft] = useState('1200');
  const [zoneRate, setZoneRate] = useState('2.5');
  const [usage, setUsage] = useState<'residential' | 'commercial'>('residential');
  const [rebatePct, setRebatePct] = useState('5');
  const [surchargePct, setSurchargePct] = useState('0');

  const res = useMemo(() => {
    const area = Math.max(0, Number(areaSqft) || 0);
    const rate = Math.max(0, Number(zoneRate) || 0);
    const usageFactor = usage === 'commercial' ? 2 : 1;
    const annualValue = area * rate * usageFactor * 12;
    const baseTax = annualValue * (usage === 'commercial' ? 0.15 : 0.1);
    const rebate = (baseTax * (Math.max(0, Number(rebatePct) || 0))) / 100;
    const surcharge = (baseTax * (Math.max(0, Number(surchargePct) || 0))) / 100;
    const netAnnual = Math.max(0, baseTax - rebate + surcharge);
    return { annualValue, baseTax, rebate, surcharge, netAnnual, quarterly: netAnnual / 4 };
  }, [areaSqft, zoneRate, usage, rebatePct, surchargePct]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="pro-card space-y-4 p-5 lg:col-span-7">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Owner / Holding Name
            <input
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="Optional"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Property Usage
            <select
              value={usage}
              onChange={(e) => setUsage(e.target.value as 'residential' | 'commercial')}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="residential">Residential (1x)</option>
              <option value="commercial">Commercial / Shop (2x)</option>
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Built-up Area (Sq. Ft.)
            <input
              type="number"
              min={0}
              value={areaSqft}
              onChange={(e) => setAreaSqft(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Monthly Rate (₹/sqft)
            <input
              type="number"
              step="0.1"
              min={0}
              value={zoneRate}
              onChange={(e) => setZoneRate(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Early Payment Rebate (%)
            <input
              type="number"
              min={0}
              value={rebatePct}
              onChange={(e) => setRebatePct(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Water / Surcharge (%)
            <input
              type="number"
              min={0}
              value={surchargePct}
              onChange={(e) => setSurchargePct(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" />
          Print Tax Estimate
        </button>
      </div>

      <div className="pro-card space-y-3 p-5 lg:col-span-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Annual Property Tax Summary
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Annual Valuation</span>
            <span className="font-mono font-bold tabular-nums">{formatINR(res.annualValue, true)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Base Tax</span>
            <span className="font-mono tabular-nums">{formatINR(res.baseTax, true)}</span>
          </div>
          <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
            <span>Rebate</span>
            <span className="font-mono tabular-nums">-{formatINR(res.rebate, true)}</span>
          </div>
          <div className="flex justify-between text-amber-600 dark:text-amber-400">
            <span>Surcharge</span>
            <span className="font-mono tabular-nums">+{formatINR(res.surcharge, true)}</span>
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#06B6D4] to-[#0891B2] p-4 text-white">
          <p className="text-xs text-cyan-100">Net Annual Payable</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
            {formatINR(res.netAnnual, true)}
          </p>
          <p className="mt-1 text-xs text-cyan-100">
            Quarterly: {formatINR(res.quarterly, true)}
          </p>
        </div>
        <p className="text-[11px] text-slate-500">
          Estimate only. Verify exact unit area factor & slab with your local municipality.
        </p>
      </div>

      {/* Printable estimate */}
      <div className="print-only print-a4-sheet bg-white p-8 text-black">
        <h2 className="text-xl font-bold">Property Tax Estimate</h2>
        {owner && <p className="mt-1 text-sm">Owner / Holding: {owner}</p>}
        <p className="text-xs text-slate-600">
          Area: {areaSqft} sq.ft · Rate: ₹{zoneRate}/sqft · Usage: {usage}
        </p>
        <div className="mt-4 space-y-2 border-t border-slate-300 pt-4 font-mono text-sm">
          <div>Annual Valuation: {formatINR(res.annualValue, true)}</div>
          <div>Base Tax: {formatINR(res.baseTax, true)}</div>
          <div>Rebate: -{formatINR(res.rebate, true)}</div>
          <div>Surcharge: +{formatINR(res.surcharge, true)}</div>
          <div className="border-t border-slate-400 pt-2 text-base font-bold">
            Net Annual Tax: {formatINR(res.netAnnual, true)} (Quarterly: {formatINR(res.quarterly, true)})
          </div>
        </div>
      </div>
    </div>
  );
}
