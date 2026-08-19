import React, { useState, useMemo, useEffect } from 'react';
import { 
  HandCoins, 
  Plus, 
  Calculator, 
  History, 
  Search, 
  Wallet, 
  X as CloseIcon, 
  Calendar, 
  ArrowRight, 
  Info, 
  Check, 
  CheckCheck, 
  CheckCircle,
  Smartphone,
  X as RejectIcon, 
  AlertTriangle, 
  TrendingUp, 
  ShieldCheck, 
  Clock, 
  User, 
  ChevronRight, 
  FileText,
  DollarSign,
  Briefcase,
  Layers,
  Sparkles,
  Award,
  RotateCw,
  Send,
  ArrowUpRight,
  Building
} from 'lucide-react';
import { Member, Loan, InterestType, LoanStatus, TransactionType, LoanApplication, ApplicationStatus, MemberStatus } from '../types';
import { AutoFitText } from '../components/AutoFitText';
import { StorageService, generateUUID } from '../services/storage';
import { FinanceEngine } from '../services/finance';
import { PDFGeneratorService } from '../services/pdfGenerator';
import { MemberSubLoansTrackList } from '../components/MemberSubLoansTrackList';

interface LoanManagerProps {
  members: Member[];
  loans: Loan[];
  onRefresh: () => void;
  userRole?: string;
  onNavigateTab?: (tab: string) => void;
}

const LoanManager: React.FC<LoanManagerProps> = ({ members, loans, onRefresh, userRole, onNavigateTab }) => {
  const [activeTab, setActiveTab] = useState<'portfolio' | 'queue' | 'apply'>('portfolio');
  const [portfolioViewMode, setPortfolioViewMode] = useState<'individual' | 'consolidated'>('individual');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showRepayModal, setShowRepayModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [selectedScheduleLoan, setSelectedScheduleLoan] = useState<Loan | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Manual Rollover States
  const [manualRolloverLoan, setManualRolloverLoan] = useState<Loan | null>(null);
  const [showManualRolloverModal, setShowManualRolloverModal] = useState(false);
  const [manualRolloverNote, setManualRolloverNote] = useState('');
  const [manualRolloverRate, setManualRolloverRate] = useState('');

  // Rollover History Modal States
  const [rolloverHistoryLoan, setRolloverHistoryLoan] = useState<Loan | null>(null);
  const [showRolloverHistoryModal, setShowRolloverHistoryModal] = useState(false);

  // Loan Accumulation / Top-up Lineage Modal States
  const [accumulationHistoryLoan, setAccumulationHistoryLoan] = useState<Loan | null>(null);
  const [showAccumulationHistoryModal, setShowAccumulationHistoryModal] = useState(false);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  // Filter states
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAID'>('ALL');
  const [portfolioSearch, setPortfolioSearch] = useState('');

  // Queue state
  const [rejectionModalAppId, setRejectionModalAppId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Loan Application Form States
  const [appForm, setAppForm] = useState({
    memberId: '',
    principal: '',
    rate: '5',
    period: '6',
    interestType: InterestType.FLAT,
    purpose: 'Business Expansion'
  });

  // Repayment Form States
  const [repayForm, setRepayForm] = useState({
    amount: '',
    note: 'Monthly Installment Repayment',
    dueDate: ''
  });

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // Applications state synchronized with localStorage and props
  const [applications, setApplications] = useState<LoanApplication[]>(() => StorageService.getApplications());

  useEffect(() => {
    setApplications(StorageService.getApplications());
  }, [loans, members]);

  // Compute portfolio high-fidelity metrics
  const portfolioMetrics = useMemo(() => {
    const totalActiveExposure = loans
      .filter(l => l.status === LoanStatus.ACTIVE)
      .reduce((sum, l) => sum + (l.totalPayable - l.paidAmount), 0);

    const totalInterestEarned = loans.reduce((sum, l) => {
      const earned = l.totalPayable - l.principal;
      return sum + (l.status === LoanStatus.PAID ? earned : (l.paidAmount > l.principal ? l.paidAmount - l.principal : 0));
    }, 0);

    const totalLoansIssued = loans.length;

    // Aggregate average risk factor
    const totalOutstanding = loans.reduce((sum, l) => sum + (l.totalPayable - l.paidAmount), 0);
    const totalSavings = members.reduce((sum, m) => sum + m.totalSavings, 0);
    const portfolioLeverageRatio = totalSavings > 0 ? (totalOutstanding / totalSavings) * 100 : 0;

    return { totalActiveExposure, totalInterestEarned, totalLoansIssued, portfolioLeverageRatio };
  }, [loans, members]);

  // Handle application submission
  const handleApplyLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appForm.memberId) {
      showToast("Please select a member.", "warning");
      return;
    }
    const member = members.find(m => 
      (m.id && String(m.id).toLowerCase() === String(appForm.memberId).toLowerCase()) ||
      (m.memberId && String(m.memberId).toLowerCase() === String(appForm.memberId).toLowerCase())
    );
    if (!member) {
      showToast("Selected member record not found.", "error");
      return;
    }

    const principal = parseFloat(appForm.principal);
    const rate = parseFloat(appForm.rate);
    const period = parseInt(appForm.period);

    if (isNaN(principal) || principal <= 0) {
      showToast("Please enter a valid loan principal amount.", "warning");
      return;
    }

    const newApplication: LoanApplication = {
      id: generateUUID(),
      memberId: member.id,
      memberName: member.name,
      principal: principal,
      interestRate: isNaN(rate) ? 10 : rate,
      period: isNaN(period) || period <= 0 ? 6 : period,
      interestType: appForm.interestType || InterestType.FLAT,
      appliedDate: new Date().toISOString(),
      status: ApplicationStatus.PENDING,
      purpose: appForm.purpose || 'Microloan Request'
    };

    const currentApps = StorageService.getApplications();
    const updatedApps = [...currentApps, newApplication];
    StorageService.saveApplications(updatedApps);
    setApplications(updatedApps);

    showToast(`Loan application submitted successfully for ${member.name}. Placed in pending adjudication queue.`, 'success');
    setAppForm({
      memberId: '',
      principal: '',
      rate: '5',
      period: '6',
      interestType: InterestType.FLAT,
      purpose: 'Business Expansion'
    });
    setActiveTab('queue');
    if (onRefresh) onRefresh();
  };

  // Helper calculation for static trust score
  const getStaticTrustScore = (m: Member) => {
    let score = 75; 
    if (m.totalSavings > 1500) score += 10;
    else if (m.totalSavings > 500) score += 5;
    if (m.outstandingBalance > 0) {
      const ratio = m.outstandingBalance / (m.totalSavings || 1);
      if (ratio > 1.5) score -= 15;
      else if (ratio < 0.8) score += 5;
    } else {
      score += 10;
    }
    if (m.status === MemberStatus.ACTIVE) score += 5;
    if (m.status === MemberStatus.DEFAULTING) score -= 30;
    
    const normalized = Math.min(850, Math.max(300, 300 + (score * 5.5)));
    return Math.round(normalized);
  };

  // Handle direct approval and immediate loan disbursement into active portfolio
  const handleDirectApproveAndDisburse = (app: LoanApplication, skipToastAndRefresh: boolean = false) => {
    try {
      if (!app) {
        if (!skipToastAndRefresh) showToast("Invalid application object.", "warning");
        return { success: false, message: "Invalid application object" };
      }

      const res = StorageService.approveAndDisburseApplication(app);
      if (res.success) {
        setApplications(StorageService.getApplications());
        if (!skipToastAndRefresh) {
          showToast(res.message, 'success');
          if (onRefresh) onRefresh();
        }
        return res;
      } else {
        if (!skipToastAndRefresh) {
          showToast(`Approval failed: ${res.message}`, 'error');
        }
        return res;
      }
    } catch (error) {
      console.error("Loan approval error:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      if (!skipToastAndRefresh) {
        showToast("An unexpected error occurred while processing approval: " + errMsg, "error");
      }
      return { success: false, message: errMsg };
    }
  };

  // Handle queueing in Financial Area for 2-step administrator transfer clearance
  const handleQueueForFinancialArea = (app: LoanApplication, skipToastAndRefresh: boolean = false) => {
    try {
      if (!app) {
        if (!skipToastAndRefresh) showToast("Invalid application object.", "warning");
        return;
      }

      // Look up member by internal UUID or human-readable Member ID
      const allMembers = StorageService.getMembers();
      const member = members.find(m => 
        (m.id && app.memberId && String(m.id).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (m.memberId && app.memberId && String(m.memberId).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (m.name && app.memberId && String(m.name).toLowerCase() === String(app.memberId).toLowerCase())
      ) || allMembers.find(m => 
        (m.id && app.memberId && String(m.id).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (m.memberId && app.memberId && String(m.memberId).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (m.name && app.memberId && String(m.name).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (app.memberName && m.name && String(m.name).toLowerCase() === String(app.memberName).toLowerCase())
      );

      const targetMemberName = member ? member.name : (app.memberName || 'Member');
      const principal = Math.max(0, Number(app.principal) || 0);

      if (principal <= 0) {
        if (!skipToastAndRefresh) showToast("Cannot approve loan: Principal amount must be greater than 0.", "warning");
        return;
      }

      // Queue approved loan in Financial Area for Administrator Transfer Authorization & Future API Payout
      StorageService.queueLoanForDisbursementTransfer(
        app,
        `Approved by Credit Committee - Queued in Financial Area for Administrator Transfer Clearance`
      );

      setApplications(StorageService.getApplications());

      if (!skipToastAndRefresh) {
        showToast(`Loan Application for ${targetMemberName} approved & queued in Financial Area (Awaiting Admin Transfer Clearance).`, 'success');
        if (onRefresh) onRefresh();
      }
    } catch (error) {
      console.error("Queue transfer error:", error);
      if (!skipToastAndRefresh) showToast("An unexpected error occurred while processing queue: " + (error instanceof Error ? error.message : String(error)), "error");
    }
  };

  const handleApproveAllApplications = () => {
    const currentApps = StorageService.getApplications();
    const pendingApps = currentApps.filter(a => a.status === ApplicationStatus.PENDING);
    if (pendingApps.length === 0) {
      showToast("No pending applications to approve.", "info");
      return;
    }

    let successCount = 0;
    let failCount = 0;
    const errors: string[] = [];

    for (const app of pendingApps) {
      const res = StorageService.approveAndDisburseApplication(app);
      if (res.success) {
        successCount++;
      } else {
        failCount++;
        errors.push(`${app.memberName || 'Application #' + app.id.slice(0, 6)}: ${res.message}`);
      }
    }

    const freshApps = StorageService.getApplications();
    setApplications(freshApps);

    if (successCount > 0 && failCount === 0) {
      showToast(`Approved & disbursed all ${successCount} pending loans directly into active portfolios!`, 'success');
    } else if (successCount > 0 && failCount > 0) {
      showToast(`Approved ${successCount} loans (${failCount} failed: ${errors[0]})`, 'warning');
    } else {
      showToast(`Could not approve applications: ${errors[0] || 'Unknown error'}`, 'error');
    }

    if (onRefresh) onRefresh();
  };

  // Handle rejection
  const handleRejectApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectionModalAppId) return;

    const currentApps = StorageService.getApplications();
    const updatedApps = currentApps.map(a => {
      if (a.id === rejectionModalAppId) {
        return { 
          ...a, 
          status: ApplicationStatus.REJECTED,
          rejectionReason: rejectionReason || "Failed standard risk thresholds."
        };
      }
      return a;
    });

    StorageService.saveApplications(updatedApps);
    setApplications(updatedApps);
    setRejectionModalAppId(null);
    setRejectionReason('');
    showToast("Application marked as rejected.", "info");
    if (onRefresh) onRefresh();
  };

  // Post repayment installment
  const handleRepay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) {
      showToast("No loan account selected for repayment.", "error");
      return;
    }

    const amount = parseFloat(repayForm.amount);
    if (isNaN(amount) || amount <= 0) {
      showToast("Please enter a valid repayment amount greater than 0.", "error");
      return;
    }

    const result = StorageService.processCascadingLoanPayment(
      selectedLoan.memberId || selectedLoan.id,
      amount,
      repayForm.note,
      repayForm.dueDate || undefined,
      selectedLoan.id
    );

    if (result.success) {
      setShowRepayModal(false);
      setSelectedLoan(null);
      setRepayForm({ amount: '', note: 'Monthly Installment Repayment', dueDate: '' });
      showToast(result.message, "success");
      onRefresh();
    } else {
      showToast(result.message, "error");
    }
  };

  // Handle Manual Loan Rollover Execution
  const handleExecuteManualRollover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualRolloverLoan) return;

    const rate = manualRolloverRate ? parseFloat(manualRolloverRate) : manualRolloverLoan.interestRate;
    const result = StorageService.processManualRollover(
      manualRolloverLoan.id,
      manualRolloverNote || 'Manual Loan Rollover effected by Officer',
      rate
    );

    if (result.success) {
      showToast(result.message, "success");
      setShowManualRolloverModal(false);
      setManualRolloverLoan(null);
      onRefresh();
    } else {
      showToast(result.message, "error");
    }
  };

  // Generate dynamic amortization list
  const scheduleData = useMemo(() => {
    if (!selectedScheduleLoan) return [];
    return FinanceEngine.generatePaymentSchedule(
      selectedScheduleLoan.principal,
      selectedScheduleLoan.interestRate,
      selectedScheduleLoan.period,
      selectedScheduleLoan.interestType,
      selectedScheduleLoan.startDate
    );
  }, [selectedScheduleLoan]);

  // Filter active loans
  const filteredLoans = useMemo(() => {
    return loans.filter(l => {
      if (!l) return false;
      const member = members.find(m => 
        (m.id && l.memberId && String(m.id).toLowerCase() === String(l.memberId).toLowerCase()) ||
        (m.memberId && l.memberId && String(m.memberId).toLowerCase() === String(l.memberId).toLowerCase()) ||
        (m.name && (l.memberName || l.memberId) && String(m.name).toLowerCase() === String(l.memberName || l.memberId).toLowerCase())
      );
      const mName = member ? (member.name || '') : (l.memberName || '');
      const mCode = member ? (member.memberId || '') : (l.memberId || '');
      const search = (portfolioSearch || '').toLowerCase();
      const matchesSearch = !search || mName.toLowerCase().includes(search) || mCode.toLowerCase().includes(search) || String(l.id || '').toLowerCase().includes(search);
      const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [loans, members, portfolioSearch, statusFilter]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Premium Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-rose-950 p-5 sm:p-6 md:p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-5 sm:gap-6 relative overflow-hidden text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-1.5 sm:space-y-2 max-w-xl">
          <div className="flex items-center space-x-2 text-rose-400 font-bold uppercase tracking-widest text-[10px] sm:text-xs">
            <HandCoins size={16} />
            <span>Active Credit Operations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Credit Portfolio</h1>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Manage micro-credit portfolios, review incoming online loan applications, and analyze risk factor leverage matrices.
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex flex-wrap sm:flex-nowrap w-full md:w-auto p-1 bg-white/10 dark:bg-black/30 border border-white/15 rounded-2xl gap-1 shrink-0 z-10">
          <button
            onClick={() => setActiveTab('portfolio')}
            className={`flex-1 sm:flex-initial text-center text-[11px] sm:text-xs font-bold px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all uppercase tracking-wider whitespace-nowrap cursor-pointer ${
              activeTab === 'portfolio' 
                ? 'bg-white text-slate-950 shadow-lg font-black' 
                : 'text-slate-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Ledger Portfolio
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`flex-1 sm:flex-initial text-center text-[11px] sm:text-xs font-bold px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all uppercase tracking-wider relative flex items-center justify-center space-x-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'queue' 
                ? 'bg-white text-slate-950 shadow-lg font-black' 
                : 'text-slate-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <span>Applications</span>
            {applications.filter(a => a.status === ApplicationStatus.PENDING).length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('apply')}
            className={`flex-1 sm:flex-initial text-center text-[11px] sm:text-xs font-bold px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all uppercase tracking-wider whitespace-nowrap cursor-pointer ${
              activeTab === 'apply' 
                ? 'bg-white text-slate-950 shadow-lg font-black' 
                : 'text-slate-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Apply Online
          </button>
        </div>
      </div>

      {/* Dynamic Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Active Debt Exposure</span>
            <AutoFitText 
              text={formatter.format(portfolioMetrics.totalActiveExposure)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-rose-500 font-semibold mt-2.5 flex items-center shrink-0">
            <TrendingUp size={12} className="mr-1 shrink-0" /> Principal + unpaid interest
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Total Yield Earned</span>
            <AutoFitText 
              text={formatter.format(portfolioMetrics.totalInterestEarned)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-emerald-500 font-semibold mt-2.5 flex items-center shrink-0">
            <Award size={12} className="mr-1 shrink-0" /> Accrued interest revenue
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Lending Leverage Risk</span>
            <AutoFitText 
              text={`${portfolioMetrics.portfolioLeverageRatio.toFixed(1)}%`} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-indigo-500 font-semibold mt-2.5 shrink-0">Outstanding relative to savings</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Total Loans Handled</span>
            <AutoFitText 
              text={portfolioMetrics.totalLoansIssued} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2.5 shrink-0">Active & Paid accounts</p>
        </div>
      </div>

      {/* PORTFOLIO TAB */}
      {activeTab === 'portfolio' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl shadow-xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
              
              <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                <button
                  onClick={() => setPortfolioViewMode('individual')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
                    portfolioViewMode === 'individual'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <HandCoins size={14} />
                  <span>Sub-Loans Cards</span>
                </button>
                <button
                  onClick={() => setPortfolioViewMode('consolidated')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
                    portfolioViewMode === 'consolidated'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Layers size={14} />
                  <span>Consolidated Member Track Lists</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 flex-1 max-w-xl">
                <div className="relative flex-1 w-full">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="text"
                    placeholder="Search by member name, ID, or loan ref..."
                    className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-2xl focus:outline-none focus:ring-2 focus:ring-rose-500 transition-colors text-xs font-medium"
                    value={portfolioSearch}
                    onChange={(e) => setPortfolioSearch(e.target.value)}
                  />
                </div>

                <div className="flex items-center space-x-2 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-2xl px-3 py-2 shrink-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
                  <select
                    className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer uppercase"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                  >
                    <option value="ALL">All Status</option>
                    <option value="ACTIVE">Active</option>
                    <option value="PAID">Settled</option>
                  </select>
                </div>
              </div>
            </div>

            {/* VIEW MODE 1: INDIVIDUAL SUB-LOANS GRID CARDS */}
            {portfolioViewMode === 'individual' && (
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredLoans.map(loan => {
                  const member = members.find(m => m.id === loan.memberId);
                  const progress = (loan.paidAmount / loan.totalPayable) * 100;
                  const remaining = Math.max(0, loan.totalPayable - loan.paidAmount);
                  const isPaid = loan.status === LoanStatus.PAID || remaining <= 0;

                  // Rollover timer info
                  const refDateStr = loan.lastRolloverDate || loan.startDate;
                  const refDate = refDateStr ? new Date(refDateStr) : new Date();
                  const daysElapsed = Math.floor((Date.now() - refDate.getTime()) / (1000 * 60 * 60 * 24));
                  const daysRemaining = Math.max(0, 31 - daysElapsed);
                  const isOverdue = daysElapsed >= 31;
                  
                  return (
                    <div 
                      key={loan.id} 
                      className="bg-white dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-6 flex flex-col justify-between hover:shadow-lg transition-all relative overflow-hidden group border-l-4 border-l-rose-500"
                    >
                      <div>
                        <div className="flex justify-between items-start mb-3">
                          <span className="text-[10px] font-bold uppercase tracking-widest bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2.5 py-1 rounded-md">
                            {loan.interestType}
                          </span>
                          <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${
                            isPaid 
                              ? 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20' 
                              : 'text-rose-500 bg-rose-500/10 border-rose-500/20'
                          }`}>
                            {isPaid ? 'SETTLED' : 'ACTIVE'}
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-slate-800 dark:text-white group-hover:text-rose-500 transition-colors">{member?.name || 'Unknown Profile'}</h3>
                        <p className="text-[10px] font-mono font-bold text-slate-400 mt-0.5">
                          ID: {member?.memberId} • Ref #{loan.id.slice(0, 8).toUpperCase()}
                        </p>
                        
                        {/* 31-Day Automatic Rollover Status Banner */}
                        {!isPaid && (
                          <div className={`mt-3 p-2.5 rounded-xl border text-[10px] font-semibold flex items-center justify-between ${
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
                            <span className="font-extrabold font-mono bg-white/60 dark:bg-slate-900 px-2 py-0.5 rounded shadow-xs">
                              {loan.rolloverCount || 0} Rollovers
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-4 my-4 border-y border-slate-50 dark:border-slate-800/60 py-3">
                          <div>
                            <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Disbursed Principal</span>
                            <span className="font-extrabold text-slate-700 dark:text-slate-300 text-sm">{formatter.format(loan.principal)}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Total Payable</span>
                            <span className="font-extrabold text-slate-850 dark:text-slate-100 text-sm">{formatter.format(loan.totalPayable)}</span>
                          </div>
                        </div>

                        {/* Repayment Progress */}
                        <div className="space-y-1.5 mb-4">
                          <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            <span>Repayment ratio</span>
                            <span>{progress.toFixed(0)}%</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden p-[1px]">
                            <div 
                              className="h-full bg-gradient-to-r from-rose-500 to-indigo-500 rounded-full transition-all duration-500" 
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between mt-2">
                        <div>
                          <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Remaining liability</span>
                          <span className="font-black text-rose-500 text-base">{formatter.format(remaining)}</span>
                        </div>

                        <div className="flex items-center space-x-1.5">
                          {/* Amortization schedule */}
                          <button 
                            onClick={() => {
                              setSelectedScheduleLoan(loan);
                              setShowScheduleModal(true);
                            }}
                            className="p-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 rounded-xl transition-all border border-slate-100 dark:border-slate-800/80"
                            title="View Amortization Schedule"
                          >
                            <Calendar size={15} />
                          </button>

                          {/* Manual Rollover button */}
                          {!isPaid && (
                            <button
                              onClick={() => {
                                setManualRolloverLoan(loan);
                                setManualRolloverRate(loan.interestRate.toString());
                                setManualRolloverNote(`Manual Rollover requested on ${new Date().toLocaleDateString()}`);
                                setShowManualRolloverModal(true);
                              }}
                              className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-xl transition-all font-bold text-[10px] flex items-center space-x-1"
                              title="Manual Loan Rollover"
                            >
                              <RotateCw size={13} />
                              <span>Rollover</span>
                            </button>
                          )}

                          {/* Rollover Log */}
                          {(loan.rolloverHistory && loan.rolloverHistory.length > 0) && (
                            <button
                              onClick={() => {
                                setRolloverHistoryLoan(loan);
                                setShowRolloverHistoryModal(true);
                              }}
                              className="p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 rounded-xl transition-all font-bold text-[10px]"
                              title="Rollover Audit History"
                            >
                              <History size={15} />
                            </button>
                          )}

                          {/* Accumulation / Top-up History Button */}
                          {(loan.mergedHistory && loan.mergedHistory.length > 0) && (
                            <button
                              onClick={() => {
                                setAccumulationHistoryLoan(loan);
                                setShowAccumulationHistoryModal(true);
                              }}
                              className="px-2 py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 rounded-xl transition-all font-bold text-[10px] flex items-center space-x-1"
                              title="View Loan Accumulation & Top-up History"
                            >
                              <History size={14} />
                              <span className="text-[9px] font-mono font-black uppercase">Top-ups ({loan.mergedHistory.length})</span>
                            </button>
                          )}

                          {/* Repay button */}
                          {!isPaid && (
                            <button 
                              onClick={() => {
                                setSelectedLoan(loan);
                                setShowRepayModal(true);
                              }}
                              className="p-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40 text-emerald-600 rounded-xl transition-all border border-emerald-100/30"
                              title="Repay installment"
                            >
                              <Wallet size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredLoans.length === 0 && (
                  <div className="col-span-full py-20 flex flex-col items-center justify-center text-slate-400">
                    <HandCoins size={44} className="mb-2 opacity-15" />
                    <p className="text-sm italic">No loan accounts matching your filters were found.</p>
                  </div>
                )}
              </div>
            )}

            {/* VIEW MODE 2: CONSOLIDATED MEMBER TRACK LISTS */}
            {portfolioViewMode === 'consolidated' && (
              <div className="p-6 space-y-8">
                {members
                  .filter(member => {
                    const memberLoans = filteredLoans.filter(l => {
                      if (!l) return false;
                      const mId = (member.id || '').toLowerCase();
                      const mCode = (member.memberId || '').toLowerCase();
                      const mName = (member.name || '').toLowerCase();
                      const lMemberId = (l.memberId || '').toLowerCase();
                      const lMemberName = (l.memberName || '').toLowerCase();
                      return (mId && lMemberId === mId) || (mCode && lMemberId === mCode) || (mName && lMemberName === mName);
                    });
                    if (portfolioSearch) {
                      const query = portfolioSearch.toLowerCase();
                      return member.name.toLowerCase().includes(query) || member.memberId.toLowerCase().includes(query);
                    }
                    return memberLoans.length > 0;
                  })
                  .map(member => (
                    <MemberSubLoansTrackList
                      key={member.id}
                      member={member}
                      loans={loans}
                      onRefresh={onRefresh}
                      showToast={showToast}
                      onOpenSchedule={(l) => {
                        setSelectedScheduleLoan(l);
                        setShowScheduleModal(true);
                      }}
                      onOpenRepay={(l) => {
                        setSelectedLoan(l);
                        setShowRepayModal(true);
                      }}
                    />
                  ))}

                {members.filter(m => loans.some(l => {
                  if (!l) return false;
                  const mId = (m.id || '').toLowerCase();
                  const mCode = (m.memberId || '').toLowerCase();
                  const mName = (m.name || '').toLowerCase();
                  const lMemberId = (l.memberId || '').toLowerCase();
                  const lMemberName = (l.memberName || '').toLowerCase();
                  return (mId && lMemberId === mId) || (mCode && lMemberId === mCode) || (mName && lMemberName === mName);
                })).length === 0 && (
                  <div className="py-20 text-center text-slate-400 italic">
                    No consolidated member credit track lists found matching search parameters.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* APPLICATIONS QUEUE TAB */}
      {activeTab === 'queue' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base flex items-center">
                  <Clock size={18} className="mr-2 text-rose-500 animate-pulse" />
                  Incoming Online Loan Applications Queue
                </h3>
                <p className="text-xs text-slate-400">Real-time cooperative credit decisioning portal</p>
              </div>
              <div className="flex items-center space-x-2">
                {applications.filter(a => a.status === ApplicationStatus.PENDING).length > 0 && (
                  <button
                    onClick={handleApproveAllApplications}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center space-x-1.5"
                    title="Instantly approve and disburse all pending loan applications"
                  >
                    <CheckCheck size={16} />
                    <span>Approve All ({applications.filter(a => a.status === ApplicationStatus.PENDING).length})</span>
                  </button>
                )}
                <span className="text-xs font-bold bg-rose-500/10 text-rose-500 px-3 py-1 rounded-full border border-rose-500/20">
                  {applications.filter(a => a.status === ApplicationStatus.PENDING).length} Pending Adjudication
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-850">
              {applications.map(app => {
                const member = members.find(m => 
                  (m.id && app.memberId && String(m.id).toLowerCase() === String(app.memberId).toLowerCase()) ||
                  (m.memberId && app.memberId && String(m.memberId).toLowerCase() === String(app.memberId).toLowerCase()) ||
                  (m.name && app.memberId && String(m.name).toLowerCase() === String(app.memberId).toLowerCase()) ||
                  (app.memberName && m.name && String(m.name).toLowerCase() === String(app.memberName).toLowerCase())
                );
                const score = member ? getStaticTrustScore(member) : 300;
                const displayName = member?.name || app.memberName || 'Applicant';
                const displayId = member?.memberId || app.memberId || 'MBR-001';

                return (
                  <div key={app.id} className="p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5 hover:bg-slate-50/50 dark:hover:bg-slate-850/30 transition-colors">
                    
                    {/* Applicant details */}
                    <div className="flex items-start space-x-3.5 min-w-[200px] xl:max-w-[280px] shrink-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-rose-500 to-indigo-600 text-white flex items-center justify-center text-base font-black shadow-md shrink-0">
                        {displayName.charAt(0).toUpperCase() || 'A'}
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <h4 className="font-extrabold text-slate-800 dark:text-white text-sm truncate">{displayName}</h4>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                            app.status === ApplicationStatus.PENDING ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                            app.status === ApplicationStatus.APPROVED ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' :
                            'bg-rose-500/10 text-rose-500 border-rose-500/20'
                          }`}>
                            {app.status}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono font-bold text-slate-400">ID: {displayId}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 italic line-clamp-1" title={app.purpose}>"{app.purpose}"</p>
                      </div>
                    </div>

                    {/* Loan Specs */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 flex-1 min-w-[240px] max-w-2xl bg-slate-50/70 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Proposed Capital</span>
                        <span className="font-extrabold text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-mono">{formatter.format(app.principal)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Interest rate</span>
                        <span className="font-extrabold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">{app.interestRate}%/mo</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Term period</span>
                        <span className="font-extrabold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">{app.period} Months</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Trust check</span>
                        <div className="flex items-center space-x-1">
                          <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">{score}</span>
                          <span className={`text-[8px] font-bold px-1 py-0.5 rounded ${
                            score >= 700 ? 'bg-emerald-500/10 text-emerald-500' :
                            score >= 580 ? 'bg-blue-500/10 text-blue-500' : 'bg-amber-500/10 text-amber-500'
                          }`}>
                            {score >= 700 ? 'Prime' : score >= 580 ? 'Good' : 'Medium'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Decision button actions */}
                    <div className="flex items-center justify-start xl:justify-end gap-2 flex-wrap sm:flex-nowrap shrink-0 w-full xl:w-auto pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-100 dark:border-slate-800">
                      {app.status === ApplicationStatus.PENDING ? (
                        userRole && !['CHAIR', 'CHAIRMAN', 'TREASURER', 'SECRETARY', 'AUDITOR', 'ADMIN', 'ADMINISTRATOR', 'MANAGER', 'STAFF', 'OFFICER', 'LOAN OFFICER', 'ACCOUNTANT', 'SUPERVISOR', 'DIRECTOR', 'EXECUTIVE', 'GUEST', 'MEMBER', 'MEMBER/PROMOTER'].includes(userRole.toUpperCase().trim()) ? (
                          <span className="text-[10px] text-slate-500 font-bold bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 uppercase tracking-wider flex items-center space-x-1" title="Executive or staff authorization required to approve loans.">
                            <AlertTriangle size={12} className="text-amber-500" />
                            <span>Authorization Required</span>
                          </span>
                        ) : (
                          <>
                            <button
                              onClick={() => handleDirectApproveAndDisburse(app)}
                              className="px-3.5 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider shadow-sm flex items-center space-x-1.5 transition-all shrink-0 hover:scale-[1.02] active:scale-[0.98]"
                              title="Approve loan and disburse directly into member portfolio"
                            >
                              <CheckCircle size={14} />
                              <span>Approve & Disburse</span>
                            </button>
                            <button
                              onClick={() => handleQueueForFinancialArea(app)}
                              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs flex items-center space-x-1 transition-all border border-slate-200 dark:border-slate-700 shrink-0"
                              title="Queue in Financial Area for 2-step administrator transfer clearance"
                            >
                              <Smartphone size={14} className="text-indigo-500" />
                              <span>Queue Transfer</span>
                            </button>
                            <button
                              onClick={() => setRejectionModalAppId(app.id)}
                              className="px-3 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 font-bold rounded-xl text-xs flex items-center space-x-1 transition-all border border-rose-200/50 dark:border-rose-900/40 shrink-0"
                              title="Decline loan application"
                            >
                              <RejectIcon size={14} />
                              <span>Reject</span>
                            </button>
                          </>
                        )
                      ) : app.status === ApplicationStatus.APPROVED ? (
                        <div className="flex flex-col items-start xl:items-end gap-1.5 w-full xl:w-auto">
                          {app.transferStatus === 'COMPLETED' ? (
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg flex items-center gap-1">
                              <CheckCircle size={11} />
                              <span>Disbursed & Active in Portfolio</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg flex items-center gap-1">
                                <Clock size={11} />
                                <span>Awaiting Financial Area Transfer</span>
                              </span>
                              {onNavigateTab && (
                                <button
                                  onClick={() => onNavigateTab('financial-area')}
                                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded-xl text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 transition-all shrink-0"
                                >
                                  <span>Open Financial Area</span>
                                  <ArrowRight size={12} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-left xl:text-right text-xs">
                          <span className="text-slate-400">Decision Date:</span>
                          <p className="font-semibold text-slate-600 dark:text-slate-300">
                            {new Date(app.appliedDate).toLocaleDateString()}
                          </p>
                          {app.status === ApplicationStatus.REJECTED && app.rejectionReason && (
                            <p className="text-[10px] text-rose-500 italic max-w-xs">{app.rejectionReason}</p>
                          )}
                        </div>
                      )}
                    </div>

                  </div>
                );
              })}
              {applications.length === 0 && (
                <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                  <FileText size={44} className="mb-2 opacity-15" />
                  <p className="text-sm italic">No online applications lodged in queue.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* APPLY ONLINE FORM TAB */}
      {activeTab === 'apply' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Submission Form */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-8 rounded-3xl shadow-xl space-y-6">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center space-x-3">
                <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-2xl text-rose-500">
                  <HandCoins size={22} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Lodge Online Loan Application</h3>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Immediate group compliance verification</p>
                </div>
              </div>

              <form onSubmit={handleApplyLoan} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Applying Member Account</label>
                    <select 
                      required
                      className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-sm font-semibold"
                      value={appForm.memberId}
                      onChange={e => setAppForm({...appForm, memberId: e.target.value})}
                    >
                      <option value="">Select applicant...</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.memberId})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Desired Principal ($)</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number"
                        required
                        className="w-full pl-8 pr-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none text-base font-black transition-all"
                        value={appForm.principal}
                        onChange={e => setAppForm({...appForm, principal: e.target.value})}
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Interest Rate (% / month)</label>
                    <input 
                      type="number"
                      required
                      className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-sm font-semibold"
                      value={appForm.rate}
                      onChange={e => setAppForm({...appForm, rate: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Term period (Months)</label>
                    <input 
                      type="number"
                      required
                      className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-sm font-semibold"
                      value={appForm.period}
                      onChange={e => setAppForm({...appForm, period: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Amortization logic</label>
                    <select 
                      className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-sm font-semibold"
                      value={appForm.interestType}
                      onChange={e => setAppForm({...appForm, interestType: e.target.value as InterestType})}
                    >
                      <option value={InterestType.FLAT}>Flat Monthly Interest</option>
                      <option value={InterestType.REDUCING_BALANCE}>Reducing Balance Amortization</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Loan Purpose & Allocation Reason</label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. Agricultural seed purchase, School tuition fees, Business capital expansion"
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-sm font-medium"
                    value={appForm.purpose}
                    onChange={e => setAppForm({...appForm, purpose: e.target.value})}
                  />
                </div>

                <button 
                  type="submit" 
                  className="w-full bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-extrabold py-3.5 rounded-2xl shadow-lg transition-all text-xs uppercase tracking-wider"
                >
                  File Online Loan Request
                </button>
              </form>
            </div>
          </div>

          {/* Interactive Calculator Sandbox */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 p-6 rounded-3xl shadow-xl text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/5 rounded-full blur-2xl"></div>
              
              <div className="space-y-4">
                <span className="text-xs font-bold text-rose-400 uppercase tracking-widest flex items-center space-x-1.5">
                  <Calculator size={14} />
                  <span>Amortization Sandbox</span>
                </span>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Real-time preview of total liability compounding values before lodging the application.
                </p>

                <div className="space-y-3 pt-4 border-t border-slate-800/60">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">Simulated Principal:</span>
                    <span className="font-mono font-bold">{appForm.principal ? formatter.format(parseFloat(appForm.principal)) : '$0.00'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">Total Interest Payable:</span>
                    <span className="font-mono text-rose-400 font-bold">
                      {appForm.principal && appForm.rate && appForm.period ? 
                        formatter.format(
                          FinanceEngine.calculateTotalPayable(parseFloat(appForm.principal), parseFloat(appForm.rate), parseInt(appForm.period), appForm.interestType) - parseFloat(appForm.principal)
                        ) : '$0.00'
                      }
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs border-t border-slate-850 pt-3">
                    <span className="text-slate-300 font-bold">Aggregate Repayable:</span>
                    <span className="font-mono text-emerald-400 font-black text-base">
                      {appForm.principal && appForm.rate && appForm.period ? 
                        formatter.format(
                          FinanceEngine.calculateTotalPayable(parseFloat(appForm.principal), parseFloat(appForm.rate), parseInt(appForm.period), appForm.interestType)
                        ) : '$0.00'
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* AMORTIZATION SCHEDULE MODAL */}
      {showScheduleModal && selectedScheduleLoan && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-rose-950 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center gap-4">
              <div>
                <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                  <Calendar size={20} className="text-rose-500" />
                  Repayment Schedule Blueprint
                </h2>
                <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest">
                  {members.find(m => m.id === selectedScheduleLoan.memberId)?.name} • {selectedScheduleLoan.interestType} model
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    const borrower = members.find(m => m.id === selectedScheduleLoan.memberId);
                    const symbol = StorageService.getCurrencySymbol();
                    const formattedSchedule = scheduleData.map(inst => ({
                      month: inst.period,
                      dueDate: new Date(inst.dueDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
                      principalPayment: inst.principal,
                      interestPayment: inst.interest,
                      totalPayment: inst.total,
                      remainingBalance: inst.remainingBalance
                    }));
                    PDFGeneratorService.exportLoanSchedulePDF(
                      selectedScheduleLoan,
                      borrower?.name || 'Borrower',
                      formattedSchedule,
                      symbol
                    );
                  }}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow flex items-center space-x-1.5 transition-all active:scale-95"
                >
                  <FileText size={14} />
                  <span>Export Schedule PDF</span>
                </button>
                <button 
                  onClick={() => setShowScheduleModal(false)} 
                  className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
                >
                  <CloseIcon size={18} />
                </button>
              </div>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <span className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Principal Disbursed</span>
                  <p className="text-base font-bold text-slate-800 dark:text-slate-100 font-mono">{formatter.format(selectedScheduleLoan.principal)}</p>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <span className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Total Compounding Interest</span>
                  <p className="text-base font-bold text-rose-500 font-mono">{formatter.format(selectedScheduleLoan.totalPayable - selectedScheduleLoan.principal)}</p>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <span className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Target Term Duration</span>
                  <p className="text-base font-bold text-slate-850 dark:text-slate-100">{selectedScheduleLoan.period} Months</p>
                </div>
              </div>

              <div className="overflow-y-auto overflow-x-auto max-h-[300px] border border-slate-100 dark:border-slate-800 rounded-2xl">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                    <tr>
                      <th className="px-4 py-3"># Period</th>
                      <th className="px-4 py-3">Estimated Date</th>
                      <th className="px-4 py-3">Base Principal</th>
                      <th className="px-4 py-3">Interest Fee</th>
                      <th className="px-4 py-3">Monthly installment</th>
                      <th className="px-4 py-3 text-right">Outstanding balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {scheduleData.map((inst) => (
                      <tr key={inst.period} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 text-xs">
                        <td className="px-4 py-3 font-mono font-bold text-slate-400">{inst.period}</td>
                        <td className="px-4 py-3 text-slate-650 dark:text-slate-300">
                          {new Date(inst.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300 font-mono">{formatter.format(inst.principal)}</td>
                        <td className="px-4 py-3 text-rose-500 font-mono">{formatter.format(inst.interest)}</td>
                        <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-100 font-mono">{formatter.format(inst.total)}</td>
                        <td className="px-4 py-3 text-right text-slate-400 text-xs font-mono">{formatter.format(inst.remainingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="mt-5 flex items-start gap-3 bg-blue-50 dark:bg-blue-900/10 p-4 rounded-2xl text-blue-800 dark:text-blue-300 text-xs leading-relaxed">
                <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
                <p>
                  Amortization schedules serve as regulatory guidelines for repayment targets. Disciplinary late fees may accrue if payments miss compliance dates.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPAYMENT INSTALLMENT MODAL */}
      {showRepayModal && selectedLoan && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-rose-950 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div className="space-y-0.5">
                <h2 className="text-base font-black tracking-tight">Record Credit Installment Repayment</h2>
                <p className="text-[9px] text-rose-400 font-bold uppercase tracking-widest">Cooperative Liquidity Protocol</p>
              </div>
              <button 
                onClick={() => setShowRepayModal(false)} 
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleRepay} className="p-6 space-y-4">
              <div className="bg-rose-50 dark:bg-rose-950/10 border border-rose-100/30 p-4 rounded-2xl">
                <span className="text-[9px] text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider block">Remaining liability</span>
                <p className="text-xs sm:text-sm md:text-base lg:text-lg xl:text-xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1 whitespace-nowrap overflow-x-auto scrollbar-none">
                  {formatter.format(selectedLoan.totalPayable - selectedLoan.paidAmount)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Amount Paid ($)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                  <input 
                    type="number"
                    required
                    step="0.01"
                    className="w-full pl-8 pr-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none text-xl font-black transition-all"
                    value={repayForm.amount}
                    onChange={e => setRepayForm({...repayForm, amount: e.target.value})}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Target Compliance Due Date (Optional)</label>
                <div className="relative">
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                  <input 
                    type="date"
                    className="w-full pl-11 pr-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-xs font-semibold"
                    value={repayForm.dueDate}
                    onChange={e => setRepayForm({...repayForm, dueDate: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Accounting Note</label>
                <input 
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-xs font-medium"
                  value={repayForm.note}
                  onChange={e => setRepayForm({...repayForm, note: e.target.value})}
                />
              </div>

              <button 
                type="submit" 
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold py-3.5 rounded-2xl shadow-lg transition-all text-xs uppercase tracking-wider mt-4"
              >
                Record Payment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* REJECTION ADJUDICATION MODAL */}
      {rejectionModalAppId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-rose-950 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div className="space-y-0.5">
                <h2 className="text-base font-black tracking-tight">Decline Application</h2>
                <p className="text-[9px] text-rose-400 font-bold uppercase tracking-widest">Credit Adjudication Decision</p>
              </div>
              <button 
                onClick={() => setRejectionModalAppId(null)} 
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleRejectApplication} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5 font-bold">Reason for credit denial</label>
                <textarea 
                  required
                  rows={3}
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-xs font-medium"
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                  placeholder="e.g. Insufficient savings balance, high leverage ratio, poor historical credit compliance."
                />
              </div>

              <div className="flex space-x-3">
                <button 
                  type="button" 
                  onClick={() => setRejectionModalAppId(null)}
                  className="flex-1 py-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold rounded-2xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-2xl text-xs uppercase shadow-md"
                >
                  Confirm Decline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANUAL ROLLOVER MODAL */}
      {showManualRolloverModal && manualRolloverLoan && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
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
                onClick={() => setShowManualRolloverModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleExecuteManualRollover} className="p-6 space-y-4">
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-800/50 p-4 rounded-2xl">
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wider block">Unpaid Liability Being Rolled Over</span>
                <p className="text-xl font-mono font-black text-amber-600 dark:text-amber-400 mt-1">
                  {formatter.format(manualRolloverLoan.totalPayable - manualRolloverLoan.paidAmount)}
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
                  value={manualRolloverRate}
                  onChange={e => setManualRolloverRate(e.target.value)}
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
                      +{formatter.format(Math.round((manualRolloverLoan.totalPayable - manualRolloverLoan.paidAmount) * ((parseFloat(manualRolloverRate) || manualRolloverLoan.interestRate) / 100)))}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1">
                    <span className="text-slate-700 dark:text-slate-300 font-bold">New Total Payable:</span>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {formatter.format(manualRolloverLoan.totalPayable + Math.round((manualRolloverLoan.totalPayable - manualRolloverLoan.paidAmount) * ((parseFloat(manualRolloverRate) || manualRolloverLoan.interestRate) / 100)))}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  Rollover Accounting Note / Reason
                </label>
                <input 
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-medium"
                  value={manualRolloverNote}
                  onChange={e => setManualRolloverNote(e.target.value)}
                />
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/30 p-3 rounded-2xl border border-blue-100 dark:border-blue-900/40 text-[10px] text-blue-700 dark:text-blue-300 flex items-start gap-2">
                <Info size={14} className="shrink-0 mt-0.5 text-blue-500" />
                <p>
                  Executing manual rollover resets the 31-day automatic rollover countdown timer starting from today ({new Date().toLocaleDateString()}). Automatic rollover will not trigger again until another 31 days pass.
                </p>
              </div>

              <div className="flex space-x-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowManualRolloverModal(false)}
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

      {/* ROLLOVER HISTORY AUDIT MODAL */}
      {showRolloverHistoryModal && rolloverHistoryLoan && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <History size={18} className="text-indigo-400" />
                  Rollover Audit Track Log
                </h3>
                <p className="text-[10px] text-indigo-300 font-bold uppercase tracking-widest">
                  Loan Ref #{rolloverHistoryLoan.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button 
                onClick={() => setShowRolloverHistoryModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl">
                {rolloverHistoryLoan.rolloverHistory?.map((rec, i) => (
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

                {(!rolloverHistoryLoan.rolloverHistory || rolloverHistoryLoan.rolloverHistory.length === 0) && (
                  <div className="p-8 text-center text-slate-400 italic text-xs">
                    No rollover events recorded for this sub-loan account yet.
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowRolloverHistoryModal(false)}
                className="w-full py-3 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase rounded-2xl"
              >
                Close Audit Log
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACCUMULATION TOP-UP HISTORY MODAL */}
      {showAccumulationHistoryModal && accumulationHistoryLoan && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 text-white border-b border-purple-900/40 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <History size={18} className="text-purple-400" />
                  Loan Accumulation & Top-Up Lineage
                </h3>
                <p className="text-[10px] text-purple-300 font-bold uppercase tracking-widest">
                  Active Loan Ref #{accumulationHistoryLoan.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button 
                onClick={() => setShowAccumulationHistoryModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4 text-xs space-y-1">
                <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                  <span>Current Accumulated Principal:</span>
                  <span className="font-mono text-purple-600 dark:text-purple-400 font-black">{formatter.format(accumulationHistoryLoan.principal)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                  <span>Current Total Payable:</span>
                  <span className="font-mono text-rose-500 font-black">{formatter.format(accumulationHistoryLoan.totalPayable)}</span>
                </div>
              </div>

              <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl">
                {accumulationHistoryLoan.mergedHistory?.map((rec, i) => {
                  const recDate = new Date(rec.date);
                  const diffDays = Math.floor((new Date().getTime() - recDate.getTime()) / (1000 * 60 * 60 * 24));
                  const isUnder30Days = diffDays < 30;

                  return (
                    <div key={rec.id || i} className="p-4 space-y-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                          {rec.addedPrincipal ? 'LOAN TOP-UP ACCUMULATION' : 'CONSOLIDATED ROLLOVER MERGE'}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          {recDate.toLocaleString()} ({diffDays}d ago)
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
                      </div>
                    </div>
                  );
                })}

                {(!accumulationHistoryLoan.mergedHistory || accumulationHistoryLoan.mergedHistory.length === 0) && (
                  <div className="p-8 text-center text-slate-400 italic text-xs">
                    No accumulation top-up history records found for this loan.
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowAccumulationHistoryModal(false)}
                className="w-full py-3 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase rounded-2xl"
              >
                Close Lineage Audit Log
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[100] p-4 rounded-2xl shadow-2xl flex items-center space-x-3 border animate-in slide-in-from-bottom duration-300 ${
          toast.type === 'success' 
            ? 'bg-slate-900 border-emerald-500 text-white' 
            : toast.type === 'error'
            ? 'bg-rose-950 border-rose-500 text-white' 
            : 'bg-slate-900 border-indigo-500 text-white'
        }`}>
          <div className={`w-2 h-2 rounded-full ${
            toast.type === 'success' ? 'bg-emerald-500' : toast.type === 'error' ? 'bg-rose-500' : 'bg-indigo-500'
          }`} />
          <span className="font-extrabold text-xs tracking-tight">{toast.message}</span>
          <button onClick={() => setToast(null)} className="hover:opacity-80 font-mono text-[10px] font-bold text-slate-400 pl-2">✕</button>
        </div>
      )}

    </div>
  );
};

export default LoanManager;
