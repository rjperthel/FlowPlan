// @ts-nocheck
import { useMemo, useState } from "react";

const RECIPES = [
  ["FRZ-HSB", "Honey Soy Beef Stir Fry with Noodles", "Beef", "Noodles", 3.035, 0.91, 750, 375],
  ["FRZ-SGB", "Sticky Ginger Beef with Rice Noodles", "Beef", "Noodles", 3.156, 0.809, 750, 375],
  ["FRZ-BLA", "Classic Beef Lasagne", "Beef", "Layered", 5.99, 1.497, 1067, 533],
  ["FRZ-CAJ", "Smoky Cajun Beef with Rice", "Beef", "Rice", 2.954, 1.012, 1021, 505],
  ["FRZ-MOB", "Slow-Cooked Moroccan Beef with Couscous", "Beef", "Couscous", 2.509, 1.093, 1021, 505],
  ["FRZ-BST", "Slow-Cooked Beef Stew with Rice", "Beef", "Rice", 4.531, 1.416, 1021, 505],
  ["FRZ-BCP", "Homestyle Cottage Pie", "Beef", "Potato/Pie", 5.036, 1.598, 1106, 554],
  ["FRZ-SBO", "Classic Spaghetti Bolognese with Cheese", "Beef", "Pasta", 6.21, 1.558, 1091, 545],
  ["FRZ-HSC", "Honey Soy Chicken Stir Fry with Noodles", "Chicken", "Noodles", 2.751, 0.971, 750, 375],
  ["FRZ-CLA", "Creamy Chicken Lasagne", "Chicken", "Layered", 3.985, 0.971, 1067, 369],
  ["FRZ-CPP", "Farmhouse Chicken Pot Pie", "Chicken", "Pot Pie", 4.552, 1.376, 906, 453],
  ["FRZ-BUT", "Mild Butter Chicken with Rice", "Chicken", "Rice", 6.553, 1.74, 1021, 505],
  ["FRZ-CAF", "Creamy Chicken Alfredo with Tagliatelle", "Chicken", "Pasta", 5.179, 1.396, 1021, 505],
  ["FRZ-LEM", "Lemon and Herb Chicken with Rice", "Chicken", "Rice", 5.158, 1.194, 1021, 505],
  ["FRZ-BBQ", "Sticky BBQ Chicken with Rice", "Chicken", "Rice", 3.803, 1.194, 1043, 516],
  ["FRZ-TGC", "Thai Green Chicken Curry with Rice", "Chicken", "Rice", 3.014, 0.769, 1021, 505],
  ["FRZ-MAC", "Three-Cheese Macaroni Crumbed Bake", "Veg", "Pasta/Bake", 2.61, 0.445, 851, 427],
  ["FRZ-VML", "Creamy Spinach and Mushroom Lasagne", "Veg", "Layered", 2.124, 0.101, 1067, 800],
  ["FRZ-KOR", "Creamy Vegetable Korma with Couscous", "Veg", "Couscous", 0.668, 0.061, 1043, 516],
  ["FRZ-MED", "Roasted Mediterranean Vegetable Bake with Pesto", "Veg", "Bake", 1.679, 0.182, 857, 429],
  ["FRZ-MCS", "Slow-Cooked Moroccan Chickpea Stew with Couscous", "Veg", "Couscous", 0.951, 0.04, 1043, 516],
  ["FRZ-DAH", "Lentil and Sweet Potato Dahl with Rice", "Veg", "Rice", 1.012, 0.04, 1021, 505],
  ["FRZ-SPC", "Mild Sweet Potato and Chickpea Curry with Rice", "Veg", "Rice", 0.931, 0.061, 1021, 505],
  ["FRZ-TRC", "Thai Red Vegetable Curry with Rice", "Veg", "Rice", 1.113, 0.081, 1021, 505],
].map((r) => {
  const [code, name, protein, side, smallPct, largePct, smallYield240, largeYield240] = r;
  const totalPct = (smallPct + largePct) / 100;
  const smallShare = smallPct / (smallPct + largePct);
  const largeShare = largePct / (smallPct + largePct);
  return { code, name, protein, side, smallPct: smallPct / 100, largePct: largePct / 100, totalPct, smallShare, largeShare, smallYield240, largeYield240 };
});

const PROTEIN_BY_DAY = ["Chicken", "Beef", "Chicken", "Beef", "Veg"];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const SIDE_ORDER = { Rice: 1, Couscous: 2, Noodles: 3, Pasta: 4, "Pasta/Bake": 4, Layered: 5, Bake: 5, "Pot Pie": 6, "Potato/Pie": 6 };

function fmt(n) { return Math.round(Number(n || 0)).toLocaleString("en-ZA"); }
function pct(n) { return `${(Number(n || 0) * 100).toFixed(2)}%`; }

function largestRemainder(items, slots) {
  if (!items.length || slots <= 0) return items.map(() => 0);
  const total = items.reduce((sum, item) => sum + item.totalPct, 0);
  const raw = items.map((item) => (item.totalPct / total) * slots);
  const base = raw.map(Math.floor);
  let remaining = slots - base.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, remainder: value - base[index], weight: items[index].totalPct }))
    .sort((a, b) => b.remainder - a.remainder || b.weight - a.weight);
  for (let i = 0; i < remaining; i += 1) base[order[i % order.length].index] += 1;
  return base;
}

function makeQueue(protein, slots) {
  const items = RECIPES
    .filter((r) => r.protein === protein)
    .sort((a, b) => (SIDE_ORDER[a.side] || 99) - (SIDE_ORDER[b.side] || 99) || b.totalPct - a.totalPct);
  const allocation = largestRemainder(items, Math.max(1, slots));
  const queue = [];
  items.forEach((recipe, index) => {
    for (let i = 0; i < allocation[index]; i += 1) queue.push(recipe);
  });
  return queue.length ? queue : items;
}

function buildPlan({ batchSize, workingDays, slotsPerDay, threshold, saturdayShifts, sundayShifts, saturdayProtein, sundayProtein }) {
  const proteinSlots = { Chicken: 0, Beef: 0, Veg: 0 };
  for (let day = 1; day <= 23; day += 1) proteinSlots[PROTEIN_BY_DAY[(day - 1) % 5]] += 4;
  proteinSlots[saturdayProtein] += saturdayShifts * slotsPerDay;
  proteinSlots[sundayProtein] += sundayShifts * slotsPerDay;

  const queues = {
    Chicken: makeQueue("Chicken", proteinSlots.Chicken),
    Beef: makeQueue("Beef", proteinSlots.Beef),
    Veg: makeQueue("Veg", proteinSlots.Veg),
  };
  const cursor = { Chicken: 0, Beef: 0, Veg: 0 };
  const nextRecipe = (protein) => {
    const queue = queues[protein] || queues.Chicken;
    const recipe = queue[cursor[protein] % queue.length];
    cursor[protein] += 1;
    return recipe;
  };

  const rows = [];
  for (let day = 1; day <= 23; day += 1) {
    const protein = PROTEIN_BY_DAY[(day - 1) % 5];
    const dayName = DAY_NAMES[(day - 1) % 5];
    const week = Math.floor((day - 1) / 5) + 1;
    for (let slot = 1; slot <= 4; slot += 1) {
      rows.push({
        id: `D${day}-B${slot}`,
        type: "Weekday",
        active: day <= workingDays && slot <= slotsPerDay,
        day,
        dayName,
        week,
        protein,
        slot,
        recipe: nextRecipe(protein),
      });
    }
  }

  for (let s = 1; s <= saturdayShifts; s += 1) {
    for (let slot = 1; slot <= slotsPerDay; slot += 1) {
      rows.push({ id: `SAT${s}-B${slot}`, type: "Saturday", active: true, day: `Saturday ${s}`, dayName: "Saturday", week: "Extra", protein: saturdayProtein, slot, recipe: nextRecipe(saturdayProtein) });
    }
  }
  for (let s = 1; s <= sundayShifts; s += 1) {
    for (let slot = 1; slot <= slotsPerDay; slot += 1) {
      rows.push({ id: `SUN${s}-B${slot}`, type: "Sunday", active: true, day: `Sunday ${s}`, dayName: "Sunday", week: "Extra", protein: sundayProtein, slot, recipe: nextRecipe(sundayProtein) });
    }
  }

  const activeRows = rows.filter((row) => row.active && row.recipe);
  const slotsByRecipe = {};
  activeRows.forEach((row) => { slotsByRecipe[row.recipe.code] = (slotsByRecipe[row.recipe.code] || 0) + 1; });

  const occurrence = {};
  const plannedRows = rows.map((row) => {
    if (!row.active || !row.recipe) return { ...row, mode: "Inactive", smallUnits: 0, largeUnits: 0, totalUnits: 0, desiredLarge: 0, shortLarge: 0 };
    const recipe = row.recipe;
    occurrence[recipe.code] = (occurrence[recipe.code] || 0) + 1;
    const occ = occurrence[recipe.code];
    const recipeSlots = slotsByRecipe[recipe.code] || 0;
    const fullSmall = Math.round((recipe.smallYield240 * batchSize) / 240);
    const fullLarge = Math.round((recipe.largeYield240 * batchSize) / 240);
    const desiredLarge = Math.round((recipe.largeShare / ((recipe.smallShare / fullSmall) + (recipe.largeShare / fullLarge))) * recipeSlots);
    const fullLargeSlots = Math.floor(desiredLarge / fullLarge);
    const remainderLarge = desiredLarge % fullLarge;
    const transitionLarge = remainderLarge >= threshold ? remainderLarge : 0;
    const smallOnlySlots = recipeSlots - fullLargeSlots - (transitionLarge > 0 ? 1 : 0);

    let mode = "Small only";
    let smallUnits = fullSmall;
    let largeUnits = 0;
    if (occ <= smallOnlySlots) {
      mode = "Small only";
    } else if (transitionLarge > 0 && occ === smallOnlySlots + 1) {
      mode = "Transition mixed";
      largeUnits = transitionLarge;
      smallUnits = Math.round(fullSmall * (1 - transitionLarge / fullLarge));
    } else {
      mode = "Large only";
      smallUnits = 0;
      largeUnits = fullLarge;
    }
    return { ...row, occurrence: occ, recipeSlots, mode, smallUnits, largeUnits, totalUnits: smallUnits + largeUnits, desiredLarge };
  });

  const summary = RECIPES.map((recipe) => {
    const recipeRows = plannedRows.filter((row) => row.active && row.recipe?.code === recipe.code);
    const smallUnits = recipeRows.reduce((sum, row) => sum + row.smallUnits, 0);
    const largeUnits = recipeRows.reduce((sum, row) => sum + row.largeUnits, 0);
    const totalUnits = smallUnits + largeUnits;
    const desiredLarge = recipeRows.length ? recipeRows[0].desiredLarge : 0;
    const shortLarge = Math.max(0, desiredLarge - largeUnits);
    return { recipe, slots: recipeRows.length, smallUnits, largeUnits, totalUnits, desiredLarge, shortLarge };
  });

  const totalUnits = summary.reduce((sum, r) => sum + r.totalUnits, 0);
  const totalSmall = summary.reduce((sum, r) => sum + r.smallUnits, 0);
  const totalLarge = summary.reduce((sum, r) => sum + r.largeUnits, 0);
  const totalShortLarge = summary.reduce((sum, r) => sum + r.shortLarge, 0);
  const activeSlotCount = activeRows.length;

  const summaryWithPct = summary.map((row) => ({
    ...row,
    producedPct: totalUnits ? row.totalUnits / totalUnits : 0,
    variance: totalUnits ? row.totalUnits / totalUnits - row.recipe.totalPct : 0,
  }));

  const audit = [
    { label: "SKU totals reconcile", ok: summary.every((r) => r.totalUnits === r.smallUnits + r.largeUnits), detail: "Total = small + large for every recipe" },
    { label: "Active slots reconcile", ok: activeSlotCount === workingDays * slotsPerDay + (saturdayShifts + sundayShifts) * slotsPerDay, detail: `${activeSlotCount} active slots` },
    { label: "Large shortages non-negative", ok: summary.every((r) => r.shortLarge >= 0), detail: `${fmt(totalShortLarge)} short large units` },
  ];

  return { rows: plannedRows, summary: summaryWithPct, totalUnits, totalSmall, totalLarge, totalShortLarge, activeSlotCount, audit };
}

function Card({ children, className = "" }) { return <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>; }
function Badge({ children, tone = "slate" }) {
  const tones = { slate: "bg-slate-100 text-slate-700", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-800", purple: "bg-purple-100 text-purple-800", red: "bg-red-100 text-red-800", blue: "bg-blue-100 text-blue-800" };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}
function NumberInput({ value, setValue, min, max }) {
  return <input className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" type="number" value={value} min={min} max={max} onChange={(e) => setValue(Math.max(min, Math.min(max, Number(e.target.value))))} />;
}
function SelectInput({ value, setValue, options }) {
  return <select className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={value} onChange={(e) => setValue(e.target.value)}>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
}
function Kpi({ label, value, sub }) { return <Card className="p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p>{sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}</Card>; }
function SlotCard({ row }) {
  const tone = row.mode === "Large only" ? "purple" : row.mode === "Transition mixed" ? "amber" : row.mode === "Small only" ? "green" : "slate";
  return <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
    <div className="flex items-start justify-between gap-2">
      <div><p className="text-xs font-semibold text-slate-500">B{row.slot} · {row.recipe?.code}</p><p className="mt-1 text-sm font-semibold text-slate-900">{row.recipe?.name}</p></div>
      <Badge tone={tone}>{row.mode}</Badge>
    </div>
    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
      <div className="rounded-lg bg-white p-2"><span className="text-slate-500">Small</span><br /><b>{fmt(row.smallUnits)}</b></div>
      <div className="rounded-lg bg-white p-2"><span className="text-slate-500">Large</span><br /><b>{fmt(row.largeUnits)}</b></div>
    </div>
  </div>;
}

export default function App() {
  const [batchSize, setBatchSize] = useState(120);
  const [workingDays, setWorkingDays] = useState(20);
  const [slotsPerDay, setSlotsPerDay] = useState(4);
  const [threshold, setThreshold] = useState(50);
  const [saturdayShifts, setSaturdayShifts] = useState(0);
  const [sundayShifts, setSundayShifts] = useState(0);
  const [saturdayProtein, setSaturdayProtein] = useState("Chicken");
  const [sundayProtein, setSundayProtein] = useState("Chicken");
  const [tab, setTab] = useState("calendar");
  const [filter, setFilter] = useState("All");

  const plan = useMemo(() => buildPlan({ batchSize, workingDays, slotsPerDay, threshold, saturdayShifts, sundayShifts, saturdayProtein, sundayProtein }), [batchSize, workingDays, slotsPerDay, threshold, saturdayShifts, sundayShifts, saturdayProtein, sundayProtein]);
  const weeks = Array.from({ length: Math.ceil(workingDays / 5) }, (_, i) => i + 1);
  const summaryRows = plan.summary.filter((row) => filter === "All" || row.recipe.protein === filter);
  const shortLargeRows = plan.summary.filter((row) => row.shortLarge > 0).sort((a, b) => b.shortLarge - a.shortLarge);

  return <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Forever Fresh Production Planner</h1>
        <p className="mt-1 text-slate-600">Web app prototype for batch-slot planning, calendar visibility, short-large backlog control, and mix benchmarking.</p>
      </div>

      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-4 lg:grid-cols-8">
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Batch size</span><SelectInput value={String(batchSize)} setValue={(v) => setBatchSize(Number(v))} options={["80", "120", "160", "200", "240"]} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Weekday days</span><NumberInput value={workingDays} setValue={setWorkingDays} min={1} max={23} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Slots/day</span><NumberInput value={slotsPerDay} setValue={setSlotsPerDay} min={1} max={4} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Large threshold</span><NumberInput value={threshold} setValue={setThreshold} min={0} max={1000} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Saturday shifts</span><NumberInput value={saturdayShifts} setValue={setSaturdayShifts} min={0} max={8} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Saturday protein</span><SelectInput value={saturdayProtein} setValue={setSaturdayProtein} options={["Chicken", "Beef", "Veg"]} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Sunday shifts</span><NumberInput value={sundayShifts} setValue={setSundayShifts} min={0} max={8} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-500">Sunday protein</span><SelectInput value={sundayProtein} setValue={setSundayProtein} options={["Chicken", "Beef", "Veg"]} /></label>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-5">
        <Kpi label="Total units" value={fmt(plan.totalUnits)} sub={`${fmt(plan.activeSlotCount)} active slots`} />
        <Kpi label="Small mix" value={pct(plan.totalUnits ? plan.totalSmall / plan.totalUnits : 0)} sub={`${fmt(plan.totalSmall)} units`} />
        <Kpi label="Large mix" value={pct(plan.totalUnits ? plan.totalLarge / plan.totalUnits : 0)} sub={`${fmt(plan.totalLarge)} units`} />
        <Kpi label="Short large" value={fmt(plan.totalShortLarge)} sub="Feeds backlog control" />
        <Kpi label="Audit" value={plan.audit.every((a) => a.ok) ? "PASS" : "FAIL"} sub={`${plan.audit.length} checks`} />
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-2xl bg-white p-2 shadow-sm">
        {["calendar", "summary", "backlog", "audit"].map((name) => <button key={name} onClick={() => setTab(name)} className={`rounded-xl px-4 py-2 text-sm font-semibold capitalize ${tab === name ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>{name}</button>)}
      </div>

      {tab === "calendar" && <div className="space-y-4">
        {weeks.map((week) => <div key={week} className="grid gap-4 lg:grid-cols-5">
          {DAY_NAMES.map((dayName, index) => {
            const day = (week - 1) * 5 + index + 1;
            if (day > workingDays) return null;
            const dayRows = plan.rows.filter((row) => row.type === "Weekday" && row.day === day && row.active);
            return <Card key={day} className="p-4">
              <div className="mb-3 flex items-center justify-between"><div><p className="text-xs text-slate-500">Day {day}</p><h3 className="font-bold">{dayName}</h3></div><Badge tone="blue">{PROTEIN_BY_DAY[index]}</Badge></div>
              <div className="space-y-3">{dayRows.map((row) => <SlotCard key={row.id} row={row} />)}</div>
            </Card>;
          })}
        </div>)}
        {(saturdayShifts > 0 || sundayShifts > 0) && <Card className="p-4"><h2 className="mb-4 text-xl font-bold">Weekend shifts</h2><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{plan.rows.filter((row) => row.type !== "Weekday" && row.active).map((row) => <SlotCard key={row.id} row={row} />)}</div></Card>}
      </div>}

      {tab === "summary" && <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b p-4"><h2 className="text-xl font-bold">Production Summary</h2><SelectInput value={filter} setValue={setFilter} options={["All", "Chicken", "Beef", "Veg"]} /></div>
        <div className="max-h-[680px] overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">SKU</th><th className="p-3">Protein</th><th className="p-3">Slots</th><th className="p-3">Small</th><th className="p-3">Large</th><th className="p-3">Total</th><th className="p-3">Produced %</th><th className="p-3">Hist %</th><th className="p-3">Delta</th><th className="p-3">Short large</th></tr></thead><tbody>{summaryRows.map((row) => <tr key={row.recipe.code} className="border-t"><td className="p-3"><b>{row.recipe.code}</b><br /><span className="text-slate-500">{row.recipe.name}</span></td><td className="p-3">{row.recipe.protein}</td><td className="p-3">{row.slots}</td><td className="p-3">{fmt(row.smallUnits)}</td><td className="p-3">{fmt(row.largeUnits)}</td><td className="p-3">{fmt(row.totalUnits)}</td><td className="p-3">{pct(row.producedPct)}</td><td className="p-3">{pct(row.recipe.totalPct)}</td><td className={`p-3 ${Math.abs(row.variance) > 0.01 ? "font-bold text-amber-700" : "text-slate-600"}`}>{pct(row.variance)}</td><td className="p-3">{fmt(row.shortLarge)}</td></tr>)}</tbody></table></div>
      </Card>}

      {tab === "backlog" && <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{shortLargeRows.map((row) => <Card key={row.recipe.code} className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-bold">{row.recipe.code}</p><p className="text-sm text-slate-500">{row.recipe.name}</p></div><Badge tone={row.shortLarge >= threshold ? "red" : "amber"}>{row.shortLarge >= threshold ? "Run" : "Defer"}</Badge></div><div className="mt-4 grid grid-cols-3 gap-2 text-sm"><div className="rounded-xl bg-slate-50 p-3"><span className="text-slate-500">Desired</span><br /><b>{fmt(row.desiredLarge)}</b></div><div className="rounded-xl bg-slate-50 p-3"><span className="text-slate-500">Produced</span><br /><b>{fmt(row.largeUnits)}</b></div><div className="rounded-xl bg-slate-50 p-3"><span className="text-slate-500">Short</span><br /><b>{fmt(row.shortLarge)}</b></div></div></Card>)}</div>}

      {tab === "audit" && <div className="grid gap-4 md:grid-cols-3">{plan.audit.map((item) => <Card key={item.label} className="p-4"><div className="flex items-start gap-3"><Badge tone={item.ok ? "green" : "red"}>{item.ok ? "PASS" : "FAIL"}</Badge><div><p className="font-bold">{item.label}</p><p className="mt-1 text-sm text-slate-500">{item.detail}</p></div></div></Card>)}</div>}
    </div>
  </div>;
}
