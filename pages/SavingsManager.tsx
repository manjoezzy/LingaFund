import React, { useState, useMemo } from 'react';
import { 
  PiggyBank, 
  Plus, 
  Search, 
  TrendingUp, 
  Wallet, 
  DollarSign, 
  Sparkles, 
  Award, 
  ChevronRight, 
  Info, 
  History, 
  User, 
  Filter, 
  ArrowUpRight,
  TrendingDown,
  Gift,
  Coins,
  RefreshCw
} from 'lucide-react';
import { Member, TransactionType } from '../types';
import { StorageService } from '../services/storage';
import { FinanceEngine } from '../services/finance';
import { useToast } from '../components/Toast';
import { AutoFitText } from '../components/AutoFitText';

interface SavingsManagerProps {
  members: Member[];
  onRefresh: () => void;
}

const SavingsManager: React.FC<SavingsManagerProps> = ({ members, onRefresh }) => {
  const { showToast } = useToast();
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('Weekly Savings Deposit');
  const [isProcessing, setIsProcessing] = useState(false);
  const [leaderboardSearch, setLeaderboardSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'PLATINUM' | 'GOLD' | 'SILVER'>('ALL');

  // Trigger all members to save states
  const [bulkAmount, setBulkAmount] = useState('25');
  const [isTriggering, setIsTriggering] = useState(false);
  const [triggerSuccess, setTriggerSuccess] = useState(false);
  const [autoCollect, setAutoCollect] = useState(true);

  // Missed savings posting states
  const [isMissedSavings, setIsMissedSavings] = useState(false);
  const currentMonthName = useMemo(() => {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June', 
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return months[new Date().getMonth()];
  }, []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthName);
  const [selectedWeek, setSelectedWeek] = useState('Week 1');

  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const weeksList = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Full Month'];

  const formatInputWithCommas = (val: string): string => {
    let clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) {
      clean = parts[0] + '.' + parts.slice(1).join('');
    }
    const freshParts = clean.split('.');
    let integerPart = freshParts[0];
    const decimalPart = freshParts.length > 1 ? freshParts[1] : null;
    integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (decimalPart !== null) {
      return integerPart + '.' + decimalPart.slice(0, 2);
    }
    return integerPart;
  };

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  const handleTriggerAllMembersToSave = (e: React.FormEvent) => {
    e.preventDefault();
    const triggerValue = parseFloat(bulkAmount.replace(/,/g, ''));
    if (isNaN(triggerValue) || triggerValue <= 0) {
      showToast('Please enter a valid positive bulk savings amount.', 'warning');
      return;
    }

    const activeMembers = members.filter(m => m.status === 'ACTIVE');
    if (activeMembers.length === 0) {
      showToast('No active cooperative members found to trigger.', 'warning');
      return;
    }

    setIsTriggering(true);
    setTriggerSuccess(false);

    setTimeout(() => {
      // Create SMS notifications logs for SMS outbox audit
      const smsLogs = localStorage.getItem('saccora_sms_logs');
      const parsedSms = smsLogs ? JSON.parse(smsLogs) : [];
      
      const newSmsEntries = activeMembers.map(m => ({
        id: `sms-trigger-${Date.now()}-${m.id.slice(-4)}`,
        timestamp: new Date().toISOString(),
        recipient: m.name,
        phone: m.phone,
        message: `Saccora Prompt: Please confirm payment of $${triggerValue} weekly savings contribution on your mobile wallet. Ref: GRPSAVE-${new Date().getFullYear()}`,
        status: 'DELIVERED',
        provider: "Saccora SMS Trigger Daemon"
      }));

      localStorage.setItem('saccora_sms_logs', JSON.stringify([...newSmsEntries, ...parsedSms]));

      // If autoCollect is enabled, we automatically execute simulated STK push success and map to virtual balances!
      if (autoCollect) {
        const txs = StorageService.getTransactions();
        const updatedMembers = members.map(m => {
          if (m.status === 'ACTIVE') {
            const newTx = {
              id: `tx-bulk-${Date.now()}-${m.id.slice(-4)}`,
              memberId: m.id,
              date: new Date().toISOString(),
              type: TransactionType.SAVINGS,
              amount: triggerValue,
              description: `MoMo Group Trigger (Automated Collection)`,
              balanceAfter: m.totalSavings + triggerValue
            };
            txs.push(newTx);
            return {
              ...m,
              totalSavings: m.totalSavings + triggerValue
            };
          }
          return m;
        });

        StorageService.saveMembers(updatedMembers);
        StorageService.saveTransactions(txs);
      }

      setIsTriggering(false);
      setTriggerSuccess(true);
      showToast(`Group savings trigger successfully sent to ${activeMembers.length} active members!`, 'success');
      onRefresh();
    }, 1500);
  };

  const loans = useMemo(() => StorageService.getLoans(), [members]);
  const transactions = useMemo(() => StorageService.getTransactions(), [members]);

  // Compute portfolio-wide metrics
  const portfolioMetrics = useMemo(() => {
    const total = members.reduce((sum, m) => sum + (m.totalSavings || 0), 0);
    const avg = members.length > 0 ? total / members.length : 0;
    
    // Platinum: >= $2000, Gold: $1000 - $1999, Silver: < $1000
    const highContributors = members.filter(m => (m.totalSavings || 0) >= 1500).length;
    const highRatio = members.length > 0 ? (highContributors / members.length) * 100 : 0;

    const totalTransactions = transactions.filter(t => t.type === TransactionType.SAVINGS).length;
    const totalInterestPool = FinanceEngine.calculateTotalSaccoInterestPool(loans, transactions);

    return { total, avg, highRatio, totalTransactions, totalInterestPool };
  }, [members, loans, transactions]);

  // Pre-calculate member interest map to prevent heavy recalculated loop during render
  const memberInterestMap = useMemo(() => {
    const pool = portfolioMetrics.totalInterestPool;
    const map = new Map<string, number>();
    for (const m of members) {
      map.set(m.id, FinanceEngine.calculateMemberInterestEarned(m, members, loans, transactions, pool));
    }
    return map;
  }, [members, loans, transactions, portfolioMetrics.totalInterestPool]);

  const handleDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId || !amount) return;

    setIsProcessing(true);
    const member = members.find(m => m.id === selectedMemberId);
    if (!member) {
      setIsProcessing(false);
      return;
    }

    const depositAmount = parseFloat(amount.replace(/,/g, ''));
    if (isNaN(depositAmount) || depositAmount <= 0) {
      showToast('Please enter a valid positive deposit amount.', 'warning');
      setIsProcessing(false);
      return;
    }

    const finalDescription = isMissedSavings 
      ? `Missed Savings Deposit - ${selectedMonth} (${selectedWeek})`
      : description;

    const transaction = FinanceEngine.createTransaction(
      member.id,
      TransactionType.SAVINGS,
      depositAmount,
      finalDescription,
      member.totalSavings
    );

    // Update Transactions
    const txs = StorageService.getTransactions();
    StorageService.saveTransactions([...txs, transaction]);

    // Update Member
    const updatedMembers = members.map(m => {
      if (m.id === member.id) {
        return { ...m, totalSavings: m.totalSavings + depositAmount };
      }
      return m;
    });
    StorageService.saveMembers(updatedMembers);

    showToast(`Successfully deposited $${formatInputWithCommas(depositAmount.toFixed(2))} for ${member.name}.`, 'success');
    setAmount('');
    setSelectedMemberId('');
    setIsMissedSavings(false);
    setIsProcessing(false);
    onRefresh();
  };

  const setQuickAmount = (val: number) => {
    setAmount(val.toString());
  };

  // Get tier classification
  const getSavingsTier = (savings: number = 0) => {
    const val = savings || 0;
    if (val >= 2500) return { name: 'Platinum Elite', color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20', raw: 'PLATINUM' };
    if (val >= 1200) return { name: 'Gold Contributor', color: 'text-amber-500 bg-amber-500/10 border-amber-500/20', raw: 'GOLD' };
    return { name: 'Silver Member', color: 'text-slate-500 bg-slate-500/10 border-slate-500/20', raw: 'SILVER' };
  };

  // Process leaderboard list
  const processedLeaderboard = useMemo(() => {
    if (!Array.isArray(members)) return [];
    return members
      .map(m => {
        const tier = getSavingsTier(m.totalSavings);
        return { ...m, tier };
      })
      .filter(m => {
        const nameStr = m.name || '';
        const memberIdStr = m.memberId || '';
        const matchesSearch = nameStr.toLowerCase().includes(leaderboardSearch.toLowerCase()) || memberIdStr.toLowerCase().includes(leaderboardSearch.toLowerCase());
        const matchesTier = tierFilter === 'ALL' || m.tier.raw === tierFilter;
        return matchesSearch && matchesTier;
      })
      .sort((a, b) => (b.totalSavings || 0) - (a.totalSavings || 0));
  }, [members, leaderboardSearch, tierFilter]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Premium Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-2">
          <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
            <PiggyBank size={16} />
            <span>Aggregate Liquidity Core</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight">Savings Vault</h1>
          <p className="text-slate-300 max-w-xl text-sm leading-relaxed">
            Manage deposit allocations, oversee systemic savings expansion metrics, and track high-tier cooperative member contributions.
          </p>
        </div>

        <div className="bg-white/5 border border-white/10 px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl shrink-0 flex items-center space-x-3 sm:space-x-4 max-w-full min-w-0">
          <div className="p-2.5 sm:p-3 bg-indigo-500/20 rounded-xl text-indigo-400 shrink-0">
            <TrendingUp size={22} className="sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Capitalization</span>
            <AutoFitText 
              text={formatter.format(portfolioMetrics.total)} 
              minFontSizeRem={0.75} 
              maxFontSizeRem={1.25} 
              className="text-indigo-400" 
            />
          </div>
        </div>
      </div>

      {/* Dynamic Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-md relative overflow-hidden group hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="absolute right-0 top-0 w-16 h-16 bg-emerald-500/5 rounded-bl-full pointer-events-none"></div>
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5 leading-snug truncate">Total Assets Pool</span>
            <AutoFitText 
              text={formatter.format(portfolioMetrics.total)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.875} 
              className="text-slate-900 dark:text-white py-0.5" 
            />
          </div>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-3 flex items-center shrink-0">
            <ArrowUpRight size={14} className="mr-1 shrink-0" /> Core system liquidity
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-md relative overflow-hidden group hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="absolute right-0 top-0 w-16 h-16 bg-blue-500/5 rounded-bl-full pointer-events-none"></div>
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5 leading-snug truncate">Average Savings</span>
            <AutoFitText 
              text={formatter.format(portfolioMetrics.avg)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.875} 
              className="text-slate-900 dark:text-white py-0.5" 
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-3 shrink-0">Per active cooperative member</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-md relative overflow-hidden group hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="absolute right-0 top-0 w-16 h-16 bg-indigo-500/5 rounded-bl-full pointer-events-none"></div>
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5 leading-snug truncate">Prime Contributor Ratio</span>
            <AutoFitText 
              text={`${portfolioMetrics.highRatio.toFixed(1)}%`} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.875} 
              className="text-slate-900 dark:text-white py-0.5" 
            />
          </div>
          <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold mt-3 flex items-center shrink-0">
            <Award size={14} className="mr-1 shrink-0" /> Over $1,500 milestone
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-md relative overflow-hidden group hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="absolute right-0 top-0 w-16 h-16 bg-amber-500/5 rounded-bl-full pointer-events-none"></div>
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5 leading-snug truncate">Savings Transactions</span>
            <AutoFitText 
              text={portfolioMetrics.totalTransactions} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.875} 
              className="text-slate-900 dark:text-white py-0.5" 
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-3 shrink-0">Deposits processed to date</p>
        </div>
      </div>

      {/* Main Layout Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Post Deposit Card (Left) */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-2xl text-emerald-500">
                <Coins size={22} />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Post Deposit Allocation</h3>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Ledger deposit mechanism</p>
              </div>
            </div>

            <form onSubmit={handleDeposit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Select Member Account</label>
                <select 
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm font-semibold"
                  value={selectedMemberId}
                  onChange={e => setSelectedMemberId(e.target.value)}
                  required
                >
                  <option value="">Choose a member profile...</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.memberId})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Deposit Amount ($)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-extrabold text-base">$</span>
                  <input 
                    type="text"
                    inputMode="decimal"
                    required
                    className="w-full pl-8 pr-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none text-lg font-black transition-all"
                    value={amount}
                    onChange={e => setAmount(formatInputWithCommas(e.target.value))}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Accounting Narrative</label>
                <select 
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-xs font-semibold"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                >
                  <option value="Weekly Savings Deposit">Weekly Savings Deposit</option>
                  <option value="Monthly Savings Contribution">Monthly Savings Contribution</option>
                  <option value="Voluntary Share Allocation">Voluntary Share Allocation</option>
                  <option value="Initial Enrollment Share Deposit">Initial Enrollment Deposit</option>
                </select>
              </div>

              {/* Missed / Backdated Savings selector */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Post as Missed/Backdated?</span>
                    <span className="text-[9px] text-slate-400 block leading-none">Pick target week/month</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMissedSavings(!isMissedSavings)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isMissedSavings ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        isMissedSavings ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {isMissedSavings && (
                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl animate-in slide-in-from-top-1 duration-250">
                    <div>
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1">Target Month</label>
                      <select
                        className="w-full px-2.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-white rounded-xl focus:ring-1 focus:ring-emerald-500 outline-none text-[10px] font-bold"
                        value={selectedMonth}
                        onChange={e => setSelectedMonth(e.target.value)}
                      >
                        {monthsList.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1">Target Week</label>
                      <select
                        className="w-full px-2.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-white rounded-xl focus:ring-1 focus:ring-emerald-500 outline-none text-[10px] font-bold"
                        value={selectedWeek}
                        onChange={e => setSelectedWeek(e.target.value)}
                      >
                        {weeksList.map(w => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <button 
                type="submit" 
                disabled={isProcessing}
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold py-3.5 px-4 rounded-2xl shadow-lg transition-transform hover:scale-[1.01] flex items-center justify-center space-x-2 disabled:opacity-50 text-xs uppercase tracking-widest whitespace-nowrap"
              >
                <Plus size={16} className="shrink-0" />
                <span>Post Ledger Savings</span>
              </button>
            </form>

            <div className="bg-indigo-50/50 dark:bg-indigo-950/20 p-4 border border-indigo-100/50 dark:border-indigo-900/20 rounded-2xl flex items-start space-x-2">
              <Info size={14} className="text-indigo-500 shrink-0 mt-0.5" />
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                Depositing savings directly improves a member's <b>Internal Trust Score</b> and expands their borrowing capacity multiplier.
              </p>
            </div>
          </div>

          {/* New Group Bulk Savings Trigger Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-6 text-left">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="bg-indigo-500/10 border border-indigo-500/20 p-2.5 rounded-2xl text-indigo-500">
                <Sparkles size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Group Savings Trigger</h3>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Mass contribution engine</p>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Broadcast systemic payment prompts to all active cooperative members. Triggers immediate mobile money STK wallet prompts and SMS requests.
            </p>

            <form onSubmit={handleTriggerAllMembersToSave} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Contribution Target per Member ($)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black text-xs">$</span>
                  <input 
                    type="text"
                    inputMode="decimal"
                    required
                    className="w-full pl-8 pr-4 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-bold font-mono transition-all"
                    value={bulkAmount}
                    onChange={e => setBulkAmount(formatInputWithCommas(e.target.value))}
                    placeholder="25.00"
                  />
                </div>
              </div>

              {/* Auto collect toggle */}
              <div className="flex items-start p-3 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 rounded-2xl cursor-pointer hover:bg-slate-100/50 transition-all">
                <input
                  type="checkbox"
                  id="autoCollect"
                  className="mt-1 mr-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  checked={autoCollect}
                  onChange={e => setAutoCollect(e.target.checked)}
                />
                <label htmlFor="autoCollect" className="cursor-pointer">
                  <span className="text-xs font-black text-slate-800 dark:text-white block">Auto-Approve MoMo Pushes</span>
                  <span className="text-[9px] text-slate-400 mt-0.5 block leading-tight">Simulate cellular payment authorizations and credit the virtual balances instantly.</span>
                </label>
              </div>

              <button 
                type="submit" 
                disabled={isTriggering}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-50 text-xs uppercase tracking-widest"
              >
                {isTriggering ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" />
                    <span>Broadcasting payment requests...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} />
                    <span>Trigger All Members to Save</span>
                  </>
                )}
              </button>
            </form>

            {triggerSuccess && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-400 text-[10px] leading-relaxed rounded-xl font-semibold animate-in zoom-in-95 duration-250">
                🚀 Successfully broadcasted weekly savings targets! {autoCollect ? 'Virtual balances of all active members have been credited instantly.' : 'STK wallet prompts sent to all member cellular addresses.'} Check SMS outbox log for transaction telemetry!
              </div>
            )}
          </div>
        </div>

        {/* Savings Leaderboard Card (Right) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800/80 overflow-hidden">
            
            {/* Header controls */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
                    <Award size={20} className="mr-2 text-indigo-500" />
                    Tiered Contribution Board
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Sort and track milestone contribution metrics</p>
                </div>

                <div className="flex p-1 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-800/80 shrink-0">
                  <button
                    onClick={() => setTierFilter('ALL')}
                    className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all uppercase tracking-wider ${
                      tierFilter === 'ALL' 
                        ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-800 dark:text-white' 
                        : 'text-slate-500'
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setTierFilter('PLATINUM')}
                    className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all uppercase tracking-wider ${
                      tierFilter === 'PLATINUM' 
                        ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-850 dark:text-white' 
                        : 'text-slate-500'
                    }`}
                  >
                    Platinum
                  </button>
                  <button
                    onClick={() => setTierFilter('GOLD')}
                    className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all uppercase tracking-wider ${
                      tierFilter === 'GOLD' 
                        ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-850 dark:text-white' 
                        : 'text-slate-500'
                    }`}
                  >
                    Gold
                  </button>
                </div>
              </div>

              {/* Leaderboard search */}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Filter contributor leaderboard by name..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-semibold"
                  value={leaderboardSearch}
                  onChange={(e) => setLeaderboardSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                    <th className="px-6 py-4">Cooperative Contributor</th>
                    <th className="px-6 py-4">Current Assets Pool</th>
                    <th className="px-6 py-4">Interest Earned</th>
                    <th className="px-6 py-4">Milestone Progress</th>
                    <th className="px-6 py-4 text-right">Class Tier Badge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {processedLeaderboard.map((m, idx) => {
                    // milestone target: $2,500
                    const target = 2500;
                    const progressRatio = Math.min(100, ((m.totalSavings || 0) / target) * 100);
                    const memberInterest = memberInterestMap.get(m.id) || 0;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group">
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-600">
                              #{idx + 1}
                            </span>
                            <div>
                              <p className="font-extrabold text-slate-800 dark:text-slate-100 group-hover:text-indigo-500 transition-colors">
                                {m.name}
                              </p>
                              <p className="text-[10px] font-mono font-bold text-slate-400">{m.memberId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {formatter.format(m.totalSavings)}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          +{formatter.format(memberInterest)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-1.5 max-w-[120px]">
                            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-gradient-to-r from-emerald-500 to-indigo-500 h-full rounded-full transition-all duration-500" 
                                style={{ width: `${progressRatio}%` }}
                              />
                            </div>
                            <span className="text-[9px] text-slate-400 block font-semibold">
                              {progressRatio.toFixed(0)}% of $2,500
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider border ${m.tier.color}`}>
                            {m.tier.name}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {processedLeaderboard.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-16 text-center text-slate-400 dark:text-slate-500 italic">
                        No contributor profiles matching current filters found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SavingsManager;
