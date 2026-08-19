import React, { useState, useEffect, useMemo } from 'react';
import { 
  Smartphone, 
  Building, 
  CreditCard, 
  Send, 
  Check, 
  RefreshCw, 
  Layers, 
  ShieldCheck, 
  HelpCircle, 
  Activity, 
  Play, 
  Wifi, 
  ArrowDownLeft, 
  ArrowUpRight,
  Database,
  Sliders,
  DollarSign,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  PauseCircle,
  FileCode,
  Copy,
  Search,
  Filter,
  User,
  ArrowRight,
  Sparkles,
  Zap,
  Info,
  CheckCheck,
  AlertTriangle
} from 'lucide-react';
import { Member, TransactionRecord, TransactionType, DisbursementTransfer, DisbursementChannel, DisbursementStatus, Loan } from '../types';
import { StorageService } from '../services/storage';
import { AutoFitText } from '../components/AutoFitText';

interface FinancialAreaProps {
  members: Member[];
  loans?: Loan[];
  onRefresh: () => void;
  onNavigateTab?: (tab: string) => void;
}

interface PaymentGatewayLog {
  id: string;
  timestamp: string;
  gateway: 'MTN' | 'Airtel' | 'M-Pesa' | 'Equity Bank' | 'Stanbic Bank' | 'Cash / OTC';
  type: 'DEPOSIT' | 'DISBURSEMENT' | 'STK_PUSH' | 'RECONCILIATION';
  amount: number;
  phoneOrAccount: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  reference: string;
}

export const FinancialArea: React.FC<FinancialAreaProps> = ({ members, loans, onRefresh, onNavigateTab }) => {
  const [activeTab, setActiveTab] = useState<'loan-transfers' | 'mobile-money' | 'banking' | 'settings'>('loan-transfers');
  
  // Disbursement Transfers State
  const [transfers, setTransfers] = useState<DisbursementTransfer[]>([]);
  const [transferSearch, setTransferSearch] = useState<string>('');
  const [transferStatusFilter, setTransferStatusFilter] = useState<string>('ALL');
  const [transferChannelFilter, setTransferChannelFilter] = useState<string>('ALL');
  const [selectedTransferForApi, setSelectedTransferForApi] = useState<DisbursementTransfer | null>(null);
  const [showApiModal, setShowApiModal] = useState<boolean>(false);
  const [executingTransferId, setExecutingTransferId] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);

  // Per-transfer edits (payout channel, recipient account/phone, admin notes)
  const [transferOverrides, setTransferOverrides] = useState<Record<string, {
    channel: DisbursementChannel;
    accountOrPhone: string;
    adminNotes: string;
  }>>({});

  // Reject / Hold Modal State
  const [rejectModalTransfer, setRejectModalTransfer] = useState<{ id: string; action: 'REJECT' | 'HOLD'; name: string } | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState<string>('');

  // Mobile money STK states
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [momoProvider, setMomoProvider] = useState<'MTN' | 'Airtel' | 'M-Pesa'>('MTN');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Bank states
  const [selectedBank, setSelectedBank] = useState<'Equity Bank' | 'Stanbic Bank'>('Equity Bank');
  const [bankAccount, setBankAccount] = useState<string>('');
  const [bankAmount, setBankAmount] = useState<string>('');
  const [bankTxType, setBankTxType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');

  // Integration settings
  const [sandboxMode, setSandboxMode] = useState<boolean>(false);
  const [webhookUrl, setWebhookUrl] = useState<string>('https://api.saccora.coop/v1/webhooks/disbursements');
  const [momoApiKey, setMomoApiKey] = useState<string>('live_pk_momo_981a20f4c82b11e8');
  const [momoSecretKey, setMomoSecretKey] = useState<string>('live_sk_momo_773010f94a821c90');
  const [mpesaConsumerKey, setM3pesaConsumerKey] = useState<string>('mpesa_live_ck_998127391823');
  const [bankApiEndpoint, setBankApiEndpoint] = useState<string>('https://core-banking-api.saccora.coop/v2/clearing');
  const [bankSyncInterval, setBankSyncInterval] = useState<string>('realtime');
  const [autoExecuteApiTransfers, setAutoExecuteApiTransfers] = useState<boolean>(false);

  // Live Gateway Logs
  const [gatewayLogs, setGatewayLogs] = useState<PaymentGatewayLog[]>([]);

  // Load transfers and settings
  const loadTransfers = () => {
    const list = StorageService.getDisbursementTransfers();
    setTransfers(list);
  };

  useEffect(() => {
    loadTransfers();
    const savedConfig = localStorage.getItem('saccora_financial_config');
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        if (typeof parsed.sandboxMode === 'boolean') setSandboxMode(parsed.sandboxMode);
        if (parsed.webhookUrl) setWebhookUrl(parsed.webhookUrl);
        if (parsed.momoApiKey) setMomoApiKey(parsed.momoApiKey);
        if (parsed.momoSecretKey) setMomoSecretKey(parsed.momoSecretKey);
        if (parsed.mpesaConsumerKey) setM3pesaConsumerKey(parsed.mpesaConsumerKey);
        if (parsed.bankApiEndpoint) setBankApiEndpoint(parsed.bankApiEndpoint);
        if (parsed.bankSyncInterval) setBankSyncInterval(parsed.bankSyncInterval);
        if (typeof parsed.autoExecuteApiTransfers === 'boolean') setAutoExecuteApiTransfers(parsed.autoExecuteApiTransfers);
      } catch (err) {
        console.error("Failed to parse financial config", err);
      }
    }
  }, []);

  // Load gateway logs from localStorage or seed
  useEffect(() => {
    const savedLogs = localStorage.getItem('saccora_payment_logs');
    if (savedLogs) {
      try {
        setGatewayLogs(JSON.parse(savedLogs));
      } catch (e) {
        // fallback
      }
    } else {
      const initialLogs: PaymentGatewayLog[] = [
        {
          id: 'log-1',
          timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          gateway: 'MTN',
          type: 'STK_PUSH',
          amount: 150,
          phoneOrAccount: '+256772123456',
          status: 'SUCCESS',
          reference: 'MOMO-TXN-881290'
        },
        {
          id: 'log-2',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          gateway: 'Equity Bank',
          type: 'RECONCILIATION',
          amount: 5000,
          phoneOrAccount: 'EQ-0991823901',
          status: 'SUCCESS',
          reference: 'EQB-STMT-992381'
        },
        {
          id: 'log-3',
          timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
          gateway: 'M-Pesa',
          type: 'DISBURSEMENT',
          amount: 450,
          phoneOrAccount: '+254712345678',
          status: 'FAILED',
          reference: 'MPESA-DISB-772901'
        }
      ];
      localStorage.setItem('saccora_payment_logs', JSON.stringify(initialLogs));
      setGatewayLogs(initialLogs);
    }
  }, []);

  const addGatewayLog = (log: Omit<PaymentGatewayLog, 'id' | 'timestamp'>) => {
    const newLog: PaymentGatewayLog = {
      ...log,
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString()
    };
    const updated = [newLog, ...gatewayLogs];
    setGatewayLogs(updated);
    localStorage.setItem('saccora_payment_logs', JSON.stringify(updated));
  };

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 5000);
  };

  const saveSettings = () => {
    const config = {
      sandboxMode,
      webhookUrl,
      momoApiKey,
      momoSecretKey,
      mpesaConsumerKey,
      bankApiEndpoint,
      bankSyncInterval,
      autoExecuteApiTransfers
    };
    localStorage.setItem('saccora_financial_config', JSON.stringify(config));
    showToast('Financial gateway & API credentials updated successfully.', 'success');
  };

  // Auto fill phone when member is selected for STK push
  useEffect(() => {
    if (selectedMemberId) {
      const m = members.find(member => member.id === selectedMemberId);
      if (m) {
        setPhoneNumber(m.phone || '');
      }
    }
  }, [selectedMemberId, members]);

  // Handle individual transfer override changes
  const handleTransferOverrideChange = (
    transferId: string, 
    field: 'channel' | 'accountOrPhone' | 'adminNotes', 
    value: string
  ) => {
    setTransferOverrides(prev => {
      const existing = prev[transferId] || {
        channel: 'MTN' as DisbursementChannel,
        accountOrPhone: '',
        adminNotes: ''
      };
      return {
        ...prev,
        [transferId]: {
          ...existing,
          [field]: value
        }
      };
    });
  };

  // Execute loan disbursement transfer
  const handleExecuteTransfer = (transfer: DisbursementTransfer) => {
    setExecutingTransferId(transfer.id);
    const overrides = transferOverrides[transfer.id];
    const channel = overrides?.channel || transfer.channel;
    const accountOrPhone = overrides?.accountOrPhone || transfer.accountOrPhone || transfer.memberPhone;
    const adminNotes = overrides?.adminNotes || transfer.adminNotes;

    setTimeout(() => {
      try {
        const result = StorageService.executeDisbursementTransfer(transfer.id, {
          channel,
          accountOrPhone,
          adminNotes
        });

        if (result.success) {
          showToast(result.message, 'success');
          loadTransfers();
          onRefresh();
          // Reload gateway logs
          const savedLogs = localStorage.getItem('saccora_payment_logs');
          if (savedLogs) setGatewayLogs(JSON.parse(savedLogs));
        } else {
          showToast(result.message, 'error');
        }
      } catch (err) {
        console.error("Transfer execution error:", err);
        showToast("Error processing transfer: " + (err instanceof Error ? err.message : String(err)), "error");
      } finally {
        setExecutingTransferId(null);
      }
    }, 1200);
  };

  // Batch execute all pending transfers
  const handleExecuteAllPending = () => {
    const pending = transfers.filter(t => t.status === 'AWAITING_ADMIN_APPROVAL');
    if (pending.length === 0) {
      showToast("No pending loan transfers to authorize.", "info");
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      let count = 0;
      pending.forEach(t => {
        const overrides = transferOverrides[t.id];
        StorageService.executeDisbursementTransfer(t.id, {
          channel: overrides?.channel || t.channel,
          accountOrPhone: overrides?.accountOrPhone || t.accountOrPhone,
          adminNotes: overrides?.adminNotes || 'Authorized during batch clearance'
        });
        count++;
      });

      showToast(`Batch Authorization Complete! Cleared and disbursed ${count} loan transfers.`, 'success');
      loadTransfers();
      onRefresh();
      setIsProcessing(false);
      const savedLogs = localStorage.getItem('saccora_payment_logs');
      if (savedLogs) setGatewayLogs(JSON.parse(savedLogs));
    }, 1500);
  };

  // Confirm Reject or Hold
  const handleConfirmRejectOrHold = () => {
    if (!rejectModalTransfer) return;
    const result = StorageService.rejectOrHoldDisbursementTransfer(
      rejectModalTransfer.id,
      rejectReasonInput || (rejectModalTransfer.action === 'REJECT' ? 'Rejected by Financial Administrator' : 'Placed on hold for verification'),
      rejectModalTransfer.action
    );

    showToast(result.message, rejectModalTransfer.action === 'REJECT' ? 'info' : 'info');
    setRejectModalTransfer(null);
    setRejectReasonInput('');
    loadTransfers();
  };

  // Copy API Payload
  const handleCopyApiPayload = (transfer: DisbursementTransfer) => {
    const payload = transfer.apiPayload || {
      transferId: transfer.id,
      applicationId: transfer.applicationId,
      amount: transfer.amount,
      channel: transfer.channel,
      recipient: transfer.accountOrPhone,
      timestamp: new Date().toISOString()
    };
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 3000);
  };

  // Simulate External Webhook Callback for a pending transfer
  const handleSimulateWebhookCallback = (transfer: DisbursementTransfer) => {
    setIsProcessing(true);
    setTimeout(() => {
      handleExecuteTransfer(transfer);
      setIsProcessing(false);
      showToast(`Simulated REST Webhook callback ingested! Payout for ${transfer.memberName} cleared.`, 'success');
    }, 1000);
  };

  // Filtered transfers
  const filteredTransfers = useMemo(() => {
    return transfers.filter(t => {
      const matchesSearch = 
        t.memberName.toLowerCase().includes(transferSearch.toLowerCase()) ||
        (t.memberCode && t.memberCode.toLowerCase().includes(transferSearch.toLowerCase())) ||
        t.accountOrPhone.includes(transferSearch) ||
        t.id.toLowerCase().includes(transferSearch.toLowerCase());

      const matchesStatus = 
        transferStatusFilter === 'ALL' || 
        t.status === transferStatusFilter;

      const matchesChannel = 
        transferChannelFilter === 'ALL' || 
        t.channel === transferChannelFilter;

      return matchesSearch && matchesStatus && matchesChannel;
    });
  }, [transfers, transferSearch, transferStatusFilter, transferChannelFilter]);

  const pendingTransfers = useMemo(() => {
    return transfers.filter(t => t.status === 'AWAITING_ADMIN_APPROVAL');
  }, [transfers]);

  const completedTransfers = useMemo(() => {
    return transfers.filter(t => t.status === 'COMPLETED');
  }, [transfers]);

  const totalPendingAmount = useMemo(() => {
    return pendingTransfers.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  }, [pendingTransfers]);

  const totalCompletedAmount = useMemo(() => {
    return completedTransfers.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  }, [completedTransfers]);

  // STK Push submission
  const handleMomoTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId) {
      showToast('Please select a cooperative member.', 'error');
      return;
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast('Please enter a valid amount.', 'error');
      return;
    }
    if (!phoneNumber) {
      showToast('Please enter a recipient/sender mobile number.', 'error');
      return;
    }

    setIsProcessing(true);

    setTimeout(() => {
      const member = members.find(m => m.id === selectedMemberId);
      if (!member) {
        setIsProcessing(false);
        showToast('Member not found.', 'error');
        return;
      }

      const updatedMembers = members.map(m => {
        if (m.id === selectedMemberId) {
          return {
            ...m,
            totalSavings: m.totalSavings + parsedAmount
          };
        }
        return m;
      });

      const newTx: TransactionRecord = {
        id: `tx-momo-${Date.now()}`,
        memberId: member.id,
        date: new Date().toISOString(),
        type: TransactionType.SAVINGS,
        amount: parsedAmount,
        description: `Mobile Money Deposit via ${momoProvider} (${phoneNumber})`,
        balanceAfter: member.totalSavings + parsedAmount
      };

      const currentTransactions = StorageService.getTransactions();
      StorageService.saveMembers(updatedMembers);
      StorageService.saveTransactions([newTx, ...currentTransactions]);

      addGatewayLog({
        gateway: momoProvider,
        type: 'STK_PUSH',
        amount: parsedAmount,
        phoneOrAccount: phoneNumber,
        status: 'SUCCESS',
        reference: `${momoProvider.toUpperCase()}-STK-${Math.floor(100000 + Math.random() * 900000)}`
      });

      onRefresh();
      setIsProcessing(false);
      setAmount('');
      showToast(`Successfully received ${StorageService.formatCurrency(parsedAmount)} via ${momoProvider} STK push. Ledger synced!`, 'success');

      try {
        const smsText = `Saccora Alert: Received Mobile Money deposit of ${StorageService.formatCurrency(parsedAmount)} via ${momoProvider}. New Savings Balance: ${StorageService.formatCurrency(member.totalSavings + parsedAmount)}. Thank you.`;
        const savedSMSLogs = localStorage.getItem('saccora_sms_logs');
        const parsedSMSLogs = savedSMSLogs ? JSON.parse(savedSMSLogs) : [];
        const newSMS = {
          id: `sms-${Date.now()}`,
          timestamp: new Date().toISOString(),
          recipient: member.name,
          phone: member.phone,
          message: smsText,
          status: 'DELIVERED',
          provider: "Saccora SMS Gateway"
        };
        localStorage.setItem('saccora_sms_logs', JSON.stringify([newSMS, ...parsedSMSLogs]));
      } catch (e) {
        // ignore
      }
    }, 1200);
  };

  // Bank submission
  const handleBankTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId) {
      showToast('Please select a cooperative member.', 'error');
      return;
    }
    const parsedAmount = parseFloat(bankAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast('Please enter a valid transfer amount.', 'error');
      return;
    }
    if (!bankAccount) {
      showToast('Please enter a valid bank account number.', 'error');
      return;
    }

    setIsProcessing(true);

    setTimeout(() => {
      const member = members.find(m => m.id === selectedMemberId);
      if (!member) {
        setIsProcessing(false);
        showToast('Member not found.', 'error');
        return;
      }

      if (bankTxType === 'WITHDRAWAL' && member.totalSavings < parsedAmount) {
        setIsProcessing(false);
        showToast('Insufficient savings balance for withdrawal.', 'error');
        return;
      }

      const diff = bankTxType === 'DEPOSIT' ? parsedAmount : -parsedAmount;

      const updatedMembers = members.map(m => {
        if (m.id === selectedMemberId) {
          return {
            ...m,
            totalSavings: m.totalSavings + diff
          };
        }
        return m;
      });

      const newTx: TransactionRecord = {
        id: `tx-bank-${Date.now()}`,
        memberId: member.id,
        date: new Date().toISOString(),
        type: bankTxType === 'DEPOSIT' ? TransactionType.SAVINGS : TransactionType.LOAN_REPAYMENT,
        amount: parsedAmount,
        description: `${bankTxType === 'DEPOSIT' ? 'Bank Deposit' : 'Bank Withdrawal'} via ${selectedBank} (A/C: ${bankAccount})`,
        balanceAfter: member.totalSavings + diff
      };

      const currentTransactions = StorageService.getTransactions();
      StorageService.saveMembers(updatedMembers);
      StorageService.saveTransactions([newTx, ...currentTransactions]);

      addGatewayLog({
        gateway: selectedBank,
        type: bankTxType === 'DEPOSIT' ? 'DEPOSIT' : 'DISBURSEMENT',
        amount: parsedAmount,
        phoneOrAccount: bankAccount,
        status: 'SUCCESS',
        reference: `BANK-${selectedBank.substring(0,3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`
      });

      onRefresh();
      setIsProcessing(false);
      setBankAmount('');
      showToast(`Sync complete with ${selectedBank}. Ledger updated with ${StorageService.formatCurrency(parsedAmount)} transaction!`, 'success');
    }, 1200);
  };

  const handleClearLogs = () => {
    localStorage.removeItem('saccora_payment_logs');
    setGatewayLogs([]);
    showToast('Gateway logs cleared successfully.', 'info');
  };

  return (
    <div className="space-y-6 text-left">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className={`p-4 rounded-2xl flex items-center justify-between border transition-all ${
          toastMessage.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-400' 
            : toastMessage.type === 'info'
            ? 'bg-indigo-50 dark:bg-indigo-950/20 border-indigo-100 dark:border-indigo-900/40 text-indigo-800 dark:text-indigo-400'
            : 'bg-rose-50 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/40 text-rose-800 dark:text-rose-400'
        }`}>
          <div className="flex items-center space-x-2.5">
            <ShieldCheck size={18} />
            <span className="text-xs font-bold">{toastMessage.text}</span>
          </div>
          <button 
            onClick={() => setToastMessage(null)}
            className="text-[10px] font-black uppercase hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-800/85 shadow-lg">
        <div className="max-w-xl">
          <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 font-extrabold text-[10px] uppercase tracking-wider mb-1">
            <Activity size={12} className="animate-pulse" />
            <span>Financial Core & Gateway Payout Engine</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">Financial Area</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Manage approved loan transfers awaiting administrator authorization, trigger mobile money STK push prompts, and configure automated clearing APIs.
          </p>
        </div>

        {/* Primary Action Tabs */}
        <div className="flex flex-wrap sm:flex-nowrap w-full md:w-auto bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl border border-slate-200/50 dark:border-slate-850 gap-1 shrink-0 z-10">
          <button
            onClick={() => setActiveTab('loan-transfers')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'loan-transfers'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Send size={13} />
            <span>Loan Transfers</span>
            {pendingTransfers.length > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'loan-transfers' 
                  ? 'bg-rose-500 text-white' 
                  : 'bg-rose-500/20 text-rose-500'
              }`}>
                {pendingTransfers.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('mobile-money')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'mobile-money'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Smartphone size={13} />
            <span>Mobile Money STK</span>
          </button>

          <button
            onClick={() => setActiveTab('banking')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'banking'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Building size={13} />
            <span>Banking Link</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Sliders size={13} />
            <span>API Settings</span>
          </button>
        </div>
      </div>

      {/* TAB 1: LOAN TRANSFERS & DISBURSEMENTS */}
      {activeTab === 'loan-transfers' && (
        <div className="space-y-6">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between min-w-0">
              <div className="space-y-1 min-w-0 flex-1 pr-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 block truncate">Awaiting Admin Approval</span>
                <AutoFitText 
                  text={StorageService.formatCurrency(totalPendingAmount)} 
                  minFontSizeRem={0.8} 
                  maxFontSizeRem={1.5} 
                  className="text-slate-900 dark:text-white font-bold" 
                />
                <p className="text-[11px] text-slate-400 font-bold truncate">{pendingTransfers.length} loan{pendingTransfers.length === 1 ? '' : 's'} queued for transfer</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                <Clock size={24} className="animate-pulse" />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between min-w-0">
              <div className="space-y-1 min-w-0 flex-1 pr-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500 block truncate">Settled Disbursements</span>
                <AutoFitText 
                  text={StorageService.formatCurrency(totalCompletedAmount)} 
                  minFontSizeRem={0.8} 
                  maxFontSizeRem={1.5} 
                  className="text-slate-900 dark:text-white font-bold" 
                />
                <p className="text-[11px] text-slate-400 font-bold truncate">{completedTransfers.length} transfers cleared</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                <CheckCircle2 size={24} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-500">API Gateway Switch</span>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  REST B2C Ready
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">MTN, Airtel & Bank Endpoints</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                <Zap size={24} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-cyan-500">Clearing Mode</span>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {sandboxMode ? 'Sandbox Simulator' : 'Production Live'}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">Dual Admin / API Authorization</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center shrink-0">
                <ShieldCheck size={24} />
              </div>
            </div>
          </div>

          {/* Quick Notice: Workflow Explanation */}
          <div className="p-4 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl flex items-start space-x-3 text-xs text-slate-700 dark:text-slate-300">
            <Info size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <p className="font-bold text-indigo-950 dark:text-indigo-200">
                Approved Loan Transfer Routing Workflow
              </p>
              <p className="text-slate-600 dark:text-slate-400 text-[11px]">
                Loans approved in the Credit Committee / Loan Manager are routed here to the <strong>Financial Area</strong> awaiting Administrator authorization. You can confirm the payout channel (Mobile Money or Bank account), inspect the future API REST payload, and authorize transfer clearance. When external payment gateway APIs are set up, transfers will automatically execute via webhooks.
              </p>
            </div>
          </div>

          {/* Transfer List Container */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
            {/* Header & Controls Bar */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Send size={16} className="text-indigo-600" />
                  <span>Approved Loans Transfer Queue</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Authorize funds transfer to member mobile wallets or bank accounts.
                </p>
              </div>

              {/* Action Buttons & Batch Clearance */}
              <div className="flex flex-wrap items-center gap-2.5">
                {pendingTransfers.length > 0 && (
                  <button
                    onClick={handleExecuteAllPending}
                    disabled={isProcessing}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCheck size={16} />
                    <span>Authorize All ({pendingTransfers.length})</span>
                  </button>
                )}

                <button
                  onClick={loadTransfers}
                  className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-all"
                  title="Refresh Queue"
                >
                  <RefreshCw size={15} />
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="p-4 bg-slate-50/50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-center justify-between">
              {/* Search */}
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by member, phone, ref..."
                  value={transferSearch}
                  onChange={(e) => setTransferSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Status & Channel Filters */}
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="flex items-center space-x-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 px-2">Status:</span>
                  <select
                    value={transferStatusFilter}
                    onChange={(e) => setTransferStatusFilter(e.target.value)}
                    className="bg-transparent font-bold text-slate-700 dark:text-slate-200 focus:outline-none pr-2 py-0.5 text-xs"
                  >
                    <option value="ALL">All ({transfers.length})</option>
                    <option value="AWAITING_ADMIN_APPROVAL">Awaiting Approval ({pendingTransfers.length})</option>
                    <option value="COMPLETED">Completed ({completedTransfers.length})</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>

                <div className="flex items-center space-x-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 px-2">Channel:</span>
                  <select
                    value={transferChannelFilter}
                    onChange={(e) => setTransferChannelFilter(e.target.value)}
                    className="bg-transparent font-bold text-slate-700 dark:text-slate-200 focus:outline-none pr-2 py-0.5 text-xs"
                  >
                    <option value="ALL">All Channels</option>
                    <option value="MTN">MTN MoMo</option>
                    <option value="Airtel">Airtel Money</option>
                    <option value="M-Pesa">Safaricom M-Pesa</option>
                    <option value="Equity Bank">Equity Bank</option>
                    <option value="Stanbic Bank">Stanbic Bank</option>
                    <option value="Cash / OTC">Cash / OTC</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Transfer Items */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTransfers.length === 0 ? (
                <div className="py-16 text-center text-slate-400 space-y-2">
                  <Send size={36} className="mx-auto opacity-20" />
                  <p className="text-sm font-medium">No loan transfers found matching the filter criteria.</p>
                  <p className="text-xs text-slate-400">When loan applications are approved, they will appear here for administrator transfer authorization.</p>
                </div>
              ) : (
                filteredTransfers.map((transfer) => {
                  const overrides = transferOverrides[transfer.id] || {
                    channel: transfer.channel,
                    accountOrPhone: transfer.accountOrPhone || transfer.memberPhone,
                    adminNotes: transfer.adminNotes || ''
                  };
                  const isPending = transfer.status === 'AWAITING_ADMIN_APPROVAL';
                  const isCompleted = transfer.status === 'COMPLETED';
                  const isExecuting = executingTransferId === transfer.id;

                  return (
                    <div 
                      key={transfer.id}
                      className={`p-6 transition-all ${
                        isPending 
                          ? 'bg-amber-500/[0.02] dark:bg-amber-500/[0.03] hover:bg-amber-500/[0.05]' 
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        
                        {/* Member & Loan Info */}
                        <div className="flex items-start space-x-4 max-w-md">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-base font-black text-white shrink-0 shadow-md ${
                            isPending 
                              ? 'bg-gradient-to-tr from-amber-500 to-indigo-600' 
                              : isCompleted 
                              ? 'bg-gradient-to-tr from-emerald-500 to-teal-600' 
                              : 'bg-slate-700'
                          }`}>
                            {transfer.memberName.charAt(0).toUpperCase()}
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                                {transfer.memberName}
                              </h4>
                              
                              <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                                isPending 
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' 
                                  : isCompleted 
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                                  : transfer.status === 'ON_HOLD'
                                  ? 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                                  : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                              }`}>
                                {isPending ? 'Awaiting Admin Clearance' : transfer.status.replace(/_/g, ' ')}
                              </span>
                            </div>

                            <p className="text-[11px] font-mono text-slate-400">
                              ID: {transfer.memberCode || 'MBR-GEN'} • Tel: {transfer.memberPhone}
                            </p>

                            <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                              "{transfer.purpose || 'Cooperative Loan'}"
                            </p>

                            <div className="flex items-center space-x-3 text-[10px] text-slate-400 pt-0.5">
                              <span>Approved: {new Date(transfer.approvedDate).toLocaleDateString()}</span>
                              {transfer.disbursedDate && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  Disbursed: {new Date(transfer.disbursedDate).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Amount & Loan Terms */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-white dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 lg:w-[32%]">
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Transfer Principal</span>
                            <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                              {StorageService.formatCurrency(transfer.amount)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Interest Rate</span>
                            <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                              {transfer.interestRate}%/mo ({transfer.interestType})
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Repayment Period</span>
                            <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                              {transfer.period} Months
                            </span>
                          </div>
                        </div>

                        {/* Actions & Payout Config Column */}
                        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
                          {isPending ? (
                            <div className="space-y-2.5 w-full sm:w-auto text-left lg:text-right">
                              
                              {/* Inline Payout Channel Configuration */}
                              <div className="flex items-center space-x-2">
                                <span className="text-[10px] font-bold uppercase text-slate-400">Payout Via:</span>
                                <select
                                  value={overrides.channel}
                                  onChange={(e) => handleTransferOverrideChange(transfer.id, 'channel', e.target.value)}
                                  className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
                                >
                                  <option value="MTN">📱 MTN Mobile Money</option>
                                  <option value="Airtel">📱 Airtel Money</option>
                                  <option value="M-Pesa">📱 Safaricom M-Pesa</option>
                                  <option value="Equity Bank">🏦 Equity Bank</option>
                                  <option value="Stanbic Bank">🏦 Stanbic Bank</option>
                                  <option value="Cash / OTC">💵 Cash / OTC</option>
                                </select>
                              </div>

                              {/* Recipient Account / Phone input */}
                              <div className="flex items-center space-x-2">
                                <span className="text-[10px] font-bold uppercase text-slate-400">Recipient:</span>
                                <input
                                  type="text"
                                  value={overrides.accountOrPhone}
                                  onChange={(e) => handleTransferOverrideChange(transfer.id, 'accountOrPhone', e.target.value)}
                                  placeholder="Phone or Account Number"
                                  className="px-2.5 py-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none w-44"
                                />
                              </div>

                              {/* Action Buttons */}
                              <div className="flex items-center space-x-2 pt-1 justify-end">
                                <button
                                  onClick={() => handleExecuteTransfer(transfer)}
                                  disabled={isExecuting}
                                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50"
                                  title="Authorize and execute immediate disbursement to member"
                                >
                                  {isExecuting ? (
                                    <>
                                      <RefreshCw size={13} className="animate-spin" />
                                      <span>Executing Payout...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Zap size={13} />
                                      <span>Authorize & Transfer</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  onClick={() => {
                                    setSelectedTransferForApi(transfer);
                                    setShowApiModal(true);
                                  }}
                                  className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-all"
                                  title="Inspect API REST Request Payload"
                                >
                                  <FileCode size={16} />
                                </button>

                                <button
                                  onClick={() => setRejectModalTransfer({ id: transfer.id, action: 'HOLD', name: transfer.memberName })}
                                  className="p-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 rounded-xl border border-blue-200 dark:border-blue-800"
                                  title="Place transfer on hold"
                                >
                                  <PauseCircle size={16} />
                                </button>

                                <button
                                  onClick={() => setRejectModalTransfer({ id: transfer.id, action: 'REJECT', name: transfer.memberName })}
                                  className="p-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-xl border border-rose-200 dark:border-rose-800"
                                  title="Reject disbursement payout"
                                >
                                  <XCircle size={16} />
                                </button>
                              </div>

                            </div>
                          ) : (
                            <div className="space-y-1.5 text-left lg:text-right">
                              <div className="flex items-center space-x-1.5 justify-start lg:justify-end text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                                <CheckCircle2 size={15} />
                                <span>Funds Transferred & Disbursed</span>
                              </div>
                              {transfer.reference && (
                                <p className="text-[11px] font-mono text-slate-400">
                                  Ref: <strong className="text-slate-700 dark:text-slate-300">{transfer.reference}</strong>
                                </p>
                              )}
                              <p className="text-[10px] text-slate-400">
                                Channel: {transfer.channel} ({transfer.accountOrPhone})
                              </p>
                              <div className="pt-1 flex items-center justify-start lg:justify-end gap-2">
                                <button
                                  onClick={() => {
                                    setSelectedTransferForApi(transfer);
                                    setShowApiModal(true);
                                  }}
                                  className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 hover:bg-slate-200"
                                >
                                  <FileCode size={11} />
                                  <span>View API Receipt</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Future Automated API Integration Showcase */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-3xl border border-slate-800 text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-indigo-500/20 border border-indigo-500/30 rounded-xl text-indigo-400">
                  <Zap size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-black tracking-tight">Automated External API Gateway Clearing</h4>
                  <p className="text-[11px] text-slate-400">Seamless integration ready for MTN Mobile Money Open API, Safaricom Daraja B2C & Core Banking Host-to-Host</p>
                </div>
              </div>
              <span className="text-[9px] font-mono font-bold bg-indigo-500/20 text-indigo-300 px-3 py-1 rounded-full border border-indigo-500/30 uppercase">
                v2.4 API Specification
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              When approved loans are routed here, Saccora pre-builds the RFC-compliant JSON payload containing beneficiary phone details, currency, transaction purpose, and loan lineage keys. Once your live API endpoints and API keys are connected in the Settings tab, payouts can trigger automatically via webhooks or be dispatched instantly upon administrator one-click approval.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Sliders size={13} />
                <span>Configure Webhooks & Endpoints</span>
              </button>

              {pendingTransfers.length > 0 && (
                <button
                  onClick={() => handleSimulateWebhookCallback(pendingTransfers[0])}
                  disabled={isProcessing}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={13} className="text-emerald-400" />
                  <span>Test Incoming Webhook Callback</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MOBILE MONEY STK PULL/PUSH */}
      {activeTab === 'mobile-money' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5 ${
                  sandboxMode 
                    ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20' 
                    : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${sandboxMode ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`}></span>
                  {sandboxMode ? 'Sandbox Simulator Mode' : 'Live Production Gateway Active'}
                </span>
                <h3 className="text-lg font-black text-slate-900 dark:text-white mt-2">Mobile Wallet STK Pull & Push</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Trigger an interactive instant deposit prompt directly on the member's mobile phone to process real savings or loan payments.
                </p>
              </div>

              <form onSubmit={handleMomoTransaction} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  
                  {/* Select Member */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Cooperative Member Account</label>
                    <select
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={selectedMemberId}
                      onChange={(e) => setSelectedMemberId(e.target.value)}
                    >
                      <option value="">-- Choose Member --</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} (Savings: {StorageService.formatCurrency(m.totalSavings)} | Phone: {m.phone})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Provider */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Mobile Money Gateway</label>
                    <div className="grid grid-cols-3 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      {(['MTN', 'Airtel', 'M-Pesa'] as const).map(provider => (
                        <button
                          key={provider}
                          type="button"
                          onClick={() => setMomoProvider(provider)}
                          className={`py-2 text-[9px] font-black uppercase rounded-lg transition-all ${
                            momoProvider === provider
                              ? 'bg-indigo-600 text-white shadow-md'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                          }`}
                        >
                          {provider}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Phone number */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Mobile Money Wallet Number</label>
                    <div className="relative">
                      <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="text"
                        placeholder="e.g. +256772123456"
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Transaction Amount</label>
                    <div className="relative">
                      <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="number"
                        placeholder="e.g. 250"
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-lg flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Transmitting Mobile Prompt...</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      <span>Trigger Real-time STK Push Prompt</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Right Log stream */}
          <div className="lg:col-span-5 space-y-6">
            <GatewayLogsView logs={gatewayLogs} onClear={handleClearLogs} />
          </div>
        </div>
      )}

      {/* TAB 3: BANKING LINK */}
      {activeTab === 'banking' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <span className="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 inline-flex items-center gap-1.5">
                  <Building size={12} />
                  <span>Commercial Banking Host-to-Host Gateway</span>
                </span>
                <h3 className="text-lg font-black text-slate-900 dark:text-white mt-2">Automated Bank Reconciliation & Transfer</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Synchronize physical bank deposits and execute direct bank disbursements through linked SACCO partner accounts.
                </p>
              </div>

              <form onSubmit={handleBankTransaction} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  
                  {/* Select Bank */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Partner Bank Gateway</label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['Equity Bank', 'Stanbic Bank'] as const).map(bank => (
                        <button
                          key={bank}
                          type="button"
                          onClick={() => setSelectedBank(bank)}
                          className={`p-3 text-xs font-bold rounded-xl border text-left flex items-center justify-between transition-all ${
                            selectedBank === bank
                              ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <Building size={16} />
                            <span>{bank}</span>
                          </div>
                          {selectedBank === bank && <Check size={14} className="text-indigo-600" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Select Member */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Cooperative Member Account</label>
                    <select
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={selectedMemberId}
                      onChange={(e) => setSelectedMemberId(e.target.value)}
                    >
                      <option value="">-- Choose Member --</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} (Savings: {StorageService.formatCurrency(m.totalSavings)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Transaction Type */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Operation Type</label>
                    <div className="grid grid-cols-2 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setBankTxType('DEPOSIT')}
                        className={`py-2 text-[10px] font-black uppercase rounded-lg transition-all ${
                          bankTxType === 'DEPOSIT' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'
                        }`}
                      >
                        Deposit / Credit
                      </button>
                      <button
                        type="button"
                        onClick={() => setBankTxType('WITHDRAWAL')}
                        className={`py-2 text-[10px] font-black uppercase rounded-lg transition-all ${
                          bankTxType === 'WITHDRAWAL' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'
                        }`}
                      >
                        Withdrawal / Debit
                      </button>
                    </div>
                  </div>

                  {/* Bank Account */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Bank Account / Reference</label>
                    <input
                      type="text"
                      placeholder="e.g. EQ-0991823901"
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value)}
                    />
                  </div>

                  {/* Amount */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Transfer Amount</label>
                    <input
                      type="number"
                      placeholder="e.g. 5000"
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={bankAmount}
                      onChange={(e) => setBankAmount(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-lg flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Syncing with Core Bank Node...</span>
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      <span>Execute Bank Clearing Sync</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <GatewayLogsView logs={gatewayLogs} onClear={handleClearLogs} />
          </div>
        </div>
      )}

      {/* TAB 4: API SETTINGS & INTEGRATIONS */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <span className="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 inline-flex items-center gap-1.5">
                  <Sliders size={12} />
                  <span>Integration Protocols & Security</span>
                </span>
                <h3 className="text-lg font-black text-slate-900 dark:text-white mt-2">API Switch Keys & Webhook Config</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure live endpoints for automated loan payout disbursements and incoming Mobile Money / Bank payment notifications.
                </p>
              </div>

              <div className="space-y-4">
                {/* Sandbox Mode Toggle */}
                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">Gateway Sandbox Mode</h4>
                    <p className="text-[10px] text-slate-400">Simulate payment confirmations without billing live mobile money wallets.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSandboxMode(!sandboxMode)}
                    className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors ${
                      sandboxMode ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      sandboxMode ? 'translate-x-6' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                {/* MTN MoMo API Key */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    MTN MoMo Open API Subscription Key
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={momoApiKey}
                    onChange={(e) => setMomoApiKey(e.target.value)}
                    placeholder="live_pk_momo_..."
                  />
                </div>

                {/* MTN MoMo Secret */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    MTN MoMo Disburse API User Secret
                  </label>
                  <input
                    type="password"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={momoSecretKey}
                    onChange={(e) => setMomoSecretKey(e.target.value)}
                    placeholder="••••••••••••••••••••••••"
                  />
                </div>

                {/* M-Pesa Consumer Key */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Safaricom M-Pesa Daraja Consumer Key
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={mpesaConsumerKey}
                    onChange={(e) => setM3pesaConsumerKey(e.target.value)}
                    placeholder="mpesa_live_ck_..."
                  />
                </div>

                {/* Bank API Endpoint */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Core Banking Host-to-Host Endpoint
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={bankApiEndpoint}
                    onChange={(e) => setBankApiEndpoint(e.target.value)}
                  />
                </div>

                {/* Webhook */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Disbursement IPN Webhook Endpoint
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                  />
                  <p className="text-[9px] text-slate-400 italic">Saccora handles incoming payment confirmations at this REST callback URL.</p>
                </div>

                <button
                  type="button"
                  onClick={saveSettings}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-lg flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Check size={16} />
                  <span>Save Integration Configuration</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <GatewayLogsView logs={gatewayLogs} onClear={handleClearLogs} />
          </div>
        </div>
      )}

      {/* API JSON INSPECTION MODAL */}
      {showApiModal && selectedTransferForApi && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl text-white">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-indigo-400">
                <FileCode size={20} />
                <h3 className="text-base font-black">Disbursement REST API Request Specification</h3>
              </div>
              <button
                onClick={() => setShowApiModal(false)}
                className="text-slate-400 hover:text-white text-xs uppercase font-bold cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Below is the structured JSON request payload prepared for transmission to external banking or Mobile Money B2C disbursement gateway switches.
            </p>

            <div className="relative bg-slate-950 rounded-2xl p-4 border border-slate-800 font-mono text-[11px] overflow-x-auto max-h-[350px]">
              <button
                onClick={() => handleCopyApiPayload(selectedTransferForApi)}
                className="absolute top-3 right-3 px-2.5 py-1 bg-indigo-600/80 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all"
              >
                {copySuccess ? <Check size={12} /> : <Copy size={12} />}
                <span>{copySuccess ? 'Copied!' : 'Copy JSON'}</span>
              </button>

              <pre className="text-slate-200">
                {JSON.stringify(selectedTransferForApi.apiPayload || {
                  transferId: selectedTransferForApi.id,
                  applicationId: selectedTransferForApi.applicationId,
                  beneficiary: {
                    fullName: selectedTransferForApi.memberName,
                    memberCode: selectedTransferForApi.memberCode,
                    accountOrPhone: selectedTransferForApi.accountOrPhone
                  },
                  payoutDetails: {
                    amount: selectedTransferForApi.amount,
                    channel: selectedTransferForApi.channel,
                    currency: StorageService.getCurrencyCode(),
                    purpose: selectedTransferForApi.purpose
                  },
                  timestamp: new Date().toISOString()
                }, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowApiModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT / HOLD MODAL */}
      {rejectModalTransfer && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center space-x-2 text-rose-500">
              <AlertTriangle size={20} />
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {rejectModalTransfer.action === 'REJECT' ? 'Reject Loan Payout Transfer' : 'Place Transfer On Hold'}
              </h3>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Please enter an administrative reason for {rejectModalTransfer.action === 'REJECT' ? 'rejecting' : 'putting on hold'} the transfer for <strong>{rejectModalTransfer.name}</strong>.
            </p>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Administrative Reason / Remarks
              </label>
              <textarea
                rows={3}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="e.g. Account number mismatch or KYC verification needed..."
                className="w-full p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setRejectModalTransfer(null);
                  setRejectReasonInput('');
                }}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRejectOrHold}
                className={`px-4 py-2 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer ${
                  rejectModalTransfer.action === 'REJECT'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                Confirm {rejectModalTransfer.action === 'REJECT' ? 'Rejection' : 'Hold'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Reusable Gateway Logs Component
const GatewayLogsView: React.FC<{ logs: PaymentGatewayLog[]; onClear: () => void }> = ({ logs, onClear }) => {
  return (
    <div className="space-y-6">
      {/* Status Panel */}
      <div className="bg-gradient-to-tr from-slate-950 to-indigo-950 text-white p-6 rounded-3xl border border-slate-800 shadow-xl space-y-4 text-left">
        <div className="flex justify-between items-center">
          <div className="bg-indigo-500/10 w-10 h-10 rounded-2xl flex items-center justify-center text-indigo-400">
            <Wifi size={20} />
          </div>
          <span className="text-[9px] bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
            <span>Active</span>
          </span>
        </div>
        
        <div>
          <h4 className="text-sm font-black uppercase tracking-wider">Gateway Integrations</h4>
          <p className="text-[10px] text-slate-300 leading-relaxed mt-1">
            Saccora links directly to cellular IP networks and commercial bank APIs for instant remote disbursements.
          </p>
        </div>

        <div className="space-y-2 border-t border-slate-800 pt-4 text-[11px] text-slate-300">
          <div className="flex justify-between">
            <span>Webhook Callback Switch:</span>
            <span className="font-mono text-indigo-400 font-bold">Enabled</span>
          </div>
          <div className="flex justify-between">
            <span>Telco Channels Linked:</span>
            <span className="font-mono text-slate-200">MTN MoMo, Airtel, M-Pesa</span>
          </div>
          <div className="flex justify-between">
            <span>Bank Nodes:</span>
            <span className="font-mono text-slate-200">Equity, Stanbic API</span>
          </div>
        </div>
      </div>

      {/* Live Log Stream */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg text-left">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-1.5">
            <Database size={14} className="text-indigo-500" />
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">API Gateway Audit Stream</h4>
          </div>
          <button 
            onClick={onClear}
            className="text-[9px] text-slate-400 hover:text-rose-500 font-bold transition-colors cursor-pointer"
          >
            Clear Log
          </button>
        </div>

        <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
          {logs.length === 0 ? (
            <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl text-center text-[10px] text-slate-400 font-medium border border-dashed border-slate-200 dark:border-slate-800">
              No gateway activity registered in this session.
            </div>
          ) : (
            logs.map(log => (
              <div 
                key={log.id}
                className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-850 space-y-1.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
              >
                <div className="flex justify-between items-center">
                  <span className="font-mono font-black text-slate-900 dark:text-white uppercase">
                    {log.gateway} · {log.type}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                    log.status === 'SUCCESS' 
                      ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/25' 
                      : log.status === 'PENDING'
                        ? 'bg-amber-500/10 text-amber-500'
                        : 'bg-rose-500/10 text-rose-500 border border-rose-500/25'
                  }`}>
                    {log.status}
                  </span>
                </div>

                <div className="flex justify-between text-[9px] text-slate-400">
                  <span>Ref: <strong className="font-mono text-slate-500 dark:text-slate-300">{log.reference}</strong></span>
                  <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>

                <div className="flex justify-between border-t border-slate-100 dark:border-slate-850 pt-1.5">
                  <span className="text-slate-400 text-[9px]">Destination:</span>
                  <span className="font-mono">{log.phoneOrAccount}</span>
                </div>

                <div className="flex justify-between text-slate-900 dark:text-white font-bold">
                  <span className="text-slate-400 text-[9px] font-normal">Transferred Amount:</span>
                  <span>{StorageService.formatCurrency(log.amount)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default FinancialArea;
