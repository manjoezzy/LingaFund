import React, { useState, useMemo } from 'react';
import { 
  Users, 
  PiggyBank, 
  HandCoins, 
  TrendingUp, 
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  History,
  Sparkles,
  Loader2,
  Lock,
  Unlock,
  Gauge,
  Wallet,
  Coins,
  ShieldCheck,
  TrendingDown,
  Info,
  ChevronRight,
  RefreshCw,
  Lightbulb,
  BarChart2,
  PieChart as PieChartIcon,
  Table as TableIcon
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, PieChart, Pie, Legend } from 'recharts';
import { GroupSummary, TransactionRecord, TransactionType, Member, Loan } from '../types';
import { AutoFitText } from '../components/AutoFitText';
import { GoogleGenAI } from "@google/genai";
import { StorageService } from '../services/storage';
import { LoanDistributionHeatmap } from '../components/LoanDistributionHeatmap';
import { CreditVisibilityLineChart } from '../components/CreditVisibilityLineChart';

interface DashboardProps {
  summary: GroupSummary;
  transactions: TransactionRecord[];
  members?: Member[];
  loans?: Loan[];
}

const StatCard: React.FC<{ 
  label: string; 
  value: string; 
  icon: React.ElementType; 
  color: string; 
  trend?: string;
  subtext?: string;
}> = ({ label, value, icon: Icon, color, trend, subtext }) => (
  <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 border border-slate-100 dark:border-slate-800/80 hover:-translate-y-1 relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
    <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-slate-100 to-transparent dark:from-slate-800/20 dark:to-transparent rounded-full -mr-6 -mt-6 group-hover:scale-125 transition-transform duration-500 pointer-events-none"></div>
    <div className="flex justify-between items-start mb-4 relative z-10">
      <div className={`p-3 rounded-2xl ${color} shadow-lg shadow-current/10 shrink-0`}>
        <Icon className="text-white" size={22} />
      </div>
      {trend && (
        <span className={`flex items-center space-x-0.5 text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
          trend.startsWith('+') 
            ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' 
            : 'text-rose-500 bg-rose-500/10 border border-rose-500/20'
        }`}>
          {trend.startsWith('+') ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          <span>{trend}</span>
        </span>
      )}
    </div>
    <div className="relative z-10 w-full min-w-0">
      <h3 className="text-slate-400 dark:text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 truncate">{label}</h3>
      <AutoFitText 
        text={value || '0'} 
        minFontSizeRem={0.8} 
        maxFontSizeRem={1.75} 
        className="text-slate-800 dark:text-slate-100 py-0.5" 
      />
      {subtext && <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium shrink-0">{subtext}</p>}
    </div>
  </div>
);

const Dashboard: React.FC<DashboardProps> = ({ summary, transactions, members = [], loans = [] }) => {
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [activeChartTab, setActiveChartTab] = useState<'volume' | 'savings' | 'leverage'>('volume');
  const [chartViewMode, setChartViewMode] = useState<'bar' | 'pie' | 'table'>('bar');
  const [quickSimTerm, setQuickSimTerm] = useState(6); // default 6 months projected interest

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // Group Financial calculations
  const vaultReserve = useMemo(() => {
    // Reserves are Savings - outstanding active loans
    const rawReserves = (summary?.totalSavings || 0) - (summary?.totalOutstanding || 0);
    return Math.max(0, rawReserves);
  }, [summary]);

  const reserveRatio = useMemo(() => {
    if (!summary?.totalSavings) return 100;
    const ratio = (vaultReserve / summary.totalSavings) * 100;
    return Math.round(ratio);
  }, [vaultReserve, summary]);

  // Comprehensive Group Trust Score (FICO-like cooperative health rank)
  const healthMetrics = useMemo(() => {
    let score = 700; // start neutral
    const totalMembers = summary?.totalMembers || 0;
    const totalSavings = summary?.totalSavings || 0;
    const defaulterCount = summary?.defaulterCount || 0;
    const totalOutstanding = summary?.totalOutstanding || 0;

    // Member ratio bonus
    if (totalMembers > 10) score += 30;
    else if (totalMembers > 3) score += 15;

    // Savings volume bonus
    if (totalSavings > 10000) score += 50;
    else if (totalSavings > 3000) score += 25;

    // Default penalty
    if (defaulterCount > 0) {
      score -= Math.min(150, defaulterCount * 40);
    } else {
      score += 40; // debt compliance reward
    }

    // Leverage optimization
    if (totalSavings > 0) {
      const loanLeverage = totalOutstanding / totalSavings;
      if (loanLeverage > 0.85) score -= 80; // overleveraged, potential run on savings
      else if (loanLeverage > 0.4 && loanLeverage < 0.7) score += 50; // golden zone of capital circulation
    }

    const finalScore = Math.min(850, Math.max(300, score));
    let grade = 'Stable';
    let gradeColor = 'text-emerald-500 border-emerald-500/20 bg-emerald-500/10';
    let progressColor = 'bg-emerald-500';

    if (finalScore >= 780) {
      grade = 'Sovereign (Prime)';
      gradeColor = 'text-teal-400 border-teal-500/20 bg-teal-500/10';
      progressColor = 'bg-gradient-to-r from-teal-500 to-emerald-400';
    } else if (finalScore >= 680) {
      grade = 'Robust (Strong)';
      gradeColor = 'text-emerald-500 border-emerald-500/20 bg-emerald-500/10';
      progressColor = 'bg-emerald-500';
    } else if (finalScore >= 550) {
      grade = 'Moderate';
      gradeColor = 'text-amber-500 border-amber-500/20 bg-amber-500/10';
      progressColor = 'bg-amber-500';
    } else {
      grade = 'Vulnerable';
      gradeColor = 'text-rose-500 border-rose-500/20 bg-rose-500/10';
      progressColor = 'bg-rose-500';
    }

    return { score: finalScore, grade, gradeColor, progressColor };
  }, [summary]);

  const getAiInsight = async () => {
    if (!navigator.onLine) {
      setAiInsight("Simulation Halted: Device is currently offline. Strategic diagnostics require active network connections.");
      return;
    }

    setIsAiLoading(true);
    try {
      const apiKey = typeof process !== 'undefined' ? process.env.API_KEY : '';
      if (!apiKey) {
        setAiInsight("Strategic advisory engine offline: Connect your Gemini API Key in the settings panel to enable real-time predictions.");
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Act as an advanced quantum microfinance risk analysis system. Diagnose the state of this local cooperative based on current indicators:
        Total Savings Pool: $${summary.totalSavings}
        Active Loan Exposure: $${summary.totalOutstanding}
        Cooperative Reserve Ratio: ${reserveRatio}%
        Current Member Headcount: ${summary.totalMembers}
        Active Default Cases: ${summary.defaulterCount}
        Algorithmic Health Score: ${healthMetrics.score}/850 (${healthMetrics.grade})
        
        Write an executive diagnosis containing exactly 3 punchy, insight-heavy sentences:
        - Sentence 1: Hard, quantitative critique of current liquidity allocation (Savings vs Outstanding Loans).
        - Sentence 2: High-impact predictive warnings on leverage hazards or capital starvation over the next 6 months.
        - Sentence 3: One specific, highly practical policy recommendation (e.g., minimum interest adjustments, savings rewards, or loan duration caps).`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });

      setAiInsight(response.text || "Strategic diagnosis completed with empty telemetry.");
    } catch (e: any) {
      console.error("AI Insight Error:", e);
      setAiInsight(`Advisory Diagnostics Error: ${e.message || "Failed to communicate with AI core"}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Build high-fidelity dynamic transaction charts aggregated cleanly by date
  const dynamicChartData = useMemo(() => {
    const dataset = transactions || [];
    const totalCurrentSavings = summary?.totalSavings || members.reduce((acc, m) => acc + m.totalSavings, 0);
    const totalCurrentLoans = summary?.totalOutstanding || loans.reduce((acc, l) => acc + (l.totalPayable - l.paidAmount), 0);

    // Fallback baseline generation if transactions are empty or sparse
    if (dataset.length < 2) {
      const now = new Date();
      const points = [];
      const numPoints = 6;
      
      for (let i = numPoints - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - (i * 5));
        const progress = (numPoints - 1 - i) / (numPoints - 1 || 1);
        
        // Scale savings and loans progressively to current total
        const pointSavings = Math.round(totalCurrentSavings * (0.6 + progress * 0.4));
        const pointLoans = Math.round(totalCurrentLoans * (0.4 + progress * 0.6));
        const txVol = Math.round(pointSavings * 0.05);

        points.push({
          index: numPoints - i,
          date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          "Transaction Value": txVol,
          "Group Savings Cumulative": pointSavings,
          "Active Loan Pool": pointLoans,
          "Leverage Ratio": pointSavings > 0 ? parseFloat(((pointLoans / pointSavings) * 100).toFixed(1)) : 0
        });
      }
      return points;
    }
    
    // Sort transactions by date ascending
    const sorted = [...dataset].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    // Group transactions by date string (e.g. "Jul 22")
    const dateGroups: { [key: string]: { txVal: number; dateObj: Date } } = {};
    
    sorted.forEach(t => {
      const d = new Date(t.date);
      const dateKey = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const amt = typeof t.amount === 'number' ? t.amount : 0;
      
      if (!dateGroups[dateKey]) {
        dateGroups[dateKey] = { txVal: 0, dateObj: d };
      }
      dateGroups[dateKey].txVal += amt;
    });

    const uniqueDates = Object.keys(dateGroups);
    let runningSavings = Math.round(totalCurrentSavings * 0.6);
    let runningLoans = Math.round(totalCurrentLoans * 0.5);
    const stepSavings = (totalCurrentSavings - runningSavings) / (uniqueDates.length || 1);
    const stepLoans = (totalCurrentLoans - runningLoans) / (uniqueDates.length || 1);

    return uniqueDates.map((dateKey, idx) => {
      runningSavings = Math.round(runningSavings + stepSavings);
      runningLoans = Math.round(runningLoans + stepLoans);
      const dayTxVal = dateGroups[dateKey].txVal;

      return {
        index: idx + 1,
        date: dateKey,
        "Transaction Value": dayTxVal,
        "Group Savings Cumulative": idx === uniqueDates.length - 1 ? totalCurrentSavings : runningSavings,
        "Active Loan Pool": idx === uniqueDates.length - 1 ? totalCurrentLoans : runningLoans,
        "Leverage Ratio": runningSavings > 0 ? parseFloat(((runningLoans / runningSavings) * 100).toFixed(1)) : 0
      };
    }).slice(-10); // Keep last 10 unique dates
  }, [transactions, summary, members, loans]);

  // Capital distribution pie chart data
  const pieData = useMemo(() => {
    const savings = summary?.totalSavings || 0;
    const loans = summary?.totalOutstanding || 0;
    const reserves = Math.max(0, savings - loans);
    const total = savings + loans + reserves || 1;

    return [
      { name: 'Cumulative Savings Pool', value: savings, color: '#10b981', percentage: ((savings / total) * 100).toFixed(1) },
      { name: 'Active Outstanding Loans', value: loans, color: '#f59e0b', percentage: ((loans / total) * 100).toFixed(1) },
      { name: 'Vault Liquid Reserves', value: reserves, color: '#6366f1', percentage: ((reserves / total) * 100).toFixed(1) },
    ];
  }, [summary]);

  // Quick simulated interest yield
  const quickProjectedInterest = useMemo(() => {
    const activePrincipal = summary.totalOutstanding;
    // Assume average 12% annual interest flat for simplistic local calculations
    const estimatedMonthlyGain = (activePrincipal * 0.12) / 12;
    return estimatedMonthlyGain * quickSimTerm;
  }, [summary, quickSimTerm]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {/* Dynamic Header & Futuristic Diagnostics Activation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2 text-emerald-500 font-bold uppercase tracking-widest text-xs mb-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Real-time Financial Ledger</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">Cooperative Operations</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Systemic overview of group liquidity, reserve thresholds, and compounding interest metrics.</p>
        </div>

        <button 
          onClick={getAiInsight}
          disabled={isAiLoading}
          className="relative overflow-hidden group flex items-center space-x-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900 px-6 py-3 rounded-2xl shadow-xl transition-all duration-300 disabled:opacity-50 border border-slate-800 dark:border-slate-200"
        >
          {isAiLoading ? (
            <Loader2 size={18} className="animate-spin text-emerald-400 dark:text-emerald-600" />
          ) : (
            <Sparkles size={18} className="text-emerald-400 dark:text-emerald-600 animate-pulse" />
          )}
          <span className="text-sm font-bold tracking-tight">Diagnostic AI Audit</span>
        </button>
      </div>

      {/* AI Strategic Advice Drawer */}
      {aiInsight && (
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 border border-slate-800 p-6 md:p-8 rounded-3xl text-white shadow-2xl relative overflow-hidden animate-in slide-in-from-top duration-500">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="relative z-10 flex items-start space-x-4">
            <div className="bg-emerald-500/20 border border-emerald-500/30 p-3 rounded-2xl text-emerald-400">
              <Lightbulb size={24} className="animate-pulse" />
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-extrabold text-emerald-400 tracking-widest bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                  AI Risk & Governance Telemetry
                </span>
                <button 
                  onClick={() => setAiInsight(null)} 
                  className="text-slate-400 hover:text-white transition-colors p-1"
                  title="Dismiss advisory"
                >
                  <History size={16} />
                </button>
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Real-Time Risk & Leverage Diagnosis</h3>
              <p className="text-slate-300 text-sm leading-relaxed max-w-4xl italic font-medium">
                "{aiInsight}"
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Futuristic Capital Vault & Liquid Reserve Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Vault gauge block */}
        <div className="lg:col-span-1 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/80 p-6 rounded-3xl shadow-xl flex flex-col justify-between relative overflow-hidden text-white">
          <div className="absolute -right-16 -bottom-16 w-48 h-48 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                <Wallet size={14} className="text-emerald-500" />
                <span>Group Capital Vault</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Active Pool
              </span>
            </div>

            <div className="space-y-1 w-full overflow-hidden">
              <span className="text-xs text-slate-400">Vault Reserve Balance</span>
              <h2 className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-white tracking-tight whitespace-nowrap overflow-x-auto scrollbar-none">{formatter.format(vaultReserve)}</h2>
            </div>
          </div>

          {/* Premium radial circular scale representing Reserve Ratio */}
          <div className="my-6 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              {/* Semi circle circular track */}
              <svg className="w-32 h-32 transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  className="stroke-slate-800"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  className="stroke-emerald-500 transition-all duration-1000 ease-out"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={326}
                  strokeDashoffset={326 - (326 * reserveRatio) / 100}
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-2xl font-black text-white">{reserveRatio}%</span>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Liquid Reserves</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between text-xs border-t border-slate-800/60 pt-3">
              <span className="text-slate-400">Allocated in Loans</span>
              <span className="font-mono text-amber-500 font-bold">{formatter.format(summary?.totalOutstanding || 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Total Group Assets</span>
              <span className="font-mono text-teal-400 font-bold">{formatter.format(summary?.totalSavings || 0)}</span>
            </div>
          </div>
        </div>

        {/* Dynamic Cooperative Health Gauge */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-6 rounded-3xl shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center space-x-1.5">
                <ShieldCheck size={14} className="text-emerald-500" />
                <span>Coop Trust Diagnostics</span>
              </span>
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border ${healthMetrics.gradeColor}`}>
                {healthMetrics.grade}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-slate-400 dark:text-slate-500">Group Health Metric</span>
              <div className="flex items-baseline space-x-2">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tight">{healthMetrics.score}</h2>
                <span className="text-xs text-slate-400">/850 Index</span>
              </div>
            </div>
          </div>

          {/* Elegant linear progress bar representing score */}
          <div className="my-6 space-y-2">
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-3.5 relative overflow-hidden p-[2px]">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ease-out ${healthMetrics.progressColor}`}
                style={{ width: `${((healthMetrics.score - 300) / 550) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              <span>Risk (300)</span>
              <span>Sovereign (850)</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">Risk Telemetry</span>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 dark:text-slate-400">Current Defaulter Count:</span>
              <span className={`font-mono font-bold ${summary.defaulterCount > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                {summary.defaulterCount} member(s)
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Interest Composing sandbox */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-6 rounded-3xl shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center space-x-1.5">
              <Coins size={14} className="text-indigo-500" />
              <span>Interest Compounding Calculator</span>
            </span>

            <div className="space-y-1 w-full overflow-hidden">
              <span className="text-xs text-slate-400 dark:text-slate-500">Est. Pool Yield Earnings</span>
              <h2 className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-indigo-600 dark:text-indigo-400 tracking-tight whitespace-nowrap overflow-x-auto scrollbar-none">
                {formatter.format(quickProjectedInterest)}
              </h2>
            </div>
          </div>

          {/* Interactive Term sliders */}
          <div className="my-5 space-y-3">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-500 dark:text-slate-400">Simulation Target Period</span>
              <span className="text-indigo-500 font-bold">{quickSimTerm} months</span>
            </div>
            <input 
              type="range" 
              min="1" 
              max="24" 
              value={quickSimTerm} 
              onChange={(e) => setQuickSimTerm(parseInt(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none"
            />
            <p className="text-[10px] text-slate-400 leading-normal">
              Based on active loans outstanding ({formatter.format(summary.totalOutstanding)}) earning an estimated flat annual rate of 12%.
            </p>
          </div>

          <div className="bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/30 p-3 rounded-2xl flex items-center space-x-2">
            <Info size={14} className="text-indigo-500 shrink-0" />
            <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              Yield is returned directly to the cooperative pool to boost savings growth.
            </span>
          </div>
        </div>
      </div>

      {/* Primary Stat Card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          label="Active Membership" 
          value={(summary?.totalMembers || 0).toString()} 
          icon={Users} 
          color="bg-blue-600" 
          subtext="Total unique members enrolled"
        />
        <StatCard 
          label="Total Savings Pool" 
          value={formatter.format(summary?.totalSavings || 0)} 
          icon={PiggyBank} 
          color="bg-emerald-600" 
          subtext="Aggregate savings ledger size"
        />
        <StatCard 
          label="Outstanding Loans" 
          value={formatter.format(summary?.totalOutstanding || 0)} 
          icon={HandCoins} 
          color="bg-amber-600" 
          subtext="Active outstanding loan balances"
        />
        <StatCard 
          label="Yield Earned Pool" 
          value={formatter.format(summary?.totalInterestEarned || 0)} 
          icon={TrendingUp} 
          color="bg-indigo-600" 
          subtext="Total interest returned to date"
        />
      </div>

      {/* 12-Month Credit Visibility Line Graph Section */}
      <CreditVisibilityLineChart 
        loans={loans} 
        transactions={transactions} 
        totalOutstanding={summary?.totalOutstanding || 0}
        totalSavings={summary?.totalSavings || 0}
      />

      {/* Loan Distribution Heatmap Section */}
      <LoanDistributionHeatmap loans={loans} members={members} />

      {/* Advanced Chart and Recent activities columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Dynamic Interactive Charting Suite */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Telemetry Visualizer
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  {chartViewMode === 'bar' ? 'Bar Chart' : chartViewMode === 'pie' ? 'Pie Distribution' : 'Data Table'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Cooperative ledger flow and risk density curves</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              {/* Chart Metric Tabs */}
              {chartViewMode === 'bar' && (
                <div className="flex p-1 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-800/80">
                  <button
                    onClick={() => setActiveChartTab('volume')}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all ${
                      activeChartTab === 'volume' 
                        ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-800 dark:text-white' 
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                    }`}
                  >
                    Tx Volume
                  </button>
                  <button
                    onClick={() => setActiveChartTab('savings')}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all ${
                      activeChartTab === 'savings' 
                        ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-800 dark:text-white' 
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                    }`}
                  >
                    Savings
                  </button>
                  <button
                    onClick={() => setActiveChartTab('leverage')}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all ${
                      activeChartTab === 'leverage' 
                        ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-800 dark:text-white' 
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                    }`}
                  >
                    Leverage
                  </button>
                </div>
              )}

              {/* View Mode Toggle Switcher */}
              <div className="flex p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/60 dark:border-slate-800">
                <button
                  onClick={() => setChartViewMode('bar')}
                  title="Bar Chart View"
                  className={`flex items-center space-x-1 text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                    chartViewMode === 'bar'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <BarChart2 size={13} />
                  <span>Bars</span>
                </button>
                <button
                  onClick={() => setChartViewMode('pie')}
                  title="Pie / Distribution View"
                  className={`flex items-center space-x-1 text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                    chartViewMode === 'pie'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <PieChartIcon size={13} />
                  <span>Pie</span>
                </button>
                <button
                  onClick={() => setChartViewMode('table')}
                  title="Data Table Breakdown View"
                  className={`flex items-center space-x-1 text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                    chartViewMode === 'table'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <TableIcon size={13} />
                  <span>Table</span>
                </button>
              </div>
            </div>
          </div>

          <div className="min-h-[300px] w-full pt-4 relative">
            {dynamicChartData.length > 0 ? (
              <>
                {chartViewMode === 'bar' && (
                  <div className="space-y-4">
                    <ResponsiveContainer width="100%" height={260} minHeight={260} key={`dash-barchart-${activeChartTab}`}>
                      <BarChart data={dynamicChartData} margin={{ left: -10, right: 10, top: 10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} />
                        <Tooltip 
                          contentStyle={{ 
                            borderRadius: '16px', 
                            border: 'none', 
                            boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            color: '#fff'
                          }}
                          itemStyle={{ fontWeight: 'bold' }}
                        />
                        {activeChartTab === 'volume' && (
                          <Bar name="Transaction Value ($)" dataKey="Transaction Value" fill="#10b981" radius={[4, 4, 0, 0]} />
                        )}
                        {activeChartTab === 'savings' && (
                          <Bar name="Group Savings Pool ($)" dataKey="Group Savings Cumulative" fill="#059669" radius={[4, 4, 0, 0]} />
                        )}
                        {activeChartTab === 'leverage' && (
                          <Bar name="Leverage Ratio (%)" dataKey="Leverage Ratio" fill="#6366f1" radius={[4, 4, 0, 0]} />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {chartViewMode === 'pie' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center py-2">
                    <div className="h-60 w-full relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={85}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`dash-pie-cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip 
                            formatter={(val: any) => [`$${Number(val).toLocaleString()}`, '']}
                            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Assets</span>
                        <span className="text-sm font-black font-mono text-slate-800 dark:text-slate-100">
                          ${((summary?.totalSavings || 0) + (summary?.totalOutstanding || 0)).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 pr-2">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-2">
                        Asset Allocation Breakdown
                      </h4>
                      {pieData.map((item, idx) => (
                        <div key={idx} className="space-y-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800/60">
                          <div className="flex justify-between items-center text-xs">
                            <span className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                              {item.name}
                            </span>
                            <span className="font-mono font-black text-slate-900 dark:text-white">
                              ${item.value.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">({item.percentage}%)</span>
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${item.percentage}%`, backgroundColor: item.color }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {chartViewMode === 'table' && (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 max-h-[280px]">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[9px] tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3 text-right">Tx Volume ($)</th>
                          <th className="py-2.5 px-3 text-right">Cumulative Savings ($)</th>
                          <th className="py-2.5 px-3 text-right">Active Loan Pool ($)</th>
                          <th className="py-2.5 px-3 text-center">Leverage Ratio (%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-850">
                        {dynamicChartData.map((row, idx) => (
                          <tr key={idx} className="hover:bg-indigo-50/50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">{row.date}</td>
                            <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">${row["Transaction Value"].toLocaleString()}</td>
                            <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white">${row["Group Savings Cumulative"].toLocaleString()}</td>
                            <td className="py-2 px-3 text-right font-bold text-amber-500">${row["Active Loan Pool"] ? row["Active Loan Pool"].toLocaleString() : '0'}</td>
                            <td className="py-2 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                                row["Leverage Ratio"] > 50 
                                  ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                                  : row["Leverage Ratio"] > 25
                                  ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                                  : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                              }`}>
                                {row["Leverage Ratio"]}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 py-12">
                <TrendingUp size={44} className="opacity-15 mb-3" />
                <p className="text-sm italic">Insufficient transactions to compute telemetry trends.</p>
              </div>
            )}
          </div>
        </div>

        {/* Right column: Recent Activity */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800 mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Live Activity Feed</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Real-time ledger events</p>
              </div>
              <span className="p-1.5 bg-slate-50 dark:bg-slate-850 rounded-xl text-slate-400">
                <History size={16} />
              </span>
            </div>

            <div className="space-y-4">
              {(transactions || []).slice(-5).reverse().map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all border border-transparent hover:border-slate-100 dark:hover:border-slate-800/50 group">
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <div className={`p-2.5 rounded-xl transition-transform group-hover:scale-105 ${
                      t.type === TransactionType.SAVINGS ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' :
                      t.type === TransactionType.LOAN_REPAYMENT ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' :
                      t.type === TransactionType.LOAN_DISBURSEMENT ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' :
                      t.type === TransactionType.FINE ? 'bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400' :
                      'bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-400'
                    }`}>
                      {t.type === TransactionType.SAVINGS ? <PiggyBank size={18}/> : <HandCoins size={18}/>}
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                        {t.description || 'No description'}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500">{t.date ? new Date(t.date).toLocaleDateString() : 'N/A'}</p>
                    </div>
                  </div>
                  <p className={`text-sm font-extrabold whitespace-nowrap ml-2 ${
                    t.type === TransactionType.SAVINGS || t.type === TransactionType.LOAN_REPAYMENT 
                      ? 'text-emerald-600 dark:text-emerald-400' 
                      : 'text-rose-600 dark:text-rose-400'
                  }`}>
                    {t.type === TransactionType.SAVINGS || t.type === TransactionType.LOAN_REPAYMENT ? '+' : '-'}
                    {formatter.format(t.amount || 0)}
                  </p>
                </div>
              ))}
              {(transactions || []).length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <History className="mb-3 opacity-15" size={44} />
                  <p className="text-xs italic">No transactions recorded yet.</p>
                </div>
              )}
            </div>
          </div>

          {(transactions || []).length > 5 && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-6 text-center">
              <span className="text-xs text-slate-400 font-semibold italic">Viewing last 5 global interactions</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
