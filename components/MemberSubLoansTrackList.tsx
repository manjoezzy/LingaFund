import React, { useState, useMemo } from 'react';
import { 
  HandCoins, 
  RotateCw, 
  History, 
  Calendar, 
  Wallet, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  X as CloseIcon, 
  Info, 
  ChevronRight,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ShieldAlert,
  FileText,
  Search,
  Filter,
  ArrowUpDown,
  Printer,
  Layers,
  Sparkles,
  Copy,
  Check,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { Member, Loan, LoanStatus, RolloverRecord } from '../types';
import { StorageService } from '../services/storage';
import { AutoFitText } from './AutoFitText';

interface MemberSubLoansTrackListProps {
  member: Member;
  loans: Loan[];
  onRefresh: () => void;
  showToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onOpenSchedule?: (loan: Loan) => void;
  onOpenRepay?: (loan: Loan) => void;
}

export const MemberSubLoansTrackList: React.FC<MemberSubLoansTrackListProps> = ({
  member,
  loans,
  onRefresh,
  showToast,
  onOpenSchedule,
  onOpenRepay
}) => {
  // Main Sub-Loan History Modal state
  const [showSubLoanHistoryModal, setShowSubLoanHistoryModal] = useState(false);
  const [isInlineExpanded, setIsInlineExpanded] = useState(false);

  // Filter & Search inside Sub-Loan History
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'ACTIVE' | 'SETTLED' | 'ROLLOVERS'>('ALL');
  const [historySearch, setHistorySearch] = useState('');
  const [historySort, setHistorySort] = useState<'date-desc' | 'date-asc' | 'balance-desc' | 'principal-desc'>('date-desc');
  const [historyViewMode, setHistoryViewMode] = useState<'grid' | 'table'>('grid');
  const [copiedLoanId, setCopiedLoanId] = useState<string | null>(null);

  // Sub-actions modal states
  const [showManualModal, setShowManualModal] = useState(false);
  const [selectedLoanForRollover, setSelectedLoanForRollover] = useState<Loan | null>(null);
  const [manualNote, setManualNote] = useState('Manual Loan Rollover effected by Officer');
  const [manualRate, setManualRate] = useState('');

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedLoanForHistory, setSelectedLoanForHistory] = useState<Loan | null>(null);

  const [showMergeModal, setShowMergeModal] = useState(false);
  const [selectedLoansToMerge, setSelectedLoansToMerge] = useState<string[]>([]);
  const [mergeNote, setMergeNote] = useState('Officer initiated loan consolidation merge');

  const [showMergeHistoryModal, setShowMergeHistoryModal] = useState(false);
  const [selectedLoanForMergeHistory, setSelectedLoanForMergeHistory] = useState<Loan | null>(null);

  // Overall Loan Cascading Repayment Modal State
  const [showCascadingRepayModal, setShowCascadingRepayModal] = useState(false);
  const [repayAmountInput, setRepayAmountInput] = useState('');
  const [repayNoteInput, setRepayNoteInput] = useState('Consolidated Overall Loan Repayment');
  const [repayDueDateInput, setRepayDueDateInput] = useState('');

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // Filter loans for this specific member
  const memberLoans = useMemo(() => {
    return loans.filter(l => {
      if (!l) return false;
      const mId = (member.id || '').toLowerCase();
      const mCode = (member.memberId || '').toLowerCase();
      const mName = (member.name || '').toLowerCase();

      const lMemberId = (l.memberId || '').toLowerCase();
      const lMemberName = (l.memberName || '').toLowerCase();

      return (
        (mId && lMemberId === mId) ||
        (mCode && lMemberId === mCode) ||
        (mName && lMemberName === mName)
      );
    }).sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
  }, [loans, member]);

  // Consolidated financial metrics
  const activeSubLoans = useMemo(() => {
    return memberLoans.filter(l => l.status === LoanStatus.ACTIVE || (l.totalPayable - l.paidAmount) > 0);
  }, [memberLoans]);

  const paidSubLoans = useMemo(() => {
    return memberLoans.filter(l => l.status === LoanStatus.PAID || (l.totalPayable - l.paidAmount) <= 0);
  }, [memberLoans]);

  const totalConsolidatedOutstanding = useMemo(() => {
    return activeSubLoans.reduce((sum, l) => sum + Math.max(0, l.totalPayable - l.paidAmount), 0);
  }, [activeSubLoans]);

  const totalPrincipalAcquired = useMemo(() => {
    return memberLoans.reduce((sum, l) => sum + (l.principal || 0), 0);
  }, [memberLoans]);

  const totalPayableAcquired = useMemo(() => {
    return memberLoans.reduce((sum, l) => sum + (l.totalPayable || 0), 0);
  }, [memberLoans]);

  const totalPaidAmount = useMemo(() => {
    return memberLoans.reduce((sum, l) => sum + (l.paidAmount || 0), 0);
  }, [memberLoans]);

  const overallRepaymentRatio = totalPayableAcquired > 0 
    ? Math.min(100, (totalPaidAmount / totalPayableAcquired) * 100) 
    : 0;

  // Active loans sorted chronologically for waterfall priority indexing
  const chronologicalActiveLoans = useMemo(() => {
    return [...activeSubLoans].sort((a, b) => new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime());
  }, [activeSubLoans]);

  const rolloverOrMergedCount = useMemo(() => {
    return memberLoans.filter(l => 
      (l.rolloverHistory && l.rolloverHistory.length > 0) || 
      (l.mergedHistory && l.mergedHistory.length > 0) ||
      (l.rolloverCount && l.rolloverCount > 0)
    ).length;
  }, [memberLoans]);

  // Filtered and sorted sub-loans for the History view
  const filteredHistoryLoans = useMemo(() => {
    return memberLoans.filter(loan => {
      const remaining = Math.max(0, loan.totalPayable - loan.paidAmount);
      const isPaid = loan.status === LoanStatus.PAID || remaining <= 0;

      if (historyFilter === 'ACTIVE' && isPaid) return false;
      if (historyFilter === 'SETTLED' && !isPaid) return false;
      if (historyFilter === 'ROLLOVERS') {
        const hasRollover = (loan.rolloverCount && loan.rolloverCount > 0) || (loan.rolloverHistory && loan.rolloverHistory.length > 0);
        const hasMerged = loan.mergedHistory && loan.mergedHistory.length > 0;
        if (!hasRollover && !hasMerged) return false;
      }

      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        const refMatch = loan.id.toLowerCase().includes(q);
        const purposeMatch = (loan.purpose || '').toLowerCase().includes(q);
        const principalMatch = loan.principal.toString().includes(q);
        const typeMatch = (loan.interestType || '').toLowerCase().includes(q);
        if (!refMatch && !purposeMatch && !principalMatch && !typeMatch) return false;
      }

      return true;
    }).sort((a, b) => {
      if (historySort === 'date-desc') {
        return new Date(b.startDate || 0).getTime() - new Date(a.startDate || 0).getTime();
      }
      if (historySort === 'date-asc') {
        return new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime();
      }
      if (historySort === 'balance-desc') {
        const remA = Math.max(0, a.totalPayable - a.paidAmount);
        const remB = Math.max(0, b.totalPayable - b.paidAmount);
        return remB - remA;
      }
      if (historySort === 'principal-desc') {
        return (b.principal || 0) - (a.principal || 0);
      }
      return 0;
    });
  }, [memberLoans, historyFilter, historySearch, historySort]);

  const getRolloverTimerInfo = (loan: Loan) => {
    const refDateStr = loan.lastRolloverDate || loan.startDate;
    if (!refDateStr) return { daysElapsed: 0, daysRemaining: 31, isOverdue: false, refDateStr: '' };

    const refDate = new Date(refDateStr);
    const diffMs = Date.now() - refDate.getTime();
    const daysElapsed = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const daysRemaining = Math.max(0, 31 - daysElapsed);
    const isOverdue = daysElapsed >= 31;

    return { daysElapsed, daysRemaining, isOverdue, refDateStr };
  };

  const handleCopyLoanRef = (loanId: string) => {
    navigator.clipboard.writeText(loanId);
    setCopiedLoanId(loanId);
    if (showToast) showToast(`Loan reference #${loanId.slice(0, 8).toUpperCase()} copied!`, 'info');
    setTimeout(() => setCopiedLoanId(null), 2000);
  };

  const handleExecuteManualRollover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanForRollover) return;

    const rate = manualRate ? parseFloat(manualRate) : selectedLoanForRollover.interestRate;
    const result = StorageService.processManualRollover(
      selectedLoanForRollover.id,
      manualNote || 'Manual Loan Rollover effected by Officer',
      rate
    );

    if (result.success) {
      if (showToast) showToast(result.message, 'success');
      setShowManualModal(false);
      setSelectedLoanForRollover(null);
      onRefresh();
    } else {
      if (showToast) showToast(result.message, 'error');
    }
  };

  const handleExecuteConsolidation = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLoansToMerge.length < 2) {
      if (showToast) showToast('Please select at least 2 active loans to consolidate.', 'error');
      return;
    }

    const result = StorageService.consolidateMemberLoans(
      member.id,
      selectedLoansToMerge,
      mergeNote
    );

    if (result.success) {
      if (showToast) showToast(result.message, 'success');
      setShowMergeModal(false);
      setSelectedLoansToMerge([]);
      onRefresh();
    } else {
      if (showToast) showToast(result.message, 'error');
    }
  };

  const handleExecuteCascadingPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(repayAmountInput);
    if (isNaN(amt) || amt <= 0) {
      if (showToast) showToast('Please enter a valid repayment amount greater than 0.', 'error');
      return;
    }

    const memberKey = member.id || member.memberId || member.name;
    const result = StorageService.processCascadingLoanPayment(
      memberKey,
      amt,
      repayNoteInput || 'Consolidated Overall Loan Repayment',
      repayDueDateInput || undefined
    );

    if (result.success) {
      if (showToast) showToast(result.message, 'success');
      setShowCascadingRepayModal(false);
      setRepayAmountInput('');
      setRepayNoteInput('Consolidated Overall Loan Repayment');
      setRepayDueDateInput('');
      if (onRefresh) onRefresh();
    } else {
      if (showToast) showToast(result.message, 'error');
    }
  };

  const simulateWaterfallPayment = (inputAmt: number) => {
    let pool = isNaN(inputAmt) ? 0 : Math.max(0, inputAmt);
    const sortedActive = [...chronologicalActiveLoans];
    
    return sortedActive.map(loan => {
      const remainingBefore = Math.max(0, (loan.totalPayable || 0) - (loan.paidAmount || 0));
      const applyAmt = Math.min(pool, remainingBefore);
      pool -= applyAmt;
      const remainingAfter = Math.max(0, remainingBefore - applyAmt);
      const willBeSettled = remainingAfter <= 0;
      return {
        loan,
        remainingBefore,
        applyAmt,
        remainingAfter,
        willBeSettled
      };
    });
  };

  const handlePrintMemberStatement = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* OVERALL CONSOLIDATED LOAN CARD */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-rose-950 text-white rounded-3xl p-6 sm:p-7 shadow-xl border border-slate-800 relative overflow-hidden transition-all hover:border-slate-700">
        <div className="absolute top-0 right-0 w-72 h-72 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2 text-rose-400 font-bold uppercase tracking-widest text-[10px]">
              <ShieldAlert size={14} />
              <span>Consolidated Credit Facility</span>
            </div>
            <div className="flex items-center space-x-3">
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">{member.name}</h3>
              <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                totalConsolidatedOutstanding === 0 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' 
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
              }`}>
                {totalConsolidatedOutstanding === 0 ? (
                  <>
                    <CheckCircle2 size={11} />
                    <span>Cleared</span>
                  </>
                ) : (
                  <>
                    <Clock size={11} className="animate-pulse" />
                    <span>Active Liability</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs font-mono font-bold text-slate-400">
              Member ID: <span className="text-slate-200">{member.memberId}</span> • Sub-Loans: <span className="text-white font-black">{memberLoans.length} Total</span> ({activeSubLoans.length} Active, {paidSubLoans.length} Settled)
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/10 flex flex-col justify-center min-w-[200px]">
              <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">Total Consolidated Debt</span>
              <AutoFitText 
                text={formatter.format(totalConsolidatedOutstanding)} 
                minFontSizeRem={0.8} 
                maxFontSizeRem={1.75} 
                className="text-rose-400 py-0.5 font-black" 
              />
              <span className="text-[10px] text-slate-300 font-semibold mt-0.5">
                {activeSubLoans.length} active obligation{activeSubLoans.length === 1 ? '' : 's'}
              </span>
            </div>

            {/* ACTION BUTTONS GROUP */}
            <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
              {/* PRIMARY SUB-LOAN HISTORY BUTTON */}
              <button
                onClick={() => {
                  setHistoryFilter('ALL');
                  setHistorySearch('');
                  setShowSubLoanHistoryModal(true);
                }}
                className="flex-1 sm:flex-none px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-indigo-950/40 flex items-center justify-center space-x-2 border border-indigo-400/30 active:scale-95 group"
                title="Open comprehensive organized sub-loan history, amortization blueprints, and audit logs"
              >
                <History size={16} className="text-indigo-200 group-hover:rotate-12 transition-transform" />
                <span>Sub-Loan History</span>
                <span className="bg-indigo-900/80 text-indigo-200 font-mono text-[10px] px-2 py-0.5 rounded-full font-bold">
                  {memberLoans.length}
                </span>
              </button>

              {/* OVERALL REPAYMENT BUTTON */}
              {totalConsolidatedOutstanding > 0 && (
                <button
                  onClick={() => {
                    setRepayAmountInput('');
                    setShowCascadingRepayModal(true);
                  }}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-950/30 flex items-center justify-center space-x-2 border border-emerald-400/30 active:scale-95"
                  title="Make payment against overall balance (cascades oldest to newest)"
                >
                  <Wallet size={15} />
                  <span>Make Repayment</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* METRICS STRIP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10 text-xs">
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <span className="text-[9px] text-slate-400 uppercase font-bold block">Total Capital Acquired</span>
            <span className="font-mono font-extrabold text-white text-sm mt-0.5 block">{formatter.format(totalPrincipalAcquired)}</span>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <span className="text-[9px] text-slate-400 uppercase font-bold block">Total Liability Payable</span>
            <span className="font-mono font-extrabold text-slate-200 text-sm mt-0.5 block">{formatter.format(totalPayableAcquired)}</span>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <span className="text-[9px] text-slate-400 uppercase font-bold block">Total Repaid to Date</span>
            <span className="font-mono font-extrabold text-emerald-400 text-sm mt-0.5 block">{formatter.format(totalPaidAmount)}</span>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <span className="text-[9px] text-slate-400 uppercase font-bold block">Repayment Progress</span>
            <div className="flex items-center space-x-2 mt-1">
              <div className="flex-1 bg-white/10 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${overallRepaymentRatio}%` }}
                />
              </div>
              <span className="font-mono font-black text-xs text-white">{overallRepaymentRatio.toFixed(0)}%</span>
            </div>
          </div>
        </div>

        {/* BOTTOM UTILITY ROW */}
        <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2 text-[10px] text-purple-200/90 font-medium">
            <Info size={13} className="text-purple-400 shrink-0" />
            <span>
              <strong>Cascading Settlement:</strong> Global payments automatically settle the oldest active sub-loan first.
            </span>
          </div>

          <div className="flex items-center space-x-2">
            {activeSubLoans.length >= 2 && (
              <button
                onClick={() => {
                  setSelectedLoansToMerge(activeSubLoans.map(l => l.id));
                  setShowMergeModal(true);
                }}
                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center space-x-1"
                title="Combine multiple active sub-loans into a single active loan"
              >
                <RotateCw size={12} />
                <span>Merge Active Loans ({activeSubLoans.length})</span>
              </button>
            )}

            {/* QUICK INLINE EXPAND TOGGLE */}
            <button
              onClick={() => setIsInlineExpanded(!isInlineExpanded)}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-slate-200 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center space-x-1 border border-white/10"
            >
              <span>{isInlineExpanded ? 'Hide Quick List' : 'Quick Inline List'}</span>
              {isInlineExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>
        </div>
      </div>

      {/* QUICK INLINE COMPACT LIST (OPTIONAL TOGGLE) */}
      {isInlineExpanded && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-md space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Layers size={14} className="text-indigo-500" />
              Quick Sub-Loans Summary ({memberLoans.length})
            </h5>
            <button
              onClick={() => {
                setShowSubLoanHistoryModal(true);
              }}
              className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>Open Detailed Sub-Loan History</span>
              <ChevronRight size={12} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {memberLoans.map((loan, idx) => {
              const remaining = Math.max(0, loan.totalPayable - loan.paidAmount);
              const isPaid = loan.status === LoanStatus.PAID || remaining <= 0;
              const { daysRemaining, isOverdue } = getRolloverTimerInfo(loan);
              const isOldestActive = chronologicalActiveLoans.length > 0 && chronologicalActiveLoans[0].id === loan.id;

              return (
                <div 
                  key={loan.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-2 transition-all ${
                    isPaid
                      ? 'bg-slate-50/60 dark:bg-slate-850/40 border-slate-200 dark:border-slate-800 opacity-80'
                      : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-750 shadow-xs'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          #{loan.id.slice(0, 8).toUpperCase()}
                        </span>
                        {isOldestActive && (
                          <span className="px-1.5 py-0.2 text-[8px] font-black uppercase bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded">
                            Priority #1
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {new Date(loan.startDate).toLocaleDateString()} • {loan.interestRate}%/mo ({loan.interestType})
                      </span>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                      isPaid 
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                    }`}>
                      {isPaid ? 'Settled' : 'Active'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] border-t border-slate-100 dark:border-slate-800 pt-2">
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-bold">Principal</span>
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatter.format(loan.principal)}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-bold">Remaining</span>
                      <span className={`font-mono font-black ${isPaid ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {formatter.format(remaining)}
                      </span>
                    </div>
                  </div>

                  {/* Actions shortcut */}
                  <div className="flex items-center justify-end space-x-1 pt-1">
                    {onOpenSchedule && (
                      <button
                        onClick={() => onOpenSchedule(loan)}
                        className="p-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md"
                        title="Amortization Schedule"
                      >
                        <Calendar size={12} />
                      </button>
                    )}
                    {!isPaid && (
                      <button
                        onClick={() => {
                          setSelectedLoanForRollover(loan);
                          setManualRate(loan.interestRate.toString());
                          setManualNote(`Manual Loan Rollover requested on ${new Date().toLocaleDateString()}`);
                          setShowManualModal(true);
                        }}
                        className="px-1.5 py-0.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded font-bold text-[9px]"
                      >
                        Rollover
                      </button>
                    )}
                    {!isPaid && onOpenRepay && (
                      <button
                        onClick={() => onOpenRepay(loan)}
                        className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-[9px]"
                      >
                        Repay
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SMART & ORGANIZED SUB-LOAN HISTORY MODAL */}
      {/* ========================================================================= */}
      {showSubLoanHistoryModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-6xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-300">
            
            {/* MODAL HEADER */}
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-indigo-900/40 flex flex-wrap items-center justify-between gap-4 shrink-0">
              <div className="flex items-center space-x-3.5">
                <div className="p-3 bg-indigo-500/20 border border-indigo-500/30 rounded-2xl text-indigo-400 shadow-inner">
                  <History size={24} />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">
                      Sub-Loan History & Portfolio Exposure
                    </h3>
                    <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 bg-indigo-500/30 text-indigo-300 border border-indigo-400/30 rounded-full font-mono">
                      {memberLoans.length} Loans
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 font-medium mt-0.5">
                    Member: <span className="font-bold text-white">{member.name}</span> • ID: <span className="font-mono text-indigo-300">{member.memberId}</span> • Phone: {member.phone || 'N/A'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={handlePrintMemberStatement}
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-colors flex items-center space-x-1.5 border border-white/10"
                  title="Print member loan history statement"
                >
                  <Printer size={14} />
                  <span className="hidden sm:inline">Print Statement</span>
                </button>

                <button 
                  onClick={() => setShowSubLoanHistoryModal(false)}
                  className="p-2 text-slate-400 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
                  title="Close history modal"
                >
                  <CloseIcon size={20} />
                </button>
              </div>
            </div>

            {/* FINANCIAL HEALTH SUMMARY BANNER */}
            <div className="bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 p-4 sm:px-6 shrink-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Borrowed</span>
                  <span className="font-mono font-extrabold text-slate-800 dark:text-slate-200 text-sm">{formatter.format(totalPrincipalAcquired)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Payable</span>
                  <span className="font-mono font-extrabold text-slate-800 dark:text-slate-200 text-sm">{formatter.format(totalPayableAcquired)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Paid Back</span>
                  <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">{formatter.format(totalPaidAmount)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Current Outstanding Debt</span>
                  <span className="font-mono font-black text-rose-500 text-sm">{formatter.format(totalConsolidatedOutstanding)}</span>
                </div>
              </div>
            </div>

            {/* CONTROLS, FILTER TABS & SEARCH BAR */}
            <div className="p-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shrink-0">
              
              {/* FILTER SEGMENT TABS */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl">
                <button
                  onClick={() => setHistoryFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                    historyFilter === 'ALL'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>All Sub-Loans</span>
                  <span className="bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded-full text-[10px] font-mono">
                    {memberLoans.length}
                  </span>
                </button>

                <button
                  onClick={() => setHistoryFilter('ACTIVE')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                    historyFilter === 'ACTIVE'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>Active Obligations</span>
                  <span className="bg-rose-500/20 text-rose-600 dark:text-rose-400 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-extrabold">
                    {activeSubLoans.length}
                  </span>
                </button>

                <button
                  onClick={() => setHistoryFilter('SETTLED')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                    historyFilter === 'SETTLED'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>Settled / Paid Off</span>
                  <span className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-extrabold">
                    {paidSubLoans.length}
                  </span>
                </button>

                {rolloverOrMergedCount > 0 && (
                  <button
                    onClick={() => setHistoryFilter('ROLLOVERS')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                      historyFilter === 'ROLLOVERS'
                        ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>Rollovers & Merges</span>
                    <span className="bg-purple-500/20 text-purple-600 dark:text-purple-400 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-extrabold">
                      {rolloverOrMergedCount}
                    </span>
                  </button>
                )}
              </div>

              {/* SEARCH & SORT TOOLBAR */}
              <div className="flex items-center gap-2 flex-1 max-w-lg">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                  <input
                    type="text"
                    placeholder="Search by loan ref, purpose, principal..."
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {historySearch && (
                    <button
                      onClick={() => setHistorySearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <CloseIcon size={14} />
                    </button>
                  )}
                </div>

                {/* SORT SELECT */}
                <div className="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 shrink-0">
                  <ArrowUpDown size={13} className="text-slate-400 mr-1.5" />
                  <select
                    value={historySort}
                    onChange={(e) => setHistorySort(e.target.value as any)}
                    className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
                  >
                    <option value="date-desc">Newest First</option>
                    <option value="date-asc">Oldest First</option>
                    <option value="balance-desc">Highest Balance</option>
                    <option value="principal-desc">Highest Principal</option>
                  </select>
                </div>

                {/* VIEW SWITCHER */}
                <div className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    onClick={() => setHistoryViewMode('grid')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      historyViewMode === 'grid'
                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                    title="Grid Card View"
                  >
                    Cards
                  </button>
                  <button
                    onClick={() => setHistoryViewMode('table')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      historyViewMode === 'table'
                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                    title="Ledger Table View"
                  >
                    Table
                  </button>
                </div>
              </div>
            </div>

            {/* SCROLLABLE SUB-LOANS BODY */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 dark:bg-slate-900/50">
              
              {/* VIEW 1: ORGANIZED CARD GRID */}
              {historyViewMode === 'grid' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {filteredHistoryLoans.map((loan, idx) => {
                    const remaining = Math.max(0, loan.totalPayable - loan.paidAmount);
                    const isPaid = loan.status === LoanStatus.PAID || remaining <= 0;
                    const progress = loan.totalPayable > 0 ? Math.min(100, (loan.paidAmount / loan.totalPayable) * 100) : 0;
                    const { daysRemaining, isOverdue, daysElapsed } = getRolloverTimerInfo(loan);
                    
                    // Chronological waterfall priority index among active loans
                    const activeIndex = chronologicalActiveLoans.findIndex(al => al.id === loan.id);
                    const isOldestActive = activeIndex === 0;

                    return (
                      <div
                        key={loan.id}
                        className={`bg-white dark:bg-slate-950 rounded-2xl border transition-all p-5 flex flex-col justify-between relative overflow-hidden group ${
                          isPaid 
                            ? 'border-slate-200 dark:border-slate-800 opacity-90' 
                            : 'border-slate-200 dark:border-slate-800/90 hover:shadow-lg hover:border-indigo-400/40'
                        }`}
                      >
                        {/* Top Accent Strip */}
                        <div className={`absolute top-0 left-0 right-0 h-1.5 ${
                          isPaid 
                            ? 'bg-emerald-500' 
                            : isOldestActive 
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500' 
                              : 'bg-indigo-500'
                        }`} />

                        <div>
                          {/* Card Header */}
                          <div className="flex justify-between items-start mb-2.5 pt-1">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-mono font-black text-xs text-slate-800 dark:text-white">
                                #{loan.id.slice(0, 8).toUpperCase()}
                              </span>
                              <button
                                onClick={() => handleCopyLoanRef(loan.id)}
                                className="text-slate-400 hover:text-indigo-500 transition-colors p-1"
                                title="Copy full loan ID"
                              >
                                {copiedLoanId === loan.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                              </button>
                            </div>

                            <span className={`text-[9px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                              isPaid 
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                            }`}>
                              {isPaid ? 'Settled' : 'Active Liability'}
                            </span>
                          </div>

                          {/* Waterfall / Priority Badge for Active Loans */}
                          {!isPaid && (
                            <div className="mb-3">
                              {isOldestActive ? (
                                <div className="p-2 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-center justify-between text-[10px] text-amber-700 dark:text-amber-300 font-extrabold">
                                  <div className="flex items-center space-x-1.5">
                                    <Sparkles size={12} className="text-amber-500 animate-pulse" />
                                    <span>Waterfall Priority #1 (Next to Settle)</span>
                                  </div>
                                </div>
                              ) : activeIndex > 0 ? (
                                <div className="p-1.5 bg-slate-100 dark:bg-slate-850 rounded-xl text-[9px] text-slate-500 dark:text-slate-400 font-bold flex items-center space-x-1">
                                  <span>Waterfall Position: #{activeIndex + 1} in queue</span>
                                </div>
                              ) : null}
                            </div>
                          )}

                          {/* Loan Acquisition Info */}
                          <div className="text-xs text-slate-500 dark:text-slate-400 mb-3 space-y-0.5">
                            <div className="flex items-center space-x-1.5">
                              <Calendar size={12} className="text-slate-400" />
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {new Date(loan.startDate).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                              </span>
                              <span>• {loan.period} Month Term</span>
                            </div>
                            {loan.purpose && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 italic pt-0.5 font-medium">
                                "{loan.purpose}"
                              </p>
                            )}
                          </div>

                          {/* Financial Details Matrix */}
                          <div className="bg-slate-50 dark:bg-slate-900/90 rounded-xl p-3 border border-slate-100 dark:border-slate-800/80 mb-3 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-[9px] text-slate-400 uppercase font-bold block">Disbursed Principal</span>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">
                                  {formatter.format(loan.principal)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[9px] text-slate-400 uppercase font-bold block">Interest & Rate</span>
                                <span className="font-bold text-slate-700 dark:text-slate-300 text-xs">
                                  {loan.interestRate}%/mo ({loan.interestType})
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 border-t border-slate-200/60 dark:border-slate-800 pt-1.5">
                              <div>
                                <span className="text-[9px] text-slate-400 uppercase font-bold block">Total Payable</span>
                                <span className="font-mono font-extrabold text-slate-900 dark:text-white text-xs">
                                  {formatter.format(loan.totalPayable)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[9px] text-slate-400 uppercase font-bold block">Amount Repaid</span>
                                <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400 text-xs">
                                  {formatter.format(loan.paidAmount)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Repayment Progress Bar */}
                          <div className="space-y-1 mb-3">
                            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                              <span>Repayment Progress</span>
                              <span className="font-mono">{progress.toFixed(0)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isPaid 
                                    ? 'bg-emerald-500' 
                                    : 'bg-gradient-to-r from-rose-500 via-indigo-500 to-emerald-500'
                                }`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>

                          {/* 31-Day Rollover Status Timer Banner */}
                          {!isPaid && (
                            <div className={`p-2.5 rounded-xl border text-[10px] font-semibold mb-3 flex items-center justify-between ${
                              isOverdue 
                                ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 border-rose-200/60 dark:border-rose-900/40' 
                                : 'bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 border-indigo-200/60 dark:border-indigo-900/40'
                            }`}>
                              <div className="flex items-center space-x-1.5">
                                <Clock size={13} className={isOverdue ? 'animate-spin text-rose-500' : 'text-indigo-500'} />
                                <span>
                                  {isOverdue ? '31+ Days Elapsed (Auto-Rolled)' : `Auto-rollover in ${daysRemaining} days`}
                                </span>
                              </div>
                              <span className="font-extrabold font-mono bg-white/80 dark:bg-slate-900 px-2 py-0.5 rounded shadow-xs">
                                {loan.rolloverCount || 0} Rollovers
                              </span>
                            </div>
                          )}

                          {/* Merged / Top-up Lineage Tag */}
                          {loan.mergedHistory && loan.mergedHistory.length > 0 && (
                            <div className="p-2 bg-purple-50 dark:bg-purple-950/20 rounded-xl border border-purple-200 dark:border-purple-900/30 text-[10px] text-purple-700 dark:text-purple-300 font-medium mb-3 flex items-center justify-between">
                              <span className="font-bold">Merged / Top-up History Active</span>
                              <span className="font-mono font-bold bg-purple-200/60 dark:bg-purple-900/60 px-1.5 py-0.2 rounded">
                                {loan.mergedHistory.length} events
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Card Bottom: Remaining Balance & Action Bar */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between mt-2">
                          <div>
                            <span className="text-[9px] text-slate-400 uppercase font-bold block">Remaining Liability</span>
                            <span className={`font-mono font-black text-sm ${isPaid ? 'text-emerald-500' : 'text-rose-500'}`}>
                              {formatter.format(remaining)}
                            </span>
                          </div>

                          <div className="flex items-center space-x-1.5">
                            {/* Schedule Blueprint */}
                            {onOpenSchedule && (
                              <button
                                onClick={() => onOpenSchedule(loan)}
                                className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors"
                                title="View Amortization Schedule Blueprint"
                              >
                                <Calendar size={14} />
                              </button>
                            )}

                            {/* Manual Rollover */}
                            {!isPaid && (
                              <button
                                onClick={() => {
                                  setSelectedLoanForRollover(loan);
                                  setManualRate(loan.interestRate.toString());
                                  setManualNote(`Manual Loan Rollover requested on ${new Date().toLocaleDateString()}`);
                                  setShowManualModal(true);
                                }}
                                className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-xl font-bold text-[10px] flex items-center space-x-1"
                                title="Execute Manual Rollover"
                              >
                                <RotateCw size={12} />
                                <span>Rollover</span>
                              </button>
                            )}

                            {/* Rollover History Log */}
                            {loan.rolloverHistory && loan.rolloverHistory.length > 0 && (
                              <button
                                onClick={() => {
                                  setSelectedLoanForHistory(loan);
                                  setShowHistoryModal(true);
                                }}
                                className="p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 rounded-xl font-bold text-[10px]"
                                title="View Rollover Audit History"
                              >
                                <History size={14} />
                              </button>
                            )}

                            {/* Merge / Top-up Lineage Modal */}
                            {loan.mergedHistory && loan.mergedHistory.length > 0 && (
                              <button
                                onClick={() => {
                                  setSelectedLoanForMergeHistory(loan);
                                  setShowMergeHistoryModal(true);
                                }}
                                className="p-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 rounded-xl font-bold text-[10px]"
                                title="View Merged / Top-up Lineage History"
                              >
                                <Layers size={14} />
                              </button>
                            )}

                            {/* Individual Repay button */}
                            {!isPaid && onOpenRepay && (
                              <button
                                onClick={() => onOpenRepay(loan)}
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-[10px] uppercase tracking-wider flex items-center space-x-1 shadow-xs"
                                title="Repay installment directly"
                              >
                                <Wallet size={12} />
                                <span>Repay</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* VIEW 2: DETAILED LEDGER TABLE */}
              {historyViewMode === 'table' && (
                <div className="bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-100/80 dark:bg-slate-850 text-slate-700 dark:text-slate-300 text-xs font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-5 py-3.5">Ref & Date</th>
                          <th className="px-5 py-3.5">Principal</th>
                          <th className="px-5 py-3.5">Rate & Term</th>
                          <th className="px-5 py-3.5">Total Payable</th>
                          <th className="px-5 py-3.5">Amount Paid</th>
                          <th className="px-5 py-3.5">Remaining Balance</th>
                          <th className="px-5 py-3.5">Rollover Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium">
                        {filteredHistoryLoans.map((loan) => {
                          const remaining = Math.max(0, loan.totalPayable - loan.paidAmount);
                          const isPaid = loan.status === LoanStatus.PAID || remaining <= 0;
                          const { daysRemaining, isOverdue } = getRolloverTimerInfo(loan);

                          return (
                            <tr key={loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="px-5 py-4">
                                <div className="space-y-0.5">
                                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs block">
                                    #{loan.id.slice(0, 8).toUpperCase()}
                                  </span>
                                  <span className="text-[10px] text-slate-400 flex items-center">
                                    <Calendar size={11} className="mr-1" />
                                    {new Date(loan.startDate).toLocaleDateString()}
                                  </span>
                                  {loan.purpose && (
                                    <span className="text-[10px] text-slate-500 italic block">"{loan.purpose}"</span>
                                  )}
                                </div>
                              </td>

                              <td className="px-5 py-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                                {formatter.format(loan.principal)}
                              </td>

                              <td className="px-5 py-4">
                                <span className="font-bold text-slate-700 dark:text-slate-300 block">{loan.interestRate}%/mo ({loan.interestType})</span>
                                <span className="text-[10px] text-slate-400 font-bold uppercase">{loan.period} Mos</span>
                              </td>

                              <td className="px-5 py-4 font-mono font-extrabold text-slate-900 dark:text-white">
                                {formatter.format(loan.totalPayable)}
                              </td>

                              <td className="px-5 py-4 font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                                {formatter.format(loan.paidAmount)}
                              </td>

                              <td className="px-5 py-4">
                                <span className={`font-mono font-black text-sm block ${isPaid ? 'text-emerald-500' : 'text-rose-500'}`}>
                                  {formatter.format(remaining)}
                                </span>
                                <span className={`text-[9px] font-extrabold uppercase px-2 py-0.2 rounded-full inline-block mt-0.5 border ${
                                  isPaid 
                                    ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                                    : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                }`}>
                                  {isPaid ? 'Settled' : 'Active'}
                                </span>
                              </td>

                              <td className="px-5 py-4">
                                {isPaid ? (
                                  <span className="text-[10px] text-slate-400 italic">Settled</span>
                                ) : (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-extrabold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded border border-indigo-500/20 inline-block">
                                      {loan.rolloverCount || 0} Rollovers
                                    </span>
                                    <div className="text-[10px] font-bold flex items-center space-x-1">
                                      <Clock size={11} className={isOverdue ? 'text-rose-500 animate-spin' : 'text-amber-500'} />
                                      <span className={isOverdue ? 'text-rose-500 font-black' : 'text-slate-600 dark:text-slate-400'}>
                                        {isOverdue ? '31+ Days Elapsed' : `Auto-rollover in ${daysRemaining}d`}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </td>

                              <td className="px-5 py-4 text-right">
                                <div className="flex justify-end items-center space-x-1.5">
                                  {onOpenSchedule && (
                                    <button
                                      onClick={() => onOpenSchedule(loan)}
                                      className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg"
                                      title="Schedule Blueprint"
                                    >
                                      <Calendar size={13} />
                                    </button>
                                  )}
                                  {!isPaid && (
                                    <button
                                      onClick={() => {
                                        setSelectedLoanForRollover(loan);
                                        setManualRate(loan.interestRate.toString());
                                        setManualNote(`Manual Loan Rollover requested on ${new Date().toLocaleDateString()}`);
                                        setShowManualModal(true);
                                      }}
                                      className="px-2 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-lg font-bold text-[10px]"
                                    >
                                      Rollover
                                    </button>
                                  )}
                                  {!isPaid && onOpenRepay && (
                                    <button
                                      onClick={() => onOpenRepay(loan)}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[10px]"
                                    >
                                      Repay
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* EMPTY STATE */}
              {filteredHistoryLoans.length === 0 && (
                <div className="py-16 text-center text-slate-400 space-y-2">
                  <HandCoins size={40} className="mx-auto opacity-20 text-indigo-500" />
                  <p className="text-sm font-semibold">No sub-loans match your search/filter criteria.</p>
                  {historySearch && (
                    <button
                      onClick={() => {
                        setHistorySearch('');
                        setHistoryFilter('ALL');
                      }}
                      className="text-xs text-indigo-500 font-bold hover:underline"
                    >
                      Clear search & reset filters
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* MODAL FOOTER */}
            <div className="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Showing {filteredHistoryLoans.length} of {memberLoans.length} Sub-Loans
                </span>
                <span>•</span>
                <span>Active: {activeSubLoans.length}</span>
                <span>•</span>
                <span>Settled: {paidSubLoans.length}</span>
              </div>

              <div className="flex items-center space-x-2">
                {totalConsolidatedOutstanding > 0 && (
                  <button
                    onClick={() => {
                      setShowSubLoanHistoryModal(false);
                      setShowCascadingRepayModal(true);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-xs flex items-center space-x-1.5"
                  >
                    <Wallet size={14} />
                    <span>Make Overall Repayment</span>
                  </button>
                )}

                <button
                  onClick={() => setShowSubLoanHistoryModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors"
                >
                  Close History
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MANUAL ROLLOVER MODAL */}
      {/* ========================================================================= */}
      {showManualModal && selectedLoanForRollover && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div className="space-y-0.5">
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <RotateCw size={18} className="text-amber-400" />
                  Execute Manual Loan Rollover
                </h3>
                <p className="text-[9px] text-amber-300 font-bold uppercase tracking-widest">
                  Resets 31-Day Automatic Rollover Clock
                </p>
              </div>
              <button 
                onClick={() => setShowManualModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleExecuteManualRollover} className="p-6 space-y-4">
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-800/50 p-4 rounded-2xl">
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wider block">Unpaid Balance Being Rolled Over</span>
                <p className="text-xl font-mono font-black text-amber-600 dark:text-amber-400 mt-1">
                  {formatter.format(selectedLoanForRollover.totalPayable - selectedLoanForRollover.paidAmount)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  Rollover Interest Rate (%/mo)
                </label>
                <input 
                  type="number"
                  step="0.1"
                  required
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-sm font-bold"
                  value={manualRate}
                  onChange={e => setManualRate(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  Rollover Fee Addition Preview
                </label>
                <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700/60 font-mono text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Rollover Fee Added:</span>
                    <span className="font-bold text-amber-500">
                      +{formatter.format(Math.round((selectedLoanForRollover.totalPayable - selectedLoanForRollover.paidAmount) * ((parseFloat(manualRate) || selectedLoanForRollover.interestRate) / 100)))}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1">
                    <span className="text-slate-700 dark:text-slate-300 font-bold">New Total Payable:</span>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {formatter.format(selectedLoanForRollover.totalPayable + Math.round((selectedLoanForRollover.totalPayable - selectedLoanForRollover.paidAmount) * ((parseFloat(manualRate) || selectedLoanForRollover.interestRate) / 100)))}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  Rollover Reason / Accounting Note
                </label>
                <input 
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-medium"
                  value={manualNote}
                  onChange={e => setManualNote(e.target.value)}
                />
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/30 p-3 rounded-2xl border border-blue-100 dark:border-blue-900/40 text-[10px] text-blue-700 dark:text-blue-300 flex items-start gap-2">
                <Info size={14} className="shrink-0 mt-0.5 text-blue-500" />
                <p>
                  Executing manual rollover resets the 31-day automatic rollover countdown timer starting from today ({new Date().toLocaleDateString()}).
                </p>
              </div>

              <div className="flex space-x-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowManualModal(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-extrabold rounded-2xl text-xs uppercase shadow-md"
                >
                  Effect Rollover
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ROLLOVER HISTORY AUDIT MODAL */}
      {/* ========================================================================= */}
      {showHistoryModal && selectedLoanForHistory && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <History size={18} className="text-indigo-400" />
                  Rollover Audit Track Log
                </h3>
                <p className="text-[10px] text-indigo-300 font-bold uppercase tracking-widest">
                  Loan Ref #{selectedLoanForHistory.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl">
                {selectedLoanForHistory.rolloverHistory?.map((rec, i) => (
                  <div key={rec.id || i} className="p-4 space-y-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <div className="flex justify-between items-center">
                      <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border ${
                        rec.type === 'AUTOMATIC'
                          ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                          : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                      }`}>
                        {rec.type} ROLLOVER
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {new Date(rec.date).toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Previous Balance</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">{formatter.format(rec.previousBalance)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Rollover Fee Added</span>
                        <span className="font-mono text-rose-500 font-black">+{formatter.format(rec.interestFeeAdded)}</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 italic pt-1">"{rec.note}"</p>
                  </div>
                ))}

                {(!selectedLoanForHistory.rolloverHistory || selectedLoanForHistory.rolloverHistory.length === 0) && (
                  <div className="p-8 text-center text-slate-400 italic text-xs">
                    No rollover events recorded for this sub-loan account yet.
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowHistoryModal(false)}
                className="w-full py-3 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase rounded-2xl"
              >
                Close Audit Log
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* LOAN CONSOLIDATION / MERGE MODAL */}
      {/* ========================================================================= */}
      {showMergeModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white border-b border-amber-900/40 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <RotateCw size={18} className="text-amber-400" />
                  Consolidate Member Sub-Loans
                </h3>
                <p className="text-[10px] text-amber-300 font-bold uppercase tracking-widest">
                  Merge Multiple Loans into Single Repayment Account
                </p>
              </div>
              <button 
                onClick={() => setShowMergeModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleExecuteConsolidation} className="p-6 space-y-4">
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 p-4 rounded-2xl space-y-2">
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wider block">
                  Select Active Loans To Consolidate
                </span>
                <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                  {activeSubLoans.map(l => {
                    const isSelected = selectedLoansToMerge.includes(l.id);
                    const remaining = l.totalPayable - l.paidAmount;
                    return (
                      <label 
                        key={l.id} 
                        className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                          isSelected 
                            ? 'bg-amber-500/10 border-amber-500/40 text-amber-900 dark:text-amber-300 font-bold' 
                            : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5">
                          <input 
                            type="checkbox"
                            className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedLoansToMerge(prev => [...prev, l.id]);
                              } else {
                                setSelectedLoansToMerge(prev => prev.filter(id => id !== l.id));
                              }
                            }}
                          />
                          <div>
                            <p className="font-extrabold text-slate-900 dark:text-white">Ref #{l.id.substring(0, 8).toUpperCase()}</p>
                            <p className="text-[10px] text-slate-400">Principal: {formatter.format(l.principal)} • Rate: {l.interestRate}%</p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-rose-500">
                          Unpaid: {formatter.format(remaining)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Consolidation Accounting Note
                </label>
                <input 
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                  value={mergeNote}
                  onChange={e => setMergeNote(e.target.value)}
                />
              </div>

              <div className="flex space-x-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowMergeModal(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={selectedLoansToMerge.length < 2}
                  className="flex-1 py-3 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-extrabold rounded-2xl text-xs uppercase shadow-md disabled:opacity-50"
                >
                  Confirm Consolidation ({selectedLoansToMerge.length})
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MERGED / ACCUMULATED LINEAGE AUDIT MODAL */}
      {/* ========================================================================= */}
      {showMergeHistoryModal && selectedLoanForMergeHistory && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 text-white border-b border-purple-900/40 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <History size={18} className="text-purple-400" />
                  Loan Accumulation & Top-up Lineage History
                </h3>
                <p className="text-[10px] text-purple-300 font-bold uppercase tracking-widest">
                  Active Loan Ref #{selectedLoanForMergeHistory.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button 
                onClick={() => setShowMergeHistoryModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4 text-xs space-y-1">
                <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                  <span>Current Accumulated Principal:</span>
                  <span className="font-mono text-purple-600 dark:text-purple-400 font-black">{formatter.format(selectedLoanForMergeHistory.principal)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                  <span>Current Total Payable:</span>
                  <span className="font-mono text-rose-500 font-black">{formatter.format(selectedLoanForMergeHistory.totalPayable)}</span>
                </div>
              </div>

              <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl">
                {selectedLoanForMergeHistory.mergedHistory?.map((rec, i) => {
                  const recDate = new Date(rec.date);
                  const diffDays = Math.floor((new Date().getTime() - recDate.getTime()) / (1000 * 60 * 60 * 24));
                  const isUnder30Days = diffDays < 30;

                  return (
                    <div key={rec.id || i} className="p-4 space-y-2.5 hover:bg-slate-50 dark:hover:bg-slate-850">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                          {rec.addedPrincipal ? 'LOAN TOP-UP ACCUMULATION' : 'CONSOLIDATED ROLLOVER MERGE'}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          {recDate.toLocaleString()} ({diffDays} days ago)
                        </span>
                      </div>

                      {rec.addedPrincipal !== undefined && (
                        <div className="flex items-center space-x-1.5">
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded border ${
                            isUnder30Days 
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' 
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                          }`}>
                            {isUnder30Days 
                              ? `Top-up is ${diffDays}d old (<30d) - Exempt from Rollover Fee` 
                              : `Top-up is ${diffDays}d old (>=30d) - Matured for Rollover`
                            }
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">
                        Note: "{rec.note}"
                      </p>

                      <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl space-y-1.5 text-xs font-mono">
                        {rec.addedPrincipal !== undefined && (
                          <>
                            <div className="flex justify-between text-slate-500">
                              <span>Added Top-Up Principal:</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">+{formatter.format(rec.addedPrincipal)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                              <span>Added Top-Up Total Payable:</span>
                              <span className="font-bold text-rose-500">+{formatter.format(rec.addedTotalPayable || 0)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500 border-t border-slate-200 dark:border-slate-700 pt-1">
                              <span>Previous → New Total Payable:</span>
                              <span className="font-bold text-purple-600 dark:text-purple-400">
                                {formatter.format(rec.previousTotalPayable || 0)} → {formatter.format(rec.newTotalPayable || 0)}
                              </span>
                            </div>
                          </>
                        )}

                        {rec.mergedLoanIds && rec.mergedLoanIds.length > 0 && rec.addedPrincipal === undefined && (
                          <>
                            <div className="flex justify-between text-slate-500">
                              <span>Merged Sub-Loan IDs:</span>
                              <span className="font-bold text-purple-600 dark:text-purple-400">
                                {rec.mergedLoanIds.map(id => `#${id.substring(0, 6)}`).join(', ')}
                              </span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                              <span>Combined Principal:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{formatter.format(rec.combinedPrincipal || 0)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                              <span>Combined Total Payable:</span>
                              <span className="font-bold text-rose-500">{formatter.format(rec.combinedTotalPayable || 0)}</span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {(!selectedLoanForMergeHistory.mergedHistory || selectedLoanForMergeHistory.mergedHistory.length === 0) && (
                  <div className="p-8 text-center text-slate-400 italic text-xs">
                    No accumulation merge records found for this loan.
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowMergeHistoryModal(false)}
                className="w-full py-3 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase rounded-2xl"
              >
                Close Accumulation History
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CONSOLIDATED OVERALL LOAN CASCADING REPAYMENT MODAL */}
      {/* ========================================================================= */}
      {showCascadingRepayModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white border-b border-emerald-800/40 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <HandCoins size={20} className="text-emerald-400" />
                  Post Consolidated Overall Loan Repayment
                </h3>
                <p className="text-[10px] text-emerald-300 font-bold uppercase tracking-widest">
                  Member: {member.name} • Ref ID #{member.memberId}
                </p>
              </div>
              <button 
                onClick={() => setShowCascadingRepayModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleExecuteCascadingPayment} className="p-6 space-y-5">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 space-y-1 text-xs">
                <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                  <span>Current Overall Consolidated Balance:</span>
                  <span className="font-mono text-rose-500 font-black">{formatter.format(totalConsolidatedOutstanding)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-500 text-[11px]">
                  <span>Active Sub-Loans Count:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">{activeSubLoans.length} Sub-Loan(s)</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Repayment Installment Amount ({StorageService.getSaccoCode()}) *
                </label>
                <input 
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  placeholder="e.g. 1500"
                  value={repayAmountInput}
                  onChange={(e) => setRepayAmountInput(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white font-mono text-base font-black focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              {/* REAL-TIME WATERFALL SIMULATION PREVIEW */}
              {repayAmountInput && parseFloat(repayAmountInput) > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                    Cascading Settlement Preview Across Active Sub-Loans:
                  </span>
                  <div className="max-h-[160px] overflow-y-auto space-y-2 border border-slate-100 dark:border-slate-800 rounded-2xl p-3 bg-slate-50/50 dark:bg-slate-850 text-xs">
                    {simulateWaterfallPayment(parseFloat(repayAmountInput)).map((item, idx) => (
                      <div key={item.loan.id} className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                        <div className="flex justify-between items-center font-mono text-[11px]">
                          <span className="font-extrabold text-slate-800 dark:text-slate-200">
                            #{idx + 1} Sub-Loan #{item.loan.id.slice(0, 8).toUpperCase()} ({item.loan.purpose || 'Microloan'})
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            item.willBeSettled 
                              ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                              : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                          }`}>
                            {item.willBeSettled ? 'Will Be Settled' : 'Partial Settlement'}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                          <span>Unpaid Balance: {formatter.format(item.remainingBefore)}</span>
                          <span className="font-bold text-emerald-500">Payment Applied: +{formatter.format(item.applyAmt)}</span>
                          <span>Remaining: {formatter.format(item.remainingAfter)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Posting Note / Description
                  </label>
                  <input 
                    type="text"
                    value={repayNoteInput}
                    onChange={(e) => setRepayNoteInput(e.target.value)}
                    placeholder="e.g. Monthly Installment Repayment"
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Effective Payment Date (Optional)
                  </label>
                  <input 
                    type="date"
                    value={repayDueDateInput}
                    onChange={(e) => setRepayDueDateInput(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCascadingRepayModal(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider rounded-2xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl transition-all shadow-lg shadow-emerald-950/30 active:scale-95 flex items-center justify-center space-x-2"
                >
                  <HandCoins size={16} />
                  <span>Execute Cascading Repayment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
