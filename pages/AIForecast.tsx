import React, { useState, useMemo, useEffect } from 'react';
import { 
  LineChart, 
  Line, 
  BarChart,
  Bar,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  Legend 
} from 'recharts';
import { 
  Sparkles, 
  Bot, 
  Sliders, 
  Play, 
  Pause, 
  Volume2, 
  TrendingUp, 
  ShieldAlert, 
  UserCheck, 
  TrendingDown, 
  Loader2, 
  BrainCircuit, 
  Zap, 
  Database,
  ArrowRight,
  Info,
  Coins,
  Users,
  Percent,
  Workflow
} from 'lucide-react';
import { Member, GroupSummary, Loan, TransactionRecord } from '../types';
import { GoogleGenAI } from "@google/genai";
import { StorageService } from '../services/storage';

interface AIForecastProps {
  members: Member[];
  loans: Loan[];
  transactions: TransactionRecord[];
  onRefresh: () => void;
}

// Advisor Personas
const ADVISORS = [
  {
    id: 'amelia',
    name: 'Amelia Thorne',
    role: 'Conservative Risk Analyst',
    avatar: '👩‍💼',
    desc: 'Focuses on liquidity preservation, aggressive safety buffers, and risk hedging. Prioritizes savings accumulation and strict underwriting.',
    prompt: 'Analyze with high caution. Emphasize liquidity buffers, risk mitigation, default prevention, and capital preservation. Recommend high reserve rates.'
  },
  {
    id: 'cyrus',
    name: 'Cyrus Vance',
    role: 'Growth-Oriented Venture Strategist',
    avatar: '👨‍💼',
    desc: 'Optimizes capital efficiency. Suggests loan portfolio expansion, lowered idle reserves, and flexible credit limits to maximize compounding interest.',
    prompt: 'Analyze for maximum growth. Optimize capital allocation, recommend lower idle cash reserves, suggest dynamic credit limits, and explain how to leverage outstanding loans for cooperative wealth compounding.'
  },
  {
    id: 'tariq',
    name: 'Tariq Al-Amin',
    role: 'Community Impact Advocate',
    avatar: '👨‍🎨',
    desc: 'Prioritizes member welfare, soft penalty models, financial literacy, and equitable profit-sharing within the cooperative framework.',
    prompt: 'Analyze from a social cooperative and community impact standpoint. Emphasize member equity, flexible repayment terms, supportive lending structures, and inclusive growth that minimizes individual financial distress.'
  }
];

const AIForecast: React.FC<AIForecastProps> = ({ members, loans, transactions, onRefresh }) => {
  // Simulator Sliders
  const [memberGrowth, setMemberGrowth] = useState(2); // new members per month
  const [avgSavingsGrowth, setAvgSavingsGrowth] = useState(150); // average additional savings deposit per member per month
  const [simLoanRate, setSimLoanRate] = useState(12); // proposed annual interest rate %
  const [loanVolumeRatio, setLoanVolumeRatio] = useState(60); // % of savings disbursed as loans
  
  // Chart tab selector
  const [chartTab, setChartTab] = useState<'cumulative' | 'interest' | 'solvency' | 'reserves'>('cumulative');

  // States
  const [selectedAdvisor, setSelectedAdvisor] = useState(ADVISORS[0]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [speechLoading, setSpeechLoading] = useState(false);
  const [audioSource, setAudioSource] = useState<AudioBufferSourceNode | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioCtxState, setAudioCtxState] = useState<AudioContext | null>(null);
  
  // Member Specific Credit Score Assess State
  const [assessedMemberId, setAssessedMemberId] = useState<string | null>(null);
  const [isMemberAssessing, setIsMemberAssessing] = useState(false);
  const [memberAssessmentText, setMemberAssessmentText] = useState<{ [key: string]: string }>({});

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // 12-Month Mathematical Projection Engine
  const projectionData = useMemo(() => {
    const data = [];
    
    // Read directly from storage as fallback if props are sparse
    const activeMembersList = members.length > 0 ? members : StorageService.getMembers();
    const activeLoansList = loans.length > 0 ? loans : StorageService.getLoans();

    let currentSavings = activeMembersList.reduce((acc, m) => acc + (m.totalSavings || 0), 0);
    let currentOutstanding = activeLoansList.reduce((acc, l) => acc + (l.totalPayable - l.paidAmount), 0);
    let totalMembers = activeMembersList.length;
    let accumulatedInterest = activeLoansList.reduce((acc, l) => acc + Math.max(0, l.totalPayable - l.principal), 0);

    // Initial Month (Month 0)
    data.push({
      month: 'Current',
      Members: totalMembers,
      Savings: Math.round(currentSavings),
      Loans: Math.round(currentOutstanding),
      Interest: Math.round(accumulatedInterest),
      SolvencyRatio: currentSavings > 0 ? Math.round((currentSavings / (currentOutstanding || 1)) * 100) : 100,
      Reserves: Math.round(Math.max(0, currentSavings - currentOutstanding * 0.8)),
    });

    const now = new Date();
    
    for (let i = 1; i <= 12; i++) {
      const projectionMonth = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const label = projectionMonth.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

      // Apply Membership growth
      totalMembers += memberGrowth;

      // Add monthly savings deposits
      const monthlyNewDeposits = totalMembers * avgSavingsGrowth;
      currentSavings += monthlyNewDeposits;

      // Calculate Loan Disbursement target based on slider percentage
      const targetDisbursement = currentSavings * (loanVolumeRatio / 100);
      const loanDiff = targetDisbursement - currentOutstanding;

      if (loanDiff > 0) {
        // Disburse more loans
        currentOutstanding += loanDiff * 0.4; // gradual portfolio scaling (40% adjustment rate)
        // Accumulate Interest on new outstanding portfolio
        const calculatedMonthlyInterest = (currentOutstanding * (simLoanRate / 100)) / 12;
        accumulatedInterest += calculatedMonthlyInterest;
        currentSavings -= loanDiff * 0.2; // some savings is converted to active loans
      } else {
        // Repayments are higher than loan velocity
        const repayment = Math.abs(loanDiff) * 0.3;
        currentOutstanding = Math.max(0, currentOutstanding - repayment);
        currentSavings += repayment;
      }

      data.push({
        month: label,
        Members: totalMembers,
        Savings: Math.round(currentSavings),
        Loans: Math.round(currentOutstanding),
        Interest: Math.round(accumulatedInterest),
        SolvencyRatio: currentSavings > 0 ? Math.round((currentSavings / (currentOutstanding || 1)) * 100) : 100,
        Reserves: Math.round(Math.max(0, currentSavings - currentOutstanding * 0.8)),
      });
    }
    return data;
  }, [members, loans, memberGrowth, avgSavingsGrowth, simLoanRate, loanVolumeRatio]);

  // Dynamic Credit Trust Scoring Function
  const calculateSmartScore = (m: Member) => {
    // Basic heuristic: savings consistency, loan-to-saving ratio, status
    let score = 75; // base score

    if (m.totalSavings > 1500) score += 10;
    else if (m.totalSavings > 500) score += 5;

    // Loan ratio
    if (m.outstandingBalance > 0) {
      const ratio = m.outstandingBalance / (m.totalSavings || 1);
      if (ratio > 1.5) score -= 15; // highly leveraged
      else if (ratio < 0.8) score += 5; // safe leverage
    } else {
      score += 10; // debt free
    }

    if (m.status === 'ACTIVE') score += 5;
    if (m.status === 'DEFAULTING') score -= 30;

    // Ensure range 300 to 850 (FICO style)
    const normalized = Math.min(850, Math.max(300, 300 + (score * 5.5)));
    
    let tier = 'C';
    let color = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
    if (normalized >= 780) {
      tier = 'AAA';
      color = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    } else if (normalized >= 700) {
      tier = 'AA';
      color = 'text-teal-500 bg-teal-500/10 border-teal-500/20';
    } else if (normalized >= 620) {
      tier = 'A';
      color = 'text-blue-500 bg-blue-500/10 border-blue-500/20';
    } else if (normalized >= 500) {
      tier = 'B';
      color = 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
    } else {
      tier = 'D (Risk)';
      color = 'text-rose-500 bg-rose-500/10 border-rose-500/20';
    }

    return { score: Math.round(normalized), tier, color };
  };

  // Seed Sandbox Data helper (if no members are available)
  const seedSandboxData = () => {
    const sandboxMembers: Member[] = [
      { id: '1', name: 'Elena Rostova', memberId: 'CF2026001', phone: '+1 555 1201', joinDate: '2026-01-10', status: 'ACTIVE' as any, totalSavings: 2450, totalLoans: 1, outstandingBalance: 350 },
      { id: '2', name: 'Kenji Sato', memberId: 'CF2026002', phone: '+1 555 1202', joinDate: '2026-02-15', status: 'ACTIVE' as any, totalSavings: 1800, totalLoans: 0, outstandingBalance: 0 },
      { id: '3', name: 'Amina Diop', memberId: 'CF2026003', phone: '+1 555 1203', joinDate: '2026-03-01', status: 'ACTIVE' as any, totalSavings: 920, totalLoans: 2, outstandingBalance: 800 },
      { id: '4', name: 'Marcus Sterling', memberId: 'CF2026004', phone: '+1 555 1204', joinDate: '2026-03-22', status: 'DEFAULTING' as any, totalSavings: 300, totalLoans: 1, outstandingBalance: 1200 },
      { id: '5', name: 'Chloe Dubois', memberId: 'CF2026005', phone: '+1 555 1205', joinDate: '2026-04-05', status: 'ACTIVE' as any, totalSavings: 3100, totalLoans: 1, outstandingBalance: 0 }
    ];

    const sandboxLoans: Loan[] = [
      { id: 'L1', memberId: '1', principal: 1000, interestRate: 10, period: 6, startDate: '2026-02-01', interestType: 'FLAT' as any, status: 'ACTIVE' as any, totalPayable: 1100, paidAmount: 750 },
      { id: 'L2', memberId: '3', principal: 1500, interestRate: 12, period: 12, startDate: '2026-04-01', interestType: 'REDUCING_BALANCE' as any, status: 'ACTIVE' as any, totalPayable: 1620, paidAmount: 820 },
      { id: 'L3', memberId: '4', principal: 2000, interestRate: 15, period: 12, startDate: '2026-01-15', interestType: 'FLAT' as any, status: 'DEFAULTED' as any, totalPayable: 2300, paidAmount: 1100 }
    ];

    const sandboxTransactions: TransactionRecord[] = [
      { id: 'T1', memberId: '1', date: '2026-01-10T10:00:00Z', type: 'SAVINGS' as any, amount: 2450, description: 'Opening Deposit', balanceAfter: 2450 },
      { id: 'T2', date: '2026-02-15T11:00:00Z', memberId: '2', type: 'SAVINGS' as any, amount: 1800, description: 'Initial Capital', balanceAfter: 1800 },
      { id: 'T3', date: '2026-02-01T09:00:00Z', memberId: '1', type: 'LOAN_DISBURSEMENT' as any, amount: 1000, description: 'Business Expansion Loan Disbursed', balanceAfter: 1450, loanId: 'L1' },
      { id: 'T4', date: '2026-03-01T15:00:00Z', memberId: '3', type: 'SAVINGS' as any, amount: 920, description: 'Savings Contribution', balanceAfter: 920 },
      { id: 'T5', date: '2026-04-01T14:00:00Z', memberId: '3', type: 'LOAN_DISBURSEMENT' as any, amount: 1500, description: 'Agriculture Loan Disbursed', balanceAfter: -580, loanId: 'L2' }
    ];

    StorageService.saveMembers(sandboxMembers);
    StorageService.saveLoans(sandboxLoans);
    StorageService.saveTransactions(sandboxTransactions);
    onRefresh();
  };

  // Run Gemini Strategic Strategy Simulation
  const runAiSimulation = async () => {
    if (!navigator.onLine) {
      setAiReport("Simulation halted: Device is currently offline. AI services require internet connection.");
      return;
    }

    setIsAiLoading(true);
    setAiReport(null);
    stopAudio();

    try {
      const apiKey = typeof process !== 'undefined' ? process.env.API_KEY : '';
      if (!apiKey) {
        setAiReport("Strategic Advisory Simulation could not be started: Gemini API Key is missing. Connect your key in the secrets panel.");
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      
      const totalSavings = members.reduce((acc, m) => acc + m.totalSavings, 0);
      const totalLoansOutstanding = loans.reduce((acc, l) => acc + (l.totalPayable - l.paidAmount), 0);
      const totalInterest = loans.reduce((acc, l) => acc + (l.totalPayable - l.principal), 0);

      const prompt = `You are playing the role of ${selectedAdvisor.name} (${selectedAdvisor.role}). 
      Analyze this microfinance cooperative (SACCO) status and proposed 12-month sandbox simulator inputs:
      
      Current Cooperative Stats:
      - Total Active Members: ${members.length}
      - Total Savings Volume: $${totalSavings}
      - Active Loan Portfolio: $${totalLoansOutstanding}
      - Accumulated Interest Earned: $${totalInterest}
      
      User's Sandbox Parameter Sliders:
      - Projected membership growth rate: +${memberGrowth} members/month
      - Avg savings deposit increment: $${avgSavingsGrowth}/member/month
      - Proposed Loan Interest Rate: ${simLoanRate}% annual
      - Target loan-to-savings allocation: ${loanVolumeRatio}%
      
      Instructions:
      1. Write a professional, futuristic strategic advisory report reflecting your unique persona's lens: "${selectedAdvisor.prompt}".
      2. Keep it to exactly three elegant, highly-actionable paragraphs:
         - Paragraph 1: Tactical assessment of current solvency and leverage balance under the user's parameter sliders.
         - Paragraph 2: Core risks and potential blindspots that this configuration will hit in the next 12 months.
         - Paragraph 3: Direct executive action items (3 bullet points) on interest-rate restructuring, saving guidelines, and membership recruitment.
      3. Maintain an elegant, executive tone. Avoid any robotic introductory or concluding words. Do not use markdown headers (# or ##). Just clean text blocks.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });

      setAiReport(response.text || "Advisory engine could not output suggestions.");
    } catch (e: any) {
      console.error(e);
      setAiReport(`Advisory Simulation Error: ${e.message || "Unknown communication failure with Gemini service"}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Run Individual Member Smart Credit Assessment
  const assessMemberCredit = async (member: Member) => {
    if (!navigator.onLine) {
      alert("AI Credit Assessment requires an internet connection.");
      return;
    }

    setAssessedMemberId(member.id);
    setIsMemberAssessing(true);

    try {
      const apiKey = typeof process !== 'undefined' ? process.env.API_KEY : '';
      if (!apiKey) {
        setMemberAssessmentText(prev => ({ ...prev, [member.id]: "Gemini API Key missing." }));
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      const creditMetrics = calculateSmartScore(member);
      
      const prompt = `Analyze this SACCO member for credit creditworthiness:
      Name: ${member.name}
      ID: ${member.memberId}
      Join Date: ${member.joinDate}
      Status: ${member.status}
      Savings Balance: $${member.totalSavings}
      Outstanding Loans Balance: $${member.outstandingBalance}
      Calculated Internal Trust Score: ${creditMetrics.score}/850 (Tier ${creditMetrics.tier})
      
      Provide a highly concise, exactly 2-sentence professional credit advisory about lending risks, recommended maximum credit cap, and behavior trend. Focus strictly on their numbers.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });

      setMemberAssessmentText(prev => ({ 
        ...prev, 
        [member.id]: response.text || "Unable to retrieve recommendation." 
      }));
    } catch (err: any) {
      setMemberAssessmentText(prev => ({ 
        ...prev, 
        [member.id]: `Error assessing member: ${err.message || "Unknown error"}` 
      }));
    } finally {
      setIsMemberAssessing(false);
    }
  };

  // AI TTS Vocalizer (Speech Generation)
  const speakReportSummary = async () => {
    if (!aiReport) return;
    if (isPlayingAudio) {
      stopAudio();
      return;
    }

    setSpeechLoading(true);

    try {
      const apiKey = typeof process !== 'undefined' ? process.env.API_KEY : '';
      if (!apiKey) {
        alert("Gemini API Key is missing. Audio report generation cancelled.");
        setSpeechLoading(false);
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      
      // Extract first paragraph / executive summary for concise audio report
      const paragraphs = aiReport.split('\n\n');
      const textToSpeak = `CoopFlow Strategic Advisory Report compiled by ${selectedAdvisor.name}, ${selectedAdvisor.role}. Executive Summary: ${paragraphs[0].slice(0, 350)}... End of brief summary.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: textToSpeak }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedAdvisor.id === 'cyrus' ? 'Charon' : selectedAdvisor.id === 'tariq' ? 'Zephyr' : 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        playPcm(base64Audio);
      } else {
        alert("No voice audio could be generated.");
      }
    } catch (err: any) {
      console.error(err);
      alert(`Audio synthesis failed: ${err.message || "Check your API connection limits."}`);
    } finally {
      setSpeechLoading(false);
    }
  };

  const playPcm = (base64Data: string) => {
    try {
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      const audioCtx = new AudioContextClass({ sampleRate: 24000 });
      setAudioCtxState(audioCtx);

      // Decode base64 to binary
      const binaryString = window.atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Convert 16-bit PCM little-endian byte array to Float32Array
      const buffer = bytes.buffer;
      const int16Array = new Int16Array(buffer);
      const float32Array = new Float32Array(int16Array.length);
      for (let i = 0; i < int16Array.length; i++) {
        float32Array[i] = int16Array[i] / 32768.0;
      }

      // Create audio buffer (single channel, 24kHz)
      const audioBuffer = audioCtx.createBuffer(1, float32Array.length, 24000);
      audioBuffer.getChannelData(0).set(float32Array);

      // Play buffer
      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioCtx.destination);
      
      source.onended = () => {
        setIsPlayingAudio(false);
        setAudioSource(null);
      };

      source.start(0);
      setAudioSource(source);
      setIsPlayingAudio(true);
    } catch (err) {
      console.error("PCM Audio Engine setup error:", err);
      alert("Browser audio context blocked or unsupported.");
    }
  };

  const stopAudio = () => {
    if (audioSource) {
      try {
        audioSource.stop();
      } catch (e) {}
      setAudioSource(null);
    }
    if (audioCtxState) {
      try {
        audioCtxState.close();
      } catch (e) {}
      setAudioCtxState(null);
    }
    setIsPlayingAudio(false);
  };

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [audioSource, audioCtxState]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {/* Premium Top Bar */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 space-y-2">
          <div className="flex items-center space-x-2 text-emerald-400 font-bold tracking-wider text-xs uppercase">
            <BrainCircuit size={16} className="animate-pulse text-emerald-400" />
            <span>Futuristic Core Expansion</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">AI Predictive Forecasting</h1>
          <p className="text-slate-300 max-w-xl text-sm leading-relaxed">
            Run real-time predictive simulations, model member risk scores, and summon specialized AI strategic advisors with voice reports.
          </p>
        </div>

        {members.length === 0 && (
          <button
            onClick={seedSandboxData}
            className="relative z-10 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-6 py-3 rounded-2xl transition-all shadow-lg hover:scale-[1.02] flex items-center space-x-2 border border-emerald-400"
          >
            <Database size={18} />
            <span>Seed Sandbox Group</span>
          </button>
        )}
      </div>

      {/* Simulation Engine Status Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-indigo-50/60 dark:bg-slate-800/40 rounded-2xl border border-indigo-100/60 dark:border-slate-800/80 gap-4">
        <div className="flex items-center space-x-3">
          <Database className="text-indigo-500 shrink-0" size={20} />
          <div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">Dynamic Cooperative Projection Engine</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simulating directly from active cooperative member balances (${StorageService.formatCurrency(projectionData[0]?.Savings || 0)} current savings pool)
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Live Database Synced
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Simulator Parameters Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-6 rounded-3xl shadow-xl space-y-6">
            <div className="flex items-center space-x-3 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Sliders className="text-emerald-500" size={22} />
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Sandbox Parameters</h2>
            </div>

            {/* Presets Toggle Row */}
            <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Simulation Presets</span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMemberGrowth(3);
                    setAvgSavingsGrowth(150);
                    setSimLoanRate(12);
                    setLoanVolumeRatio(60);
                  }}
                  className="px-2 py-1.5 text-[10px] font-bold bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800 rounded-xl transition-all"
                >
                  🌱 Balanced
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMemberGrowth(6);
                    setAvgSavingsGrowth(250);
                    setSimLoanRate(16);
                    setLoanVolumeRatio(85);
                  }}
                  className="px-2 py-1.5 text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/30 border border-emerald-200/50 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-400 rounded-xl transition-all"
                >
                  🚀 Aggressive
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMemberGrowth(1);
                    setAvgSavingsGrowth(100);
                    setSimLoanRate(8);
                    setLoanVolumeRatio(40);
                  }}
                  className="px-2 py-1.5 text-[10px] font-bold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/20 dark:hover:bg-blue-900/30 border border-blue-200/50 dark:border-blue-900/50 text-blue-700 dark:text-blue-400 rounded-xl transition-all"
                >
                  🛡️ Conservative
                </button>
              </div>
            </div>

            {/* Slider 1: Member Growth */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-500 dark:text-slate-400">Membership Expansion</span>
                <span className="text-emerald-500 font-bold">+{memberGrowth} members/mo</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="20" 
                value={memberGrowth} 
                onChange={(e) => setMemberGrowth(parseInt(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none"
              />
              <p className="text-[10px] text-slate-400">Projected new cooperative entries monthly.</p>
            </div>

            {/* Slider 2: Savings deposits per member */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-500 dark:text-slate-400">Avg. Saving Deposits</span>
                <span className="text-emerald-500 font-bold">${avgSavingsGrowth}/mo</span>
              </div>
              <input 
                type="range" 
                min="10" 
                max="500" 
                step="10"
                value={avgSavingsGrowth} 
                onChange={(e) => setAvgSavingsGrowth(parseInt(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none"
              />
              <p className="text-[10px] text-slate-400">Projected additions to individual savings savings portfolios.</p>
            </div>

            {/* Slider 3: Proposed Annual Interest rate for Loans */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-500 dark:text-slate-400">Proposed Loan Interest</span>
                <span className="text-emerald-500 font-bold">{simLoanRate}% / yr</span>
              </div>
              <input 
                type="range" 
                min="3" 
                max="30" 
                value={simLoanRate} 
                onChange={(e) => setSimLoanRate(parseInt(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none"
              />
              <p className="text-[10px] text-slate-400">Cooperative interest yields returned to the treasury pool.</p>
            </div>

            {/* Slider 4: Loan Disbursement Velocity */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-500 dark:text-slate-400">Portfolio Allocation Ratio</span>
                <span className="text-emerald-500 font-bold">{loanVolumeRatio}%</span>
              </div>
              <input 
                type="range" 
                min="20" 
                max="90" 
                value={loanVolumeRatio} 
                onChange={(e) => setLoanVolumeRatio(parseInt(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none"
              />
              <p className="text-[10px] text-slate-400">Proportion of group capital active in loans versus liquid reserves.</p>
            </div>

            {/* Simulated Live Outlook Metric Block */}
            <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/80 space-y-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">12-Month Projected Health</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[11px] text-slate-400">Est. Solvency Ratio</span>
                  <p className="text-lg font-bold text-slate-800 dark:text-slate-100">
                    {projectionData[12].SolvencyRatio}%
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Growth Index</span>
                  <p className="text-lg font-bold text-emerald-500">
                    +{Math.round(((projectionData[12].Savings - projectionData[0].Savings) / (projectionData[0].Savings || 1)) * 100)}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Projections Visualized Chart */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-6 rounded-3xl shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
              <div className="flex items-center space-x-3">
                <TrendingUp className="text-emerald-500" size={22} />
                <div>
                  <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Future Trend Simulation</h2>
                  <p className="text-[11px] text-slate-400">Projected metrics for the next 12 months</p>
                </div>
              </div>
              
              {/* Chart Tabs selectors */}
              <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/40 dark:border-slate-800/50 self-start sm:self-auto overflow-x-auto max-w-full">
                <button
                  onClick={() => setChartTab('cumulative')}
                  className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-lg transition-all whitespace-nowrap ${
                    chartTab === 'cumulative' 
                      ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Fund Pools
                </button>
                <button
                  onClick={() => setChartTab('interest')}
                  className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-lg transition-all whitespace-nowrap ${
                    chartTab === 'interest' 
                      ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Interest Yield
                </button>
                <button
                  onClick={() => setChartTab('solvency')}
                  className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-lg transition-all whitespace-nowrap ${
                    chartTab === 'solvency' 
                      ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Solvency Curve
                </button>
                <button
                  onClick={() => setChartTab('reserves')}
                  className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-lg transition-all whitespace-nowrap ${
                    chartTab === 'reserves' 
                      ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Reserves
                </button>
              </div>
            </div>

            <div className="h-[350px] w-full pt-6 relative">
              {projectionData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320} minHeight={320} key={`ai-forecast-chart-${chartTab}`}>
                  {chartTab === 'cumulative' ? (
                    <BarChart data={projectionData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} tickFormatter={(v) => `$${v}`} />
                      <Tooltip 
                        formatter={(val: any) => [`$${Math.round(val).toLocaleString()}`, '']}
                        contentStyle={{ 
                          borderRadius: '16px', 
                          border: 'none', 
                          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                          backgroundColor: 'rgba(15, 23, 42, 0.95)',
                          color: '#fff'
                        }}
                        itemStyle={{ fontWeight: 'bold' }}
                      />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Bar name="Savings Balance" dataKey="Savings" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar name="Outstanding Loan Portfolio" dataKey="Loans" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : chartTab === 'interest' ? (
                    <BarChart data={projectionData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} tickFormatter={(v) => `$${v}`} />
                      <Tooltip 
                        formatter={(val: any) => [`$${Math.round(val).toLocaleString()}`, '']}
                        contentStyle={{ 
                          borderRadius: '16px', 
                          border: 'none', 
                          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                          backgroundColor: 'rgba(15, 23, 42, 0.95)',
                          color: '#fff'
                        }}
                        itemStyle={{ fontWeight: 'bold' }}
                      />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Bar name="Projected Cumulative Interest" dataKey="Interest" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : chartTab === 'solvency' ? (
                    <LineChart data={projectionData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} tickFormatter={(v) => `${v}%`} />
                      <Tooltip 
                        formatter={(val: any) => [`${Math.round(val)}%`, '']}
                        contentStyle={{ 
                          borderRadius: '16px', 
                          border: 'none', 
                          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                          backgroundColor: 'rgba(15, 23, 42, 0.95)',
                          color: '#fff'
                        }}
                        itemStyle={{ fontWeight: 'bold' }}
                      />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Line type="monotone" name="Cooperative Solvency Ratio" dataKey="SolvencyRatio" stroke="#ec4899" strokeWidth={4} activeDot={{ r: 8 }} dot={{ strokeWidth: 2, r: 4 }} />
                    </LineChart>
                  ) : (
                    <BarChart data={projectionData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} tickFormatter={(v) => `$${v}`} />
                      <Tooltip 
                        formatter={(val: any) => [`$${Math.round(val).toLocaleString()}`, '']}
                        contentStyle={{ 
                          borderRadius: '16px', 
                          border: 'none', 
                          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                          backgroundColor: 'rgba(15, 23, 42, 0.95)',
                          color: '#fff'
                        }}
                        itemStyle={{ fontWeight: 'bold' }}
                      />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Bar name="Liquid Cash Reserves" dataKey="Reserves" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                      <Bar name="Disbursed Loan Assets" dataKey="Loans" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400">
                  <Loader2 className="animate-spin" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 12-Month Projected Financial Ledger Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl shadow-xl overflow-hidden animate-in fade-in duration-500">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Projected 12-Month Financial Ledger Table</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Month-by-month detailed forecast sheet based on active simulation params</p>
            </div>
          </div>
          <div className="text-[11px] font-mono bg-slate-50 dark:bg-slate-950 text-slate-500 px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800">
            Parameters: +{memberGrowth}m/mo | ${avgSavingsGrowth}/mo | {simLoanRate}% Int | {loanVolumeRatio}% Alloc
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-850 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <th className="px-6 py-4">Projection Month</th>
                <th className="px-6 py-4">Projected Members</th>
                <th className="px-6 py-4">Projected Savings Pool</th>
                <th className="px-6 py-4">Active Loan Portfolio</th>
                <th className="px-6 py-4">Cash Reserves</th>
                <th className="px-6 py-4">Cumulative Interest</th>
                <th className="px-6 py-4 text-center">Solvency Ratio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {projectionData.map((row, index) => {
                let solvencyColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
                let solvencyStatus = 'Adequate';
                if (row.SolvencyRatio < 80) {
                  solvencyColor = 'text-rose-500 bg-rose-500/10 border-rose-500/20';
                  solvencyStatus = 'Critical';
                } else if (row.SolvencyRatio < 120) {
                  solvencyColor = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
                  solvencyStatus = 'Stretched';
                }

                return (
                  <tr key={row.month} className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors ${index === 0 ? 'bg-indigo-50/10 dark:bg-indigo-950/5 font-semibold' : ''}`}>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center space-x-2">
                        {index === 0 ? (
                          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                        ) : (
                          <span className="text-slate-400 font-mono text-xs">M{index}</span>
                        )}
                        <span className="text-slate-800 dark:text-slate-100 font-medium">{row.month}</span>
                        {index === 0 && <span className="text-[10px] bg-indigo-500/15 text-indigo-500 px-1.5 py-0.5 rounded">Baseline</span>}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center space-x-1.5 font-semibold text-slate-700 dark:text-slate-300">
                        <span>{row.Members}</span>
                        {index > 0 && (
                          <span className="text-[10px] text-emerald-500 font-normal">+{memberGrowth}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-slate-800 dark:text-slate-200 font-medium">
                        {StorageService.formatCurrency(row.Savings)}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-slate-800 dark:text-slate-200">
                        {StorageService.formatCurrency(row.Loans)}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-slate-600 dark:text-slate-400">
                        {StorageService.formatCurrency(row.Reserves)}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                        {StorageService.formatCurrency(row.Interest)}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-center">
                      <div className="inline-flex flex-col items-center">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${solvencyColor}`}>
                          {row.SolvencyRatio}%
                        </span>
                        <span className="text-[9px] text-slate-400 font-medium mt-0.5">{solvencyStatus}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Capital Velocity Cycle (Flow Diagram Drawing) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-6 rounded-3xl shadow-xl animate-in fade-in duration-500">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100 dark:border-slate-800 mb-6">
          <Workflow className="text-indigo-500" size={22} />
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Cooperative Capital Velocity Cycle</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Diagram of how parameters compound capital flow inside the Sacco</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center relative py-4">
          
          {/* Node 1: Membership growth */}
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-center relative hover:scale-[1.02] transition-all group">
            <div className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg group-hover:scale-110 transition-transform">
              <Users size={22} />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">1. Membership Growth</h4>
            <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">Adds +{memberGrowth} active members monthly to increase savers.</p>
          </div>

          {/* Arrow 1 */}
          <div className="hidden md:flex justify-center text-slate-300 dark:text-slate-700">
            <ArrowRight size={24} className="animate-pulse" />
          </div>

          {/* Node 2: Savings Deposit */}
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-center relative hover:scale-[1.02] transition-all group">
            <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg group-hover:scale-110 transition-transform">
              <Coins size={22} />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">2. Savings Deposits</h4>
            <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">Injects ${avgSavingsGrowth}/mo per member, boosting liquid reserves.</p>
          </div>

          {/* Arrow 2 */}
          <div className="hidden md:flex justify-center text-slate-300 dark:text-slate-700">
            <ArrowRight size={24} className="animate-pulse" />
          </div>

          {/* Node 3: Credit Issuance */}
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-center relative hover:scale-[1.02] transition-all group">
            <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg group-hover:scale-110 transition-transform">
              <Percent size={22} />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">3. Credit Leverage</h4>
            <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">Disburses {loanVolumeRatio}% of capital pool as outstanding member loans.</p>
          </div>

          {/* Arrow 3 */}
          <div className="hidden md:flex justify-center text-slate-300 dark:text-slate-700">
            <ArrowRight size={24} className="animate-pulse" />
          </div>

          {/* Node 4: Interest Generation */}
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-center relative hover:scale-[1.02] transition-all group">
            <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg group-hover:scale-110 transition-transform">
              <Zap size={22} />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">4. Interest Accrual</h4>
            <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">Outstanding loans compound yield at {simLoanRate}% annual interest rate.</p>
          </div>

          {/* Arrow 4 */}
          <div className="hidden md:flex justify-center text-slate-300 dark:text-slate-700">
            <ArrowRight size={24} className="animate-pulse" />
          </div>

          {/* Node 5: Shareout Dividends */}
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-center relative hover:scale-[1.02] transition-all group">
            <div className="w-12 h-12 bg-teal-500/10 text-teal-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg group-hover:scale-110 transition-transform">
              <Sparkles size={22} />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">5. Dividend Payouts</h4>
            <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">Accumulated interest is distributed as shareouts, drawing more members!</p>
          </div>
        </div>
      </div>

      {/* Futuristic Strategic AI Advisors section */}
      <div className="space-y-6">
        <div className="flex items-center space-x-2">
          <Bot className="text-emerald-500" size={24} />
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">Cooperative Strategic Advisors</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ADVISORS.map((advisor) => (
            <div 
              key={advisor.id}
              onClick={() => setSelectedAdvisor(advisor)}
              className={`cursor-pointer bg-white dark:bg-slate-900 border p-6 rounded-3xl shadow-lg transition-all relative overflow-hidden flex flex-col justify-between hover:-translate-y-1 ${
                selectedAdvisor.id === advisor.id 
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20' 
                  : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-3xl">{advisor.avatar}</span>
                  {selectedAdvisor.id === advisor.id && (
                    <span className="bg-emerald-500 text-slate-950 font-bold text-[10px] uppercase px-2.5 py-1 rounded-full">
                      Selected
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100">{advisor.name}</h3>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mb-3">{advisor.role}</p>
                <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">{advisor.desc}</p>
              </div>
              <div className="mt-6 flex items-center text-xs font-bold text-slate-700 dark:text-slate-300">
                <span>Engage Consultant</span>
                <ArrowRight size={14} className="ml-1 text-emerald-500" />
              </div>
            </div>
          ))}
        </div>

        {/* Generate Simulation Button */}
        <div className="flex justify-center">
          <button
            onClick={runAiSimulation}
            disabled={isAiLoading}
            className="px-8 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-2xl shadow-xl hover:shadow-2xl transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center space-x-3"
          >
            {isAiLoading ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              <Sparkles className="animate-pulse" size={20} />
            )}
            <span>Generate Strategic Advisory Report</span>
          </button>
        </div>

        {/* Advisor Report Output & TTS Audio Player */}
        {aiReport && (
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white border border-slate-800 p-8 rounded-3xl shadow-2xl space-y-6 relative overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="absolute -top-12 -left-12 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl"></div>
            
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-6 gap-4">
              <div className="flex items-center space-x-4">
                <div className="text-3xl bg-slate-800 p-3 rounded-2xl border border-slate-700">
                  {selectedAdvisor.avatar}
                </div>
                <div>
                  <h3 className="font-bold text-white text-lg">{selectedAdvisor.name}</h3>
                  <p className="text-xs text-emerald-400 font-semibold">{selectedAdvisor.role}</p>
                </div>
              </div>

              {/* TTS Readout Controls */}
              <button
                onClick={speakReportSummary}
                disabled={speechLoading}
                className={`flex items-center space-x-2 font-bold text-xs uppercase tracking-wider py-3 px-5 rounded-xl border transition-all ${
                  isPlayingAudio 
                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20' 
                    : 'bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400'
                }`}
              >
                {speechLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : isPlayingAudio ? (
                  <Pause size={16} />
                ) : (
                  <Volume2 size={16} />
                )}
                <span>
                  {speechLoading ? "Synthesizing AI Speech..." : isPlayingAudio ? "Stop Audio Report" : "Listen to AI Report"}
                </span>
              </button>
            </div>

            {/* Custom pulsating voice visualizer overlay */}
            {isPlayingAudio && (
              <div className="flex items-center space-x-3 bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-2xl animate-pulse">
                <div className="flex space-x-1 items-center">
                  <div className="w-1 h-4 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-1 h-6 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-1 h-3 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  <div className="w-1 h-5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '450ms' }}></div>
                </div>
                <span className="text-xs text-emerald-300 font-bold uppercase tracking-wider">AI Voice Narrator Broadcasting Live</span>
              </div>
            )}

            <div className="relative z-10 space-y-4 text-slate-300 text-sm leading-relaxed max-w-4xl">
              {aiReport.split('\n\n').map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive credit score builder table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl shadow-xl overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Smart Member Credit Scoreboard</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Algorithmic risk evaluation and individual AI lending reports</p>
          </div>
          <div className="flex items-center space-x-2 text-[10px] font-bold text-slate-400 uppercase bg-slate-50 dark:bg-slate-950 px-3.5 py-1.5 rounded-full border border-slate-100 dark:border-slate-800/50">
            <Zap size={12} className="text-emerald-500" />
            <span>FICO Aligned Rating Module</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Member Name</th>
                <th className="px-6 py-4">Internal Trust Score</th>
                <th className="px-6 py-4">Savings-to-Loan Leverage</th>
                <th className="px-6 py-4">Algorithmic Rating</th>
                <th className="px-6 py-4 text-right">Instant Advisor Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {members.map(m => {
                const metrics = calculateSmartScore(m);
                const leverageRatio = m.totalSavings > 0 ? (m.outstandingBalance / m.totalSavings).toFixed(2) : (m.outstandingBalance > 0 ? 'No Savings' : '0.00');
                return (
                  <React.Fragment key={m.id}>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{m.name}</div>
                        <div className="text-[11px] text-slate-500">{m.memberId}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{metrics.score}</span>
                          <div className="w-20 bg-slate-100 dark:bg-slate-800 rounded-full h-1.5">
                            <div 
                              className={`h-1.5 rounded-full ${
                                metrics.score > 700 ? 'bg-emerald-500' : metrics.score > 600 ? 'bg-blue-500' : metrics.score > 500 ? 'bg-yellow-500' : 'bg-rose-500'
                              }`}
                              style={{ width: `${((metrics.score - 300) / 550) * 100}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`font-mono text-xs font-bold ${parseFloat(leverageRatio) > 1.2 ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'}`}>
                          {leverageRatio}x
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full border ${metrics.color}`}>
                          Tier {metrics.tier}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => assessMemberCredit(m)}
                          disabled={isMemberAssessing && assessedMemberId === m.id}
                          className="text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-600 dark:bg-slate-800 dark:hover:bg-emerald-950 dark:hover:text-emerald-400 text-slate-600 dark:text-slate-300 font-bold py-1.5 px-3.5 rounded-xl border border-slate-200/50 dark:border-slate-700/50 transition-all flex items-center space-x-1.5 ml-auto"
                        >
                          {isMemberAssessing && assessedMemberId === m.id ? (
                            <Loader2 className="animate-spin" size={12} />
                          ) : (
                            <Sparkles size={12} />
                          )}
                          <span>AI Assess</span>
                        </button>
                      </td>
                    </tr>
                    {/* Expandable Assessment details */}
                    {memberAssessmentText[m.id] && (
                      <tr className="bg-emerald-50/20 dark:bg-emerald-950/5">
                        <td colSpan={5} className="px-6 py-4">
                          <div className="flex items-start space-x-2 text-xs border-l-2 border-emerald-500 pl-3">
                            <Info size={14} className="text-emerald-500 mt-0.5 shrink-0" />
                            <p className="text-slate-600 dark:text-slate-300 italic font-medium leading-relaxed">
                              {memberAssessmentText[m.id]}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {members.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 dark:text-slate-600 italic">
                    No active members available. Please add members in the Member tab or seed sandbox data above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AIForecast;
