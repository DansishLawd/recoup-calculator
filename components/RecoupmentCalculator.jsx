"use client";
import React, { useMemo, useState } from "react";
import { Download, Info, Settings } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  CartesianGrid,
} from "recharts";

const fmtMoney = (n) => {
  if (!isFinite(n)) return "$0";
  if (Math.abs(n) < 1000) return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  if (Math.abs(n) < 1_000_000) return (n / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) + "k";
  return (n / 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 2 }) + "M";
};
const fmtNum = (n) => n?.toLocaleString(undefined, { maximumFractionDigits: 0 }) ?? "0";
const clampPct = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const toRate = (pct) => clampPct(pct) / 100;

function Section({ title, children, right }) {
  return (
    <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-zinc-100 text-lg font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </div>
  );
}

function LabeledInput({ label, value, onChange, step = "any", min, max, type = "number", suffix, hint }) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center gap-2 text-sm text-zinc-300">
        <span>{label}</span>
        {hint && <span title={hint} className="inline-flex items-center text-zinc-400"><Info size={14} /></span>}
      </div>
      <div className="relative">
        <input
          type={type}
          value={value}
          step={step}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-600"
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm">{suffix}</span>}
      </div>
    </label>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-4">
      <div className="text-xs uppercase tracking-wide text-zinc-400">{label}</div>
      <div className="text-2xl font-semibold text-zinc-100 mt-1">{value}</div>
      {sub && <div className="text-xs text-zinc-400 mt-1">{sub}</div>}
    </div>
  );
}

export default function RecoupmentCalculator() {
  const [proMode, setProMode] = useState(false);

  const [perStreamNet, setPerStreamNet] = useState(0.0035);
  const [streams, setStreams] = useState(1000000);
  const [otherIncome, setOtherIncome] = useState(0);
  const [distPct, setDistPct] = useState(15);
  const [budget, setBudget] = useState(1500);
  const [advance, setAdvance] = useState(0);
  const [artistPct, setArtistPct] = useState(50);

  const [producerPct, setProducerPct] = useState(0);
  const [producerOffTop, setProducerOffTop] = useState(true);

  const rates = {
    dist: toRate(distPct),
    artist: toRate(artistPct),
    label: 1 - toRate(artistPct),
    producer: toRate(producerPct),
  };

  const recoupBalance = Math.max(0, Number(budget) + Number(advance));

  const gross = Number(streams) * Number(perStreamNet) + Number(otherIncome);
  const distFee = gross * rates.dist;
  const afterDist = gross - distFee;

  const producerOffTopAmt = producerOffTop ? afterDist * rates.producer : 0;
  const baseForLabel = Math.max(0, afterDist - producerOffTopAmt);

  const recoupApplied = Math.min(baseForLabel, recoupBalance);
  const postRecoupPool = Math.max(0, baseForLabel - recoupApplied);

  const labelShare = postRecoupPool * rates.label;
  const artistShare = postRecoupPool * rates.artist;

  const labelPayout = recoupApplied + labelShare;
  const artistPayout = artistShare;
  const producerPayout = producerOffTopAmt + (!producerOffTop ? labelShare * rates.producer : 0);

  const effectiveStreamDollarForRecoup = Number(perStreamNet) * (1 - rates.dist) * (producerOffTop ? (1 - rates.producer) : 1);
  const breakEvenStreams = effectiveStreamDollarForRecoup > 0 ? Math.ceil(recoupBalance / effectiveStreamDollarForRecoup) : Infinity;

  const sliderMax = Number.isFinite(breakEvenStreams) ? Math.max(10_000_000, Math.ceil(breakEvenStreams * 2)) : 10_000_000;

  const scenarioStreams = [500_000, 1_000_000, 5_000_000];
  const scenarioCalc = (s) => {
    const g = s * Number(perStreamNet) + Number(otherIncome);
    const df = g * rates.dist;
    const ad = g - df;
    const pot = producerOffTop ? ad - ad * rates.producer : ad;
    const rec = Math.min(pot, recoupBalance);
    const post = Math.max(0, pot - rec);
    const lShare = post * rates.label;
    const aShare = post * rates.artist;
    const pShare = producerOffTop ? ad * rates.producer : lShare * rates.producer;
    return { s, g, df, rec, post, l: rec + lShare, a: aShare, p: pShare };
  };

  const chartData = useMemo(() => {
    const cur = { label: "Current", labelPayout, artistPayout, producerPayout };
    const be = scenarioCalc(breakEvenStreams === Infinity ? 0 : breakEvenStreams);
    const beRow = { label: "Break-even", labelPayout: be.l, artistPayout: be.a, producerPayout: be.p };
    return [beRow, cur];
  }, [labelPayout, artistPayout, producerPayout, breakEvenStreams]);

  const onExport = () => window.print();

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Recoupment + Split Waterfall</h1>
            <p className="text-zinc-400 text-sm mt-1">
              Simple Mode for artists. Pro Mode for deal tweaks. Transparent payouts, real break-even.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setProMode((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 border ${
                proMode ? "border-emerald-600 bg-emerald-600/10" : "border-zinc-700 bg-zinc-900"
              }`}
              title="Toggle Pro features (producer cut, off-top, etc.)"
            >
              <Settings size={16} /> {proMode ? "Pro Mode" : "Simple Mode"}
            </button>
            <button
              onClick={onExport}
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-zinc-700 bg-zinc-900"
              title="Export a one-page PDF via your browser's Print dialog"
            >
              <Download size={16} /> Export PDF
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <Section title="Money coming in">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LabeledInput label="Money per play" hint="About how much lands per stream after platforms take their cut (e.g., $0.0035)." value={perStreamNet} onChange={(v) => setPerStreamNet(Number(v))} step="0.0001" min={0} suffix="$ / stream" />
                <LabeledInput label="Other money" hint="YouTube/UGC, SoundExchange (master), sync fees, etc." value={otherIncome} onChange={(v) => setOtherIncome(Number(v))} step="0.01" min={0} suffix="$" />
                <div className="md:col-span-2">
                  <label className="block space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-zinc-300">
                        <span>Streams</span>
                        <span title="Total plays we're estimating" className="text-zinc-400"><Info size={14} /></span>
                      </div>
                      <span className="text-sm text-zinc-300 font-medium">{fmtNum(streams)}</span>
                    </div>
                    <input type="range" min={0} max={sliderMax} step={1000} value={streams} onChange={(e) => setStreams(Number(e.target.value))} className="w-full accent-emerald-500" />
                  </label>
                </div>
              </div>
            </Section>

            <Section title="Fees & costs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LabeledInput label="Distributor fee" hint="The distro's % before anyone else (e.g., 15%)." value={distPct} onChange={(v) => setDistPct(Number(v))} step="0.1" min={0} max={100} suffix="%" />
                <LabeledInput label="Our budget" hint="Promo spend we recoup first (ads, artwork, mix/master, video, PR)." value={budget} onChange={(v) => setBudget(Number(v))} step="1" min={0} suffix="$" />
                <LabeledInput label="Advance (if any)" hint="Upfront cash to artist; also recouped first." value={advance} onChange={(v) => setAdvance(Number(v))} step="1" min={0} suffix="$" />
                <LabeledInput label="Artist % after recoup" hint="Artist's share of profits once recoup is complete." value={artistPct} onChange={(v) => setArtistPct(Number(v))} step="0.5" min={0} max={100} suffix="%" />
              </div>

              {proMode && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <LabeledInput label="Producer cut" hint="Optional % of master to producer." value={producerPct} onChange={(v) => setProducerPct(Number(v))} step="0.5" min={0} max={100} suffix="%" />
                  <label className="flex items-center gap-2 text-sm text-zinc-300">
                    <input type="checkbox" checked={producerOffTop} onChange={(e) => setProducerOffTop(e.target.checked)} className="accent-emerald-500" />
                    Pay producer off-top (before recoup/splits)
                  </label>
                </div>
              )}
            </Section>
          </div>

          <div className="space-y-6">
            <Section title="Key results" right={<div className="text-xs text-zinc-400">Simple terms + transparent math</div>}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Stat label="Break-even streams" value={Number.isFinite(breakEvenStreams) ? fmtNum(breakEvenStreams) : "N/A"} sub="When budget/advance is repaid" />
                <Stat label="Artist at current" value={fmtMoney(artistPayout)} sub={`${fmtNum(streams)} streams`} />
                <Stat label="Label at current" value={fmtMoney(labelPayout)} sub={`${fmtNum(streams)} streams`} />
                <Stat label="Recoup balance" value={fmtMoney(recoupBalance)} sub="Budget + advance" />
              </div>

              <div className="mt-6 h-64 bg-zinc-900/30 border border-zinc-800 rounded-2xl p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeOpacity={0.1} />
                    <XAxis dataKey="label" tick={{ fill: "#a1a1aa" }} />
                    <YAxis tick={{ fill: "#a1a1aa" }} />
                    <RechartsTooltip formatter={(v) => fmtMoney(Number(v))} contentStyle={{ background: "#0a0a0a", border: "1px solid #27272a", borderRadius: 12, color: "#e4e4e7" }} />
                    <Legend />
                    <Bar dataKey="labelPayout" name="Label payout" stackId="a" />
                    <Bar dataKey="artistPayout" name="Artist payout" stackId="a" />
                    <Bar dataKey="producerPayout" name="Producer" stackId="a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Section>

            <Section title="Scenario cards" right={<div className="text-xs text-zinc-400">Quick what-ifs</div>}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {scenarioStreams.map((s) => {
                  const r = scenarioCalc(s);
                  return (
                    <div key={s} className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-4">
                      <div className="text-xs uppercase tracking-wide text-zinc-400">{fmtNum(s)} streams</div>
                      <div className="mt-2 space-y-1 text-sm">
                        <div className="flex justify-between"><span>Artist</span><span className="font-semibold">{fmtMoney(r.a)}</span></div>
                        <div className="flex justify-between"><span>Label</span><span className="font-semibold">{fmtMoney(r.l)}</span></div>
                        <div className="flex justify-between"><span>Producer</span><span className="font-semibold">{fmtMoney(r.p)}</span></div>
                        <div className="flex justify-between text-zinc-400"><span>Recoup applied</span><span>{fmtMoney(r.rec)}</span></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>

            <Section title="Plain-English explainer">
              <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300">
                <li><strong>Money per play</strong>: about how much we get per stream after Spotify/Apple.</li>
                <li><strong>Distributor fee</strong>: their % off the top before anyone else.</li>
                <li><strong>Our budget</strong> and <strong>Advance</strong>: recouped first from the music money, not from your pocket.</li>
                <li>After recoup, we split profits: edit the Artist % above to match our deal.</li>
                <li>Optional: <strong>Producer cut</strong> as a % either off-top or from label share.</li>
              </ul>
            </Section>
          </div>
        </div>

        <footer className="mt-10 text-xs text-zinc-500">
          Built for transparent conversations: set expectations, price budgets, and know the break-even.
        </footer>
      </div>
    </div>
  );
}
