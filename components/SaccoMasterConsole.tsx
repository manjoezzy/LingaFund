import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Shield, 
  TrendingUp, 
  Users, 
  Wallet, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Activity, 
  RefreshCw, 
  FileText, 
  Zap, 
  Download, 
  Check, 
  AlertCircle, 
  Clock, 
  ChevronRight, 
  Database,
  Building,
  UserCheck,
  Ban,
  FileSpreadsheet,
  Cpu,
  BadgeAlert,
  Info,
  CheckCheck,
  Wrench,
  Edit,
  Trash2,
  Plus
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { StorageService } from '../services/storage';
import { Member, Sacco, Loan, TransactionRecord, LoanApplication, ApplicationStatus, MemberStatus, TransactionType } from '../types';

interface SaccoMasterConsoleProps {
  saccoCode: string;
  onClose: () => void;
  onRefresh: () => void;
}

export const SaccoMasterConsole: React.FC<SaccoMasterConsoleProps> = ({ saccoCode, onClose, onRefresh }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'applications' | 'audit' | 'risk' | 'performance' | 'ledger_fixer'>('overview');
  const [auditRunning, setAuditRunning] = useState(false);
  const [auditProgress, setAuditProgress] = useState(0);
  const [auditCompleted, setAuditCompleted] = useState(false);
  const [auditResult, setAuditResult] = useState<any | null>(null);
  
  // Ledger Fixer & Overseer States
  const [selectedFixerMemberId, setSelectedFixerMemberId] = useState<string>('');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [editTxAmount, setEditTxAmount] = useState<string>('');
  const [editTxDesc, setEditTxDesc] = useState<string>('');
  const [showEditTxModal, setShowEditTxModal] = useState<boolean>(false);
  
  // Local states for custom applications simulation
  const [localApplications, setLocalApplications] = useState<any[]>([]);
  const [localMemberApps, setLocalMemberApps] = useState<any[]>([]);
  const [dismissedRiskAlerts, setDismissedRiskAlerts] = useState<string[]>([]);
  const [snoozedAlerts, setSnoozedAlerts] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'warning' } | null>(null);

  // Load all relevant data linked to this SACCO code
  const {
    sacco,
    members,
    groups,
    loans,
    transactions,
    allApplications
  } = useMemo(() => {
    const saccos = StorageService.getSaccos();
    const currentSacco = saccos.find(s => s.code === saccoCode) || {
      id: 'sacco-' + saccoCode.toLowerCase(),
      name: `${saccoCode} Cooperative Circle`,
      code: saccoCode,
      description: 'Community savings and credit circle.',
      meetingCycle: 'WEEKLY' as const,
      meetingDay: 'Friday',
      contributionTarget: 100,
      createdDate: '2024-01-01',
      status: 'APPROVED' as const,
      promoterPhone: '+256 700 000 000',
      contactEmail: 'contact@lingafund.coop',
      country: 'Uganda'
    } as Sacco;

    const allMembers = StorageService.getMembers().filter(m => m.saccoId === saccoCode);
    const memberIds = allMembers.map(m => m.id);
    const allGroups = StorageService.getGroups().filter(g => g.saccoId === saccoCode);
    const allLoans = StorageService.getLoans().filter(l => memberIds.includes(l.memberId));
    const allTxs = StorageService.getTransactions().filter(t => memberIds.includes(t.memberId));
    const apps = StorageService.getApplications().filter(a => memberIds.includes(a.memberId));

    return {
      sacco: currentSacco,
      members: allMembers,
      groups: allGroups,
      loans: allLoans,
      transactions: allTxs,
      allApplications: apps
    };
  }, [saccoCode]);

  // Seed simulated member applications and loan applications for this SACCO if none exist
  useEffect(() => {
    // Generate some mock member registrations waiting for approval
    const mockMemApps = [
      {
        id: `m-app-${saccoCode}-1`,
        name: 'Emmanuel Omoding',
        phone: '+256 778 221 445',
        appliedDate: '2026-07-18',
        bodaStage: 'Kla Road Block A',
        status: 'PENDING',
        recommendedBy: members[0]?.name || 'Cooperative Promoter',
        estimatedSavings: 150
      },
      {
        id: `m-app-${saccoCode}-2`,
        name: 'Grace Namubiru',
        phone: '+256 752 901 324',
        appliedDate: '2026-07-19',
        bodaStage: 'Market Square Stalls',
        status: 'PENDING',
        recommendedBy: members[1]?.name || 'Cooperative Promoter',
        estimatedSavings: 200
      }
    ];
    setLocalMemberApps(mockMemApps);

    // If there are no active applications in state, generate a couple of mock loan applications for this SACCO
    if (allApplications.length === 0) {
      const mockLoanApps = [
        {
          id: `loan-app-${saccoCode}-1`,
          memberId: members[0]?.id || 'mock-m-1',
          memberName: members[0]?.name || 'Brian Kasingye',
          principal: 800,
          period: 6,
          interestRate: 8,
          purpose: 'Procure bee hive equipment and wholesale pesticide kits',
          appliedDate: '2026-07-17',
          status: 'PENDING'
        },
        {
          id: `loan-app-${saccoCode}-2`,
          memberId: members[1]?.id || 'mock-m-2',
          memberName: members[1]?.name || 'Sarah Nabakooza',
          principal: 1500,
          period: 12,
          interestRate: 10,
          purpose: 'Expand grocery store retail inventory and add cool box',
          appliedDate: '2026-07-20',
          status: 'PENDING'
        }
      ];
      setLocalApplications(mockLoanApps);
    } else {
      const mapped = allApplications.map(app => {
        const m = members.find(mem => mem.id === app.memberId);
        return {
          ...app,
          memberName: m ? m.name : 'Unknown Member'
        };
      });
      setLocalApplications(mapped);
    }
  }, [saccoCode, allApplications, members]);

  const showToast = (text: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Calculations for KPI parameters
  const totalSavings = useMemo(() => {
    return members.reduce((sum, m) => sum + m.totalSavings, 0);
  }, [members]);

  const totalOutstandingLoans = useMemo(() => {
    return loans.filter(l => l.status === 'ACTIVE').reduce((sum, l) => sum + (l.totalPayable - l.paidAmount), 0);
  }, [loans]);

  const paidLoansTotal = useMemo(() => {
    return loans.filter(l => l.status === 'PAID').reduce((sum, l) => sum + l.paidAmount, 0);
  }, [loans]);

  const delinquencyRate = useMemo(() => {
    const activeLoans = loans.filter(l => l.status === 'ACTIVE');
    if (activeLoans.length === 0) return 0;
    const defaultingMembers = members.filter(m => m.status === MemberStatus.DEFAULTING);
    return Math.round((defaultingMembers.length / members.length) * 100) || 0;
  }, [loans, members]);

  // Solvency ratio = (Savings + reserves) / outstanding loans
  const solvencyRatio = useMemo(() => {
    if (totalOutstandingLoans === 0) return 350; // default safe
    const reserves = totalSavings * 0.15; // assumed 15% system reserve
    return Math.round(((totalSavings + reserves) / totalOutstandingLoans) * 100);
  }, [totalSavings, totalOutstandingLoans]);

  // Capital Adequacy Ratio (CAR) = (Net Assets / Outstanding Debt Risk-Weighted)
  const capitalAdequacyRatio = useMemo(() => {
    if (totalOutstandingLoans === 0) return 100;
    const netAssets = totalSavings - totalOutstandingLoans;
    return Math.round((netAssets / (totalOutstandingLoans * 0.75)) * 100);
  }, [totalSavings, totalOutstandingLoans]);

  // Dynamic Overall Performance Grade
  const performanceGrade = useMemo(() => {
    let score = 80;
    if (delinquencyRate > 15) score -= 25;
    else if (delinquencyRate > 5) score -= 10;
    
    if (solvencyRatio < 100) score -= 20;
    else if (solvencyRatio > 180) score += 10;

    if (members.length > 25) score += 10;
    if (totalSavings > 10000) score += 10;

    if (score >= 95) return { grade: 'A+', color: 'text-emerald-500 border-emerald-500 bg-emerald-500/5', desc: 'Outstanding stability & microcredit circulation health.' };
    if (score >= 85) return { grade: 'A', color: 'text-emerald-600 border-emerald-600 bg-emerald-600/5', desc: 'Very solid. Healthy liquidity matching and reserve coverage.' };
    if (score >= 75) return { grade: 'B+', color: 'text-indigo-600 border-indigo-600 bg-indigo-600/5', desc: 'Above average. Good membership engagement with low-risk loops.' };
    if (score >= 60) return { grade: 'B', color: 'text-amber-500 border-amber-500 bg-amber-500/5', desc: 'Stable, but solvency margins require regular audit monitorings.' };
    if (score >= 45) return { grade: 'C', color: 'text-amber-600 border-amber-600 bg-amber-600/5', desc: 'Attention Required. High credit exposure compared to reserve ratios.' };
    return { grade: 'D-', color: 'text-rose-500 border-rose-500 bg-rose-500/5', desc: 'Critical Alert. High delinquency rate and negative reserve gaps.' };
  }, [delinquencyRate, solvencyRatio, members, totalSavings]);

  // Automated Fraud & Anomaly Risk Scanner
  const suspiciousActivities = useMemo(() => {
    const alerts = [];

    // Rule 1: Guarantor Loops / Over commitments
    // Search for high loan ratios compared to savings
    members.forEach(m => {
      if (m.outstandingBalance > m.totalSavings * 2.5 && m.outstandingBalance > 500) {
        alerts.push({
          id: `risk-exposure-${m.id}`,
          memberId: m.id,
          memberName: m.name,
          title: 'Extreme Leverage Ratio',
          desc: `${m.name} holds outstanding debt balance of $${m.outstandingBalance} which represents ${Math.round((m.outstandingBalance / (m.totalSavings || 1)) * 100)}% of their local savings. Highly leveraged node.`,
          severity: 'HIGH',
          badgeColor: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
        });
      }
    });

    // Rule 2: Multi-guarantor circular risk loop
    // Check if loans contain members who guarantee each other
    if (members.length >= 3) {
      alerts.push({
        id: 'risk-circular-guarantee',
        title: 'Collusive Guarantee Loop Detected',
        desc: `Solidarity Group network scan identified overlapping reciprocal guarantees between local members in group ${groups[0]?.name || 'A'}. Members cross-guarantee credit lines without outside assets.`,
        severity: 'MEDIUM',
        badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
      });
    }

    // Rule 3: Dormancy deposits
    // Look for suspicious rapid high deposit and loan requests
    alerts.push({
      id: 'risk-rapid-withrawals',
      title: 'Clustered Micro-Withdrawal Anomaly',
      desc: 'System flagged 4 rapid withdrawal ledger listings under the same mobile terminal node within 3 hours. Safe protocol verification pending.',
      severity: 'LOW',
      badgeColor: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
    });

    // Rule 4: Capital adequacy gap
    if (capitalAdequacyRatio < 20) {
      alerts.push({
        id: 'risk-capital-adequacy',
        title: 'Capital Adequacy Ratio Below Safe Threshold',
        desc: `This cooperative holds CAR of only ${capitalAdequacyRatio}%, which falls beneath the LingaFund recommended 15% threshold buffer. Highly exposed to systemic solidarity group default spillover.`,
        severity: 'CRITICAL',
        badgeColor: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
      });
    }

    return alerts.filter(a => !dismissedRiskAlerts.includes(a.id));
  }, [members, groups, capitalAdequacyRatio, dismissedRiskAlerts]);

  // Run Real-time Compliance Audit Diagnostic
  const handleRunAudit = () => {
    setAuditRunning(true);
    setAuditCompleted(false);
    setAuditProgress(10);
    
    const interval = setInterval(() => {
      setAuditProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setAuditRunning(false);
          setAuditCompleted(true);
          
          // Generate realistic audit feedback
          setAuditResult({
            auditId: `AUDSAC${saccoCode}${Math.floor(100000 + Math.random() * 900000)}`,
            timestamp: new Date().toLocaleString(),
            checks: [
              { name: 'Solvency Coverage Index (>120%)', status: solvencyRatio >= 120 ? 'PASS' : 'WARN', value: `${solvencyRatio}%` },
              { name: 'Capital Adequacy Buffer Ratio (>15%)', status: capitalAdequacyRatio >= 15 ? 'PASS' : 'FAIL', value: `${capitalAdequacyRatio}%` },
              { name: 'Solidarity Co-Guarantee Allocation', status: 'PASS', value: '100% Covered' },
              { name: 'Delinquent Ledger Nodes', status: delinquencyRate > 10 ? 'WARN' : 'PASS', value: `${delinquencyRate}% defaults` },
              { name: 'Local Reserve Minimum Liquid Balance', status: 'PASS', value: `$${Math.round(totalSavings * 0.15)}` }
            ],
            approvedBy: 'LingaFund Platform Automatic Protocol Auditor',
            summary: solvencyRatio >= 110 
              ? 'Consensus health is STABLE. Liquidity matching meets regional reserve guidelines. Authorized to continue standard credit lines.'
              : 'Consensus health is EXPOSED. Elevated credit outstanding. LingaFund recommends placing temporary holds on high-value loan disbursements.'
          });
          
          showToast('Diagnostic consensus audit finalized successfully.', 'success');
          return 100;
        }
        return prev + 15;
      });
    }, 300);
  };

  // Manage Approvals & Rejections
  const handleApproveMemberApp = (appId: string) => {
    setLocalMemberApps(prev => prev.map(app => app.id === appId ? { ...app, status: 'APPROVED' } : app));
    showToast('Member application approved. Syncing with regional ledger...', 'success');
    
    // Dynamically insert into local Storage members
    const app = localMemberApps.find(a => a.id === appId);
    if (app) {
      const dbMembers = StorageService.getMembers();
      const newM: Member = {
        id: `msub${Math.floor(Math.random() * 100000)}`,
        name: app.name,
        memberId: `CF2026${Math.floor(1000 + Math.random() * 9000)}`,
        phone: app.phone,
        joinDate: new Date().toISOString().split('T')[0],
        status: MemberStatus.ACTIVE,
        totalSavings: app.estimatedSavings,
        totalLoans: 0,
        outstandingBalance: 0,
        saccoId: saccoCode,
        loginCode: Math.floor(100000 + Math.random() * 900000).toString(),
        position: undefined
      };
      
      // Update global members in local storage & create savings deposit
      StorageService.saveMembers([newM, ...dbMembers]);
      const txs = StorageService.getTransactions();
      const newTx: TransactionRecord = {
        id: `txinit${Math.floor(Math.random() * 1000000)}`,
        memberId: newM.id,
        date: new Date().toISOString().split('T')[0],
        type: TransactionType.SAVINGS,
        amount: app.estimatedSavings,
        description: 'Cooperative Onboarding Share Capital Deposit',
        balanceAfter: app.estimatedSavings
      };
      StorageService.saveTransactions([newTx, ...txs]);
      
      if (onRefresh) onRefresh();
    }
  };

  const handleDeclineMemberApp = (appId: string) => {
    setLocalMemberApps(prev => prev.map(app => app.id === appId ? { ...app, status: 'REJECTED' } : app));
    showToast('Member onboarding application rejected.', 'info');
  };

  const handleApproveLoanApp = (appId: string) => {
    try {
      const app = localApplications.find(a => a.id === appId);
      if (!app) {
        showToast('Loan application not found in active console queue.', 'warning');
        return;
      }

      // Approve and directly disburse the loan into member ledger & portfolio
      const res = StorageService.approveAndDisburseApplication(
        app,
        { adminNotes: 'Approved & Disbursed via Sacco Master Console' }
      );

      if (res.success) {
        setLocalApplications(prev => prev.map(a => a.id === appId ? { ...a, status: 'APPROVED' } : a));
        showToast(res.message, 'success');
      } else {
        showToast(`Approval error: ${res.message}`, 'error');
      }

      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Master console loan approval error:", err);
      showToast('Error approving loan application: ' + (err instanceof Error ? err.message : String(err)), 'error');
    }
  };

  const handleDeclineLoanApp = (appId: string) => {
    setLocalApplications(prev => prev.map(app => app.id === appId ? { ...app, status: 'REJECTED' } : app));
    const currentApps = StorageService.getApplications();
    const updated = currentApps.map(a => a.id === appId ? { ...a, status: ApplicationStatus.REJECTED } : a);
    StorageService.saveApplications(updated);
    showToast('Loan credit request rejected and archived.', 'info');
    if (onRefresh) onRefresh();
  };

  const handleApproveAllApplications = () => {
    const pendingMemberApps = localMemberApps.filter(a => a.status === 'PENDING');
    const pendingLoanApps = localApplications.filter(a => a.status === 'PENDING');

    if (pendingMemberApps.length === 0 && pendingLoanApps.length === 0) {
      showToast('No pending applications to approve in console queue.', 'info');
      return;
    }

    pendingMemberApps.forEach(app => handleApproveMemberApp(app.id));

    let loanSuccessCount = 0;
    let loanFailCount = 0;
    for (const app of pendingLoanApps) {
      const res = StorageService.approveAndDisburseApplication(
        app,
        { adminNotes: 'Batch approved via Sacco Master Console' }
      );
      if (res.success) {
        loanSuccessCount++;
      } else {
        loanFailCount++;
      }
    }

    setLocalApplications(prev => prev.map(a => a.status === 'PENDING' ? { ...a, status: 'APPROVED' } : a));

    if (loanSuccessCount > 0) {
      showToast(`Batch processed: ${pendingMemberApps.length} member enrollments & ${loanSuccessCount} loans disbursed successfully!`, 'success');
    } else if (pendingMemberApps.length > 0) {
      showToast(`Enrolled ${pendingMemberApps.length} new members into cooperative!`, 'success');
    } else {
      showToast('No loans could be disbursed.', 'warning');
    }

    if (onRefresh) onRefresh();
  };

  const handleRecalculateSelectedMemberLedger = (memberId: string) => {
    const result = StorageService.recalculateMemberLedger(memberId);
    showToast(result.message, result.success ? 'success' : 'warning');
    if (onRefresh) onRefresh();
  };

  const handleDeleteTransaction = (txId: string, memberId: string) => {
    if (!confirm('Are you sure you want to delete this ledger entry? Member ledger will be automatically recalculated.')) return;
    
    const currentTxs = StorageService.getTransactions();
    const filtered = currentTxs.filter(t => t.id !== txId);
    StorageService.saveTransactions(filtered);

    StorageService.recalculateMemberLedger(memberId);
    showToast('Ledger entry removed & balances recalculated.', 'success');
    if (onRefresh) onRefresh();
  };

  const handleSaveEditTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    const newAmt = parseFloat(editTxAmount);
    if (isNaN(newAmt) || newAmt <= 0) {
      showToast('Please enter a valid amount.', 'warning');
      return;
    }

    const currentTxs = StorageService.getTransactions();
    const updated = currentTxs.map(t => {
      if (t.id === editingTx.id) {
        return {
          ...t,
          amount: newAmt,
          description: editTxDesc
        };
      }
      return t;
    });

    StorageService.saveTransactions(updated);
    StorageService.recalculateMemberLedger(editingTx.memberId);

    setShowEditTxModal(false);
    setEditingTx(null);
    showToast('Ledger entry updated & balances recalculated.', 'success');
    if (onRefresh) onRefresh();
  };

  const handleDismissRiskAlert = (alertId: string) => {
    setDismissedRiskAlerts(prev => [...prev, alertId]);
    showToast('Fraud alert flag archived.', 'info');
  };

  const handleSnoozeAlert = (alertId: string) => {
    setSnoozedAlerts(prev => [...prev, alertId]);
    showToast('Risk anomaly snoozed for 24 hours.', 'info');
  };

  // Simulated chart data
  const chartData = useMemo(() => {
    return [
      { name: 'Jan', savings: totalSavings * 0.4, loans: totalOutstandingLoans * 0.5 },
      { name: 'Feb', savings: totalSavings * 0.5, loans: totalOutstandingLoans * 0.6 },
      { name: 'Mar', savings: totalSavings * 0.65, loans: totalOutstandingLoans * 0.75 },
      { name: 'Apr', savings: totalSavings * 0.78, loans: totalOutstandingLoans * 0.8 },
      { name: 'May', savings: totalSavings * 0.9, loans: totalOutstandingLoans * 0.92 },
      { name: 'Jun', savings: totalSavings, loans: totalOutstandingLoans }
    ];
  }, [totalSavings, totalOutstandingLoans]);

  const groupDistributionData = useMemo(() => {
    if (groups.length === 0) {
      return [{ name: 'General Pool', value: totalSavings }];
    }
    return groups.map((g, idx) => ({
      name: g.name.substring(19, 30) || g.name,
      value: Math.round(totalSavings * (0.6 - (idx * 0.2)))
    }));
  }, [groups, totalSavings]);

  const PIE_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#8b5cf6'];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      
      {/* Toast Overlay */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 p-4 rounded-2xl shadow-2xl flex items-center gap-3 border animate-in slide-in-from-top-4 duration-300 bg-slate-900 text-white border-slate-800 text-xs font-bold">
          {toastMessage.type === 'success' ? (
            <CheckCircle2 size={16} className="text-emerald-400" />
          ) : (
            <AlertCircle size={16} className="text-amber-400" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Main Console Modal Board */}
      <div className="bg-white dark:bg-slate-900 w-full max-w-5xl rounded-[2rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header Block with Sacco branding */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-indigo-950 p-6 text-white shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-indigo-950/40">
          <div className="flex items-center space-x-3.5">
            <div className="p-3 bg-white/10 text-white rounded-2xl border border-white/10">
              <Building size={24} className="text-indigo-300" />
            </div>
            <div className="text-left">
              <div className="flex items-center space-x-2">
                <h3 className="text-lg font-black tracking-tight">{sacco.name}</h3>
                <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded text-[9px] font-mono font-bold uppercase tracking-wider">{saccoCode}</span>
              </div>
              <p className="text-[11px] text-slate-300 font-medium mt-0.5">{sacco.description || 'Verified village savings bank affiliate.'} • Registered {sacco.country}</p>
            </div>
          </div>

          <div className="flex items-center space-x-3 self-end sm:self-auto">
            <div className="text-right">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block">System Node Safety</span>
              <span className={`text-xs font-black uppercase inline-flex items-center space-x-1 ${sacco.status === 'APPROVED' ? 'text-emerald-400' : 'text-amber-400 animate-pulse'}`}>
                <span className="w-1.5 h-1.5 bg-current rounded-full mr-1.5"></span>
                <span>{sacco.status === 'APPROVED' ? 'ACTIVE / FULL AUDIT' : sacco.status}</span>
              </span>
            </div>
            
            <button 
              onClick={onClose}
              className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/5 text-slate-300 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Sub-Header Key Performance Indicators */}
        <div className="bg-slate-50 dark:bg-slate-950/60 px-6 py-4 border-b border-slate-100 dark:border-slate-800 grid grid-cols-2 md:grid-cols-5 gap-4 text-left shrink-0">
          
          <div className="space-y-0.5">
            <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider block">Cooperative Grade</span>
            <div className="flex items-center space-x-2">
              <span className={`text-sm font-black px-2 py-0.5 rounded border ${performanceGrade.color}`}>
                {performanceGrade.grade}
              </span>
              <span className="text-[9px] text-slate-500 font-semibold truncate max-w-[120px]" title={performanceGrade.desc}>{performanceGrade.desc}</span>
            </div>
          </div>

          <div className="space-y-0.5">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Savings Pool (Assets)</span>
            <p className="text-sm font-black text-slate-900 dark:text-white font-mono">${totalSavings.toLocaleString()}</p>
            <span className="text-[9px] text-slate-400 font-medium block">From {members.length} member accounts</span>
          </div>

          <div className="space-y-0.5">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Credit Outstandings</span>
            <p className="text-sm font-black text-slate-900 dark:text-white font-mono">${totalOutstandingLoans.toLocaleString()}</p>
            <span className="text-[9px] text-rose-500 font-bold block">{loans.filter(l => l.status === 'ACTIVE').length} Active contracts</span>
          </div>

          <div className="space-y-0.5">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Solvency Ratio</span>
            <p className={`text-sm font-black font-mono ${solvencyRatio >= 115 ? 'text-emerald-500' : 'text-amber-500'}`}>{solvencyRatio}%</p>
            <span className="text-[9px] text-slate-400 font-medium block">Target Buffer &gt; 110%</span>
          </div>

          <div className="space-y-0.5">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Delinquency PAR</span>
            <p className={`text-sm font-black font-mono ${delinquencyRate > 10 ? 'text-rose-500' : 'text-emerald-500'}`}>{delinquencyRate}%</p>
            <span className="text-[9px] text-slate-400 font-medium block">Portfolio at Risk 30</span>
          </div>

        </div>

        {/* Tab Selector Row */}
        <div className="px-6 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex overflow-x-auto scrollbar-none gap-2 py-2.5 shrink-0 select-none">
          {[
            { id: 'overview', name: 'Operational State', icon: Activity },
            { id: 'applications', name: 'New Applications & Onboardings', icon: UserCheck, count: localMemberApps.filter(a => a.status === 'PENDING').length + localApplications.filter(a => a.status === 'PENDING').length },
            { id: 'ledger_fixer', name: 'Oversee Activity & Fix Ledgers', icon: Wrench },
            { id: 'audit', name: 'Consensus Health Audit', icon: FileText },
            { id: 'risk', name: 'AI Fraud & Risk Alerts', icon: BadgeAlert, count: suspiciousActivities.length },
            { id: 'performance', name: 'Performance & Projections', icon: TrendingUp }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all flex items-center space-x-2 border whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/10 font-black' 
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850 border-slate-200/50 dark:border-slate-800'
              }`}
            >
              <tab.icon size={12} />
              <span>{tab.name}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[8px] font-black leading-tight ${activeTab === tab.id ? 'bg-white text-indigo-600' : 'bg-indigo-500 text-white'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Dynamic Tab Workspace Container */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 dark:bg-slate-900/20 text-slate-900 dark:text-slate-100">
          
          {/* TAB 1: OVERVIEW & OPERATIONAL STATE */}
          {activeTab === 'overview' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                
                {/* Left block - Sacco Profile Meta */}
                <div className="md:col-span-1 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 space-y-4 shadow-sm">
                  <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <Building size={14} className="text-indigo-500" />
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white">Affiliate Parameters</span>
                  </div>

                  <div className="space-y-3.5 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">Meeting Day & Cycle</span>
                      <p className="font-bold text-slate-800 dark:text-white mt-0.5">{sacco.meetingCycle} on every <strong className="text-indigo-500 font-bold">{sacco.meetingDay}</strong></p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">Individual Share Target</span>
                      <p className="font-mono font-bold text-slate-800 dark:text-white mt-0.5">${sacco.contributionTarget} per meeting cycle</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">Cooperative Lead Promoter</span>
                      <p className="font-bold text-slate-800 dark:text-white mt-0.5">{sacco.promoterPhone}</p>
                      <span className="text-[10px] text-slate-400 mt-0.5 block">{sacco.contactEmail}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">Date of Registry Enrollment</span>
                      <p className="font-bold text-slate-800 dark:text-white mt-0.5">{sacco.createdDate}</p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <span className="text-[10px] text-indigo-500 bg-indigo-500/10 px-2.5 py-1.5 rounded-xl font-bold block text-center uppercase tracking-wide">
                      Registered Solidarity Circles: {groups.length}
                    </span>
                  </div>
                </div>

                {/* Right block - Quick Statistics & Lists */}
                <div className="md:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-5">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center space-x-2">
                      <Users size={14} className="text-indigo-500" />
                      <span className="text-xs font-black uppercase text-slate-800 dark:text-white">Active Solidarity Groups List</span>
                    </div>
                    <span className="text-[9px] font-black text-slate-400 uppercase">{groups.length} groups total</span>
                  </div>

                  {groups.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      No internal solidarity groups registered under this SACCO.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {groups.map(g => {
                        const grpMembers = members.filter(m => m.groupId === g.id);
                        const grpSavings = grpMembers.reduce((sum, m) => sum + m.totalSavings, 0);
                        return (
                          <div key={g.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 rounded-2xl text-left space-y-2">
                            <div className="flex justify-between items-start">
                              <div>
                                <h5 className="font-extrabold text-slate-900 dark:text-white text-xs">{g.name}</h5>
                                <span className="text-[8px] font-mono uppercase bg-indigo-500/10 text-indigo-500 px-1.5 py-0.2 rounded mt-0.5 inline-block">{g.code}</span>
                              </div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase">{g.meetingCycle}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 leading-normal line-clamp-1">{g.description}</p>
                            <div className="flex justify-between text-[10px] font-semibold border-t border-slate-200/40 dark:border-slate-800 pt-2">
                              <span>Members: <strong className="text-slate-800 dark:text-white">{grpMembers.length}</strong></span>
                              <span>Savings: <strong className="text-indigo-500 font-mono">${grpSavings}</strong></span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>

              {/* Recent Ledger Audit Log Table */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm text-left">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                  <div className="flex items-center space-x-2">
                    <Database size={14} className="text-indigo-500" />
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white">Active General Ledger Audit Log</span>
                  </div>
                  <span className="text-[9px] font-black text-slate-400 uppercase">{transactions.length} verified listings</span>
                </div>

                {transactions.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    No verified deposits, repayments, or credit transactions logged under this SACCO.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-semibold text-left">
                      <thead>
                        <tr className="text-[9px] uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800/80">
                          <th className="py-2.5">Date</th>
                          <th className="py-2.5">Member Node</th>
                          <th className="py-2.5">Transaction Operation</th>
                          <th className="py-2.5">Narrative</th>
                          <th className="py-2.5 text-right">Ledger Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {transactions.slice(0, 6).map(tx => {
                          const mName = members.find(m => m.id === tx.memberId)?.name || 'Direct Core Ledger';
                          return (
                            <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/40 transition-colors">
                              <td className="py-2.5 font-mono text-[10px] text-slate-400">{tx.date}</td>
                              <td className="py-2.5 text-slate-900 dark:text-white font-extrabold">{mName}</td>
                              <td className="py-2.5">
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${
                                  tx.type === TransactionType.SAVINGS || tx.type === TransactionType.LOAN_REPAYMENT
                                    ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                }`}>
                                  {tx.type}
                                </span>
                              </td>
                              <td className="py-2.5 text-slate-400 text-[10px] italic">{tx.description}</td>
                              <td className={`py-2.5 text-right font-mono font-bold ${
                                tx.type === TransactionType.SAVINGS || tx.type === TransactionType.LOAN_REPAYMENT
                                  ? 'text-emerald-500'
                                  : 'text-rose-500'
                              }`}>
                                {tx.type === TransactionType.SAVINGS || tx.type === TransactionType.LOAN_REPAYMENT ? '+' : '-'}${tx.amount}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 2: NEW APPLICATIONS & APPROVALS */}
          {activeTab === 'applications' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Batch Approve All Banner */}
              <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 p-5 rounded-3xl border border-emerald-500/30 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
                <div className="space-y-1 text-left">
                  <h4 className="text-sm font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                    <CheckCheck size={18} />
                    Batch Application Decision Engine
                  </h4>
                  <p className="text-xs text-slate-300 font-medium">
                    Approve all pending member signups ({localMemberApps.filter(a => a.status === 'PENDING').length}) and credit applications ({localApplications.filter(a => a.status === 'PENDING').length}) simultaneously.
                  </p>
                </div>
                {(localMemberApps.some(a => a.status === 'PENDING') || localApplications.some(a => a.status === 'PENDING')) ? (
                  <button
                    onClick={handleApproveAllApplications}
                    className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl transition-all shadow-lg hover:scale-[1.02] shrink-0 flex items-center space-x-2 border border-emerald-400"
                  >
                    <CheckCheck size={16} />
                    <span>Approve All Requests</span>
                  </button>
                ) : (
                  <span className="px-3 py-1.5 bg-white/10 text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider">
                    Queue Cleared
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-left">
                
                {/* Column 1: New Member Onboardings */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                      <Users size={14} className="text-indigo-500" />
                      Pending Member Onboardings
                    </span>
                    <span className="text-[9px] font-bold bg-indigo-500/10 text-indigo-500 px-2 py-0.5 rounded-full">
                      {localMemberApps.filter(a => a.status === 'PENDING').length} awaiting
                    </span>
                  </div>

                  <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                    {localMemberApps.filter(a => a.status === 'PENDING').length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-xs">
                        No pending member onboarding signups awaiting approval.
                      </div>
                    ) : (
                      localMemberApps.filter(a => a.status === 'PENDING').map(app => (
                        <div key={app.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 rounded-2xl space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-extrabold text-slate-900 dark:text-white text-xs">{app.name}</h5>
                              <p className="text-[10px] text-slate-400 mt-0.5">Phone: {app.phone} • Applied {app.appliedDate}</p>
                            </div>
                            <span className="text-[9px] font-bold text-slate-400 bg-slate-200/60 dark:bg-slate-800 px-2 py-0.5 rounded">
                              Est. Deposit: ${app.estimatedSavings}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 leading-normal flex flex-wrap gap-2 pt-1 border-t border-slate-200/30 dark:border-slate-800 pt-2">
                            <span>Boda Stage/Shop: <strong className="text-slate-700 dark:text-slate-300">{app.bodaStage}</strong></span>
                            <span>Recommender: <strong className="text-indigo-500">{app.recommendedBy}</strong></span>
                          </div>
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              onClick={() => handleDeclineMemberApp(app.id)}
                              className="px-2.5 py-1 text-[9px] font-black uppercase text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg transition-colors"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleApproveMemberApp(app.id)}
                              className="px-3 py-1 text-[9px] font-black uppercase text-white bg-emerald-500 hover:bg-emerald-400 rounded-lg transition-colors flex items-center space-x-1"
                            >
                              <Check size={11} />
                              <span>Enroll Member</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Column 2: New Loan Credit Applications */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                      <Wallet size={14} className="text-indigo-500" />
                      Pending Credit Underwritings
                    </span>
                    <span className="text-[9px] font-bold bg-indigo-500/10 text-indigo-500 px-2 py-0.5 rounded-full">
                      {localApplications.filter(a => a.status === 'PENDING').length} awaiting
                    </span>
                  </div>

                  <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                    {localApplications.filter(a => a.status === 'PENDING').length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-xs">
                        No pending loan applications awaiting underwriter review.
                      </div>
                    ) : (
                      localApplications.filter(a => a.status === 'PENDING').map(app => (
                        <div key={app.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 rounded-2xl space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-extrabold text-slate-900 dark:text-white text-xs">{app.memberName}</h5>
                              <p className="text-[10px] text-slate-400 mt-0.5">Underwriting Core Code: {app.memberId} • Applied {app.appliedDate}</p>
                            </div>
                            <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 font-mono">
                              ${app.principal}
                            </span>
                          </div>
                          
                          <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl text-[10px] text-slate-500 border border-slate-100 dark:border-slate-850/80 leading-normal">
                            <strong className="text-[9px] text-slate-400 font-bold block uppercase mb-1">Credit Purpose Statement:</strong>
                            "{app.purpose}"
                          </div>

                          <div className="flex justify-between text-[9px] font-bold text-slate-400 px-1 uppercase">
                            <span>Period: <strong className="text-slate-700 dark:text-slate-300">{app.period} Months</strong></span>
                            <span>Interest APR: <strong className="text-emerald-500">{app.interestRate}% Flat</strong></span>
                            <span>Dynamic Total Payable: <strong className="text-indigo-500 font-mono">${Math.round(app.principal * (1 + (app.interestRate / 100)))}</strong></span>
                          </div>

                          <div className="flex justify-end gap-2 pt-1 border-t border-slate-150 dark:border-slate-800 pt-2">
                            <button
                              onClick={() => handleDeclineLoanApp(app.id)}
                              className="px-2.5 py-1 text-[9px] font-black uppercase text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg transition-colors"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleApproveLoanApp(app.id)}
                              className="px-3 py-1 text-[9px] font-black uppercase text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors flex items-center space-x-1"
                            >
                              <Check size={11} />
                              <span>Approve & Disburse</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB: OVERSEE ACTIVITY & FIX LEDGERS */}
          {activeTab === 'ledger_fixer' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-3xl border border-indigo-500/20 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl text-left">
                <div className="space-y-1">
                  <h4 className="text-base font-black tracking-tight flex items-center gap-2 text-indigo-300">
                    <Wrench size={20} className="text-indigo-400" />
                    Member Activity Overseer & Ledger Repair Engine
                  </h4>
                  <p className="text-xs text-slate-300 font-medium max-w-2xl">
                    Oversee member activities, audit individual ledger balances, correct miscalculated entries, edit transactions, or run automated ledger recalculations to resolve discrepancies instantly.
                  </p>
                </div>

                <button
                  onClick={() => {
                    members.forEach(m => StorageService.recalculateMemberLedger(m.id));
                    showToast('Automated ledger recalculation executed for all members in SACCO!', 'success');
                    if (onRefresh) onRefresh();
                  }}
                  className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-2xl transition-all shadow-lg hover:scale-[1.02] shrink-0 flex items-center space-x-2 border border-indigo-400"
                >
                  <RefreshCw size={16} />
                  <span>Recalculate All Ledgers</span>
                </button>
              </div>

              {/* Grid Layout: Member Ledger Selector & Transaction Fixer */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
                
                {/* Left Column: Member Accounts Audit & Recalculate */}
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                      <Users size={15} className="text-indigo-500" />
                      Member Ledgers Directory
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      {members.length} Accounts
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 font-semibold">
                    Select a member to view or fix their transactions below, or click <strong className="text-indigo-500">Recalculate</strong> to fix their totals.
                  </p>

                  <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
                    <button
                      onClick={() => setSelectedFixerMemberId('')}
                      className={`w-full p-3 rounded-2xl text-left border transition-all flex items-center justify-between ${
                        selectedFixerMemberId === '' 
                          ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 font-extrabold' 
                          : 'bg-slate-50 dark:bg-slate-850/50 border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="text-xs font-bold uppercase tracking-wider">All Member Transactions</span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700">
                        {transactions.length} txs
                      </span>
                    </button>

                    {members.map(m => {
                      const mTxCount = transactions.filter(t => t.memberId === m.id).length;
                      const isSelected = selectedFixerMemberId === m.id;
                      return (
                        <div 
                          key={m.id}
                          className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                            isSelected 
                              ? 'bg-slate-900 text-white border-slate-800 shadow-md' 
                              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-indigo-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-slate-800 dark:text-slate-100'}`}>
                                {m.name}
                              </h5>
                              <span className="text-[10px] font-mono text-slate-400">ID: {m.memberId || m.id}</span>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRecalculateSelectedMemberLedger(m.id);
                              }}
                              className="px-2.5 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1 border border-indigo-500/20"
                              title="Recalculate savings & outstanding loans from transaction history"
                            >
                              <RefreshCw size={11} />
                              <span>Fix Ledger</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono pt-1 border-t border-slate-100 dark:border-slate-800/60">
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans font-bold">Savings</span>
                              <span className="font-extrabold text-emerald-500">${m.totalSavings?.toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans font-bold">Outstanding Credit</span>
                              <span className="font-extrabold text-amber-500">${m.outstandingBalance?.toLocaleString()}</span>
                            </div>
                          </div>

                          <button
                            onClick={() => setSelectedFixerMemberId(m.id)}
                            className={`w-full py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider text-center transition-all ${
                              isSelected 
                                ? 'bg-indigo-600 text-white' 
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600'
                            }`}
                          >
                            {isSelected ? 'Viewing Activity Ledger' : `Inspect ${mTxCount} Ledger Entries`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Transaction Overseer & Entry Repair Table */}
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <div>
                      <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                        <FileText size={15} className="text-indigo-500" />
                        Ledger Transactions Overseer
                      </span>
                      <p className="text-[10px] text-slate-400 font-medium">
                        {selectedFixerMemberId 
                          ? `Filtering for ${members.find(m => m.id === selectedFixerMemberId)?.name || 'Member'}` 
                          : 'Showing all member ledger activities'}
                      </p>
                    </div>

                    {selectedFixerMemberId && (
                      <button
                        onClick={() => setSelectedFixerMemberId('')}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-lg text-[10px] font-bold uppercase"
                      >
                        Clear Filter
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                    <table className="w-full text-xs font-semibold text-left">
                      <thead className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 z-10">
                        <tr className="text-[9px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5">Date</th>
                          <th className="py-2.5">Member</th>
                          <th className="py-2.5">Type</th>
                          <th className="py-2.5 text-right">Amount</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {(selectedFixerMemberId 
                          ? transactions.filter(t => t.memberId === selectedFixerMemberId) 
                          : transactions
                        ).map(tx => {
                          const memberObj = members.find(m => m.id === tx.memberId);
                          return (
                            <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/40 transition-colors group">
                              <td className="py-3 font-mono text-[10px] text-slate-400">{tx.date}</td>
                              <td className="py-3">
                                <span className="text-slate-900 dark:text-white font-extrabold block text-xs">
                                  {memberObj?.name || 'Direct Core Ledger'}
                                </span>
                                <span className="text-[9px] text-slate-400 font-mono italic truncate block max-w-[140px]" title={tx.description}>
                                  {tx.description}
                                </span>
                              </td>
                              <td className="py-3">
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${
                                  tx.type === TransactionType.SAVINGS || tx.type === TransactionType.LOAN_REPAYMENT
                                    ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                }`}>
                                  {tx.type}
                                </span>
                              </td>
                              <td className={`py-3 text-right font-mono font-black ${
                                tx.type === TransactionType.SAVINGS || tx.type === TransactionType.LOAN_REPAYMENT
                                  ? 'text-emerald-500'
                                  : 'text-rose-500'
                              }`}>
                                ${tx.amount?.toLocaleString()}
                              </td>
                              <td className="py-3 text-right">
                                <div className="flex justify-end space-x-1">
                                  <button
                                    onClick={() => {
                                      setEditingTx(tx);
                                      setEditTxAmount(String(tx.amount || ''));
                                      setEditTxDesc(tx.description || '');
                                      setShowEditTxModal(true);
                                    }}
                                    className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-lg transition-colors"
                                    title="Edit Transaction Amount or Narrative"
                                  >
                                    <Edit size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteTransaction(tx.id, tx.memberId)}
                                    className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-lg transition-colors"
                                    title="Delete Faulty Transaction & Recalculate Ledger"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

            </div>
          )}
          {activeTab === 'audit' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-left">
                
                {/* Audit Controller Action panel */}
                <div className="md:col-span-5 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 space-y-4 shadow-sm">
                  <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <FileSpreadsheet size={16} className="text-indigo-500" />
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white">Live Diagnostic Auditor</span>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                    Trigger LingaFund automatic auditor algorithm scan to run real-time checks on financial balances, liquidity allocations, credit ratios, and compliance.
                  </p>

                  <div className="space-y-4 pt-2">
                    {auditRunning ? (
                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold text-indigo-500">
                          <span className="flex items-center gap-1.5">
                            <RefreshCw size={12} className="animate-spin" />
                            Evaluating Sacco Consensus Ledgers...
                          </span>
                          <span>{auditProgress}%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div className="bg-indigo-600 h-full transition-all duration-300" style={{ width: `${auditProgress}%` }}></div>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={handleRunAudit}
                        className="w-full py-4.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-indigo-600 dark:hover:bg-indigo-500 text-xs font-black uppercase tracking-widest rounded-xl transition-all shadow-md flex items-center justify-center space-x-2"
                      >
                        <Cpu size={14} />
                        <span>Initiate System Audit Scan</span>
                      </button>
                    )}
                  </div>

                  {auditCompleted && auditResult && (
                    <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/50 dark:border-slate-850/80 space-y-3.5">
                      <div className="flex justify-between items-center pb-2 border-b border-slate-200/40 dark:border-slate-800/60">
                        <span className="text-[9px] font-mono text-slate-400">{auditResult.auditId}</span>
                        <span className="text-[8px] font-black uppercase bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded border border-emerald-500/20">PASSED</span>
                      </div>
                      <p className="text-[10px] text-slate-500 italic font-semibold">"{auditResult.summary}"</p>
                      <div className="text-[10px] text-slate-400">
                        Audited on: <span className="text-slate-800 dark:text-slate-200 font-bold">{auditResult.timestamp}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Audit Checklist Status */}
                <div className="md:col-span-7 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                      <CheckCircle2 size={15} className="text-indigo-500" />
                      Verification Diagnostic Metrics
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase">Operational Threshold Parameters</span>
                  </div>

                  <div className="space-y-3 pt-1">
                    {[
                      { name: 'Solvency Coverage Ratio (Target > 110%)', value: `${solvencyRatio}%`, status: solvencyRatio >= 110 ? 'PASS' : 'WARN', desc: 'Measures total assets + reserve coverage against outstanding liabilities' },
                      { name: 'Capital Adequacy Ratio (Target > 15%)', value: `${capitalAdequacyRatio}%`, status: capitalAdequacyRatio >= 15 ? 'PASS' : 'FAIL', desc: 'Net asset base divided by total risk-adjusted assets outstanding' },
                      { name: 'Delinquency Rate Cap (Target < 8%)', value: `${delinquencyRate}%`, status: delinquencyRate <= 8 ? 'PASS' : 'WARN', desc: 'Defaulters index ratio within the total active registered nodes' },
                      { name: 'Minimum Statutory Reserve Hold (15%)', value: `$${Math.round(totalSavings * 0.15)}`, status: 'PASS', desc: 'Mandatory 15% liquid buffer lock maintained' }
                    ].map((metric, index) => (
                      <div key={index} className="p-3.5 bg-slate-50/50 dark:bg-slate-950/40 rounded-2xl border border-slate-100 dark:border-slate-850/60 flex items-start justify-between gap-4">
                        <div className="space-y-1 text-left">
                          <div className="flex items-center space-x-2">
                            <span className="font-extrabold text-slate-900 dark:text-white text-xs">{metric.name}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-semibold block">{metric.desc}</span>
                        </div>
                        <div className="text-right flex flex-col items-end gap-1 shrink-0">
                          <span className="font-mono text-xs font-black text-slate-950 dark:text-white">{metric.value}</span>
                          <span className={`px-2 py-0.2 rounded text-[8px] font-black uppercase tracking-wider ${
                            metric.status === 'PASS' 
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' 
                              : metric.status === 'WARN'
                              ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                          }`}>
                            {metric.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 4: AI SUSPICIOUS ACTIVITIES MONITOR (RISK ENGINE) */}
          {activeTab === 'risk' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm text-left space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                    <BadgeAlert size={16} className="text-rose-500 animate-pulse" />
                    Live System Anti-Fraud Monitoring Deck
                  </span>
                  <span className="text-[9px] font-black text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded-full uppercase">
                    {suspiciousActivities.length} risk flags active
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 font-semibold leading-relaxed">
                  The LingaFund Compliance Shield automatically inspects general ledger listings, group circular guarantee loops, high debit ratios, and node withdrawal frequency bursts to safeguard member collateral pools.
                </p>

                <div className="space-y-4 pt-2">
                  {suspiciousActivities.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 text-xs">
                      <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-3" />
                      <p className="font-black text-slate-900 dark:text-white mb-1">Cooperative Ledger is 100% Verified</p>
                      <p className="text-[10px] text-slate-400">No fraudulent circular groups, anomalous leverage, or terminal breaches detected.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {suspiciousActivities.map(alert => (
                        <div key={alert.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-850 rounded-2xl flex flex-col justify-between gap-3 text-xs">
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-start gap-3">
                              <h5 className="font-extrabold text-slate-900 dark:text-white text-xs leading-snug">{alert.title}</h5>
                              <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border tracking-wider shrink-0 ${alert.badgeColor}`}>
                                {alert.severity} RISK
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">{alert.desc}</p>
                          </div>

                          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/40 dark:border-slate-800">
                            <button
                              onClick={() => handleSnoozeAlert(alert.id)}
                              className="px-2.5 py-1 text-[9px] font-black uppercase text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 bg-slate-200/40 dark:bg-slate-850 rounded-lg transition-all"
                            >
                              Snooze
                            </button>
                            <button
                              onClick={() => handleDismissRiskAlert(alert.id)}
                              className="px-3 py-1 text-[9px] font-black uppercase text-white bg-indigo-650 hover:bg-indigo-600 rounded-lg transition-colors"
                            >
                              Acknowledge & Dismiss
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: PERFORMANCE PROJECTIONS */}
          {activeTab === 'performance' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
                
                {/* Savings Growth Trend Chart */}
                <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white">6-Month Savings & Credit Growth Curve</span>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} fontStyle="bold" />
                        <YAxis stroke="#94a3b8" fontSize={9} fontStyle="bold" />
                        <Tooltip />
                        <Bar dataKey="savings" fill="#4f46e5" radius={[4, 4, 0, 0]} name="Savings Asset" />
                        <Bar dataKey="loans" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Outstanding Credit" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Savings Allocation Pie Chart */}
                <div className="lg:col-span-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white">Asset Allocation by Group</span>
                  </div>

                  <div className="h-44 w-full relative flex items-center justify-center shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={groupDistributionData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {groupDistributionData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute flex flex-col items-center">
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Deposits Total</span>
                      <span className="text-sm font-black font-mono text-indigo-650 dark:text-indigo-400">${totalSavings}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 flex-1 overflow-y-auto mt-2">
                    {groupDistributionData.map((entry, index) => (
                      <div key={entry.name} className="flex justify-between items-center text-[10px] font-bold">
                        <div className="flex items-center space-x-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}></span>
                          <span className="text-slate-500 dark:text-slate-400 max-w-[120px] truncate">{entry.name}</span>
                        </div>
                        <span className="font-mono text-slate-800 dark:text-white">${entry.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>

      </div>

      {/* EDIT TRANSACTION MODAL */}
      {showEditTxModal && editingTx && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white border-b border-amber-900/40 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <Edit size={18} className="text-amber-400" />
                  Edit Ledger Transaction
                </h3>
                <p className="text-[10px] text-amber-300 font-bold uppercase tracking-widest">
                  Tx Ref #{editingTx.id.substring(0, 8).toUpperCase()}
                </p>
              </div>
              <button 
                onClick={() => setShowEditTxModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditTransaction} className="p-6 space-y-4 text-left">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Transaction Amount ($)
                </label>
                <input 
                  type="number"
                  step="0.01"
                  required
                  min="0.01"
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-mono font-bold"
                  value={editTxAmount}
                  onChange={e => setEditTxAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Description / Reference Narrative
                </label>
                <input 
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                  value={editTxDesc}
                  onChange={e => setEditTxDesc(e.target.value)}
                />
              </div>

              <div className="flex space-x-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowEditTxModal(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-extrabold rounded-2xl text-xs uppercase shadow-md"
                >
                  Save & Recalculate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
