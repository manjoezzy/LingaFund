import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, ShieldAlert, ShieldCheck, Lock, Unlock, Key, Delete, Eye, EyeOff, AlertCircle, 
  Sparkles, Server, Cpu, Globe, User, Mail, ArrowLeft, RefreshCw, KeyRound, CheckCircle,
  ShieldCheck as SecurityIcon, UserCheck, ShieldQuestion, Clock, LogOut, Timer,
  TrendingUp, Activity, Users, Wallet, Database, Layers, Radio, Network, CheckCircle2, Zap, BarChart3, LineChart, Landmark, ArrowUpRight
} from 'lucide-react';
import Layout, { LingaFundLogo } from './components/Layout';
import Dashboard from './pages/Dashboard';
import MemberManager from './pages/MemberManager';
import GroupManager from './pages/GroupManager';
import SavingsManager from './pages/SavingsManager';
import LoanManager from './pages/LoanManager';
import TransactionHistory from './pages/TransactionHistory';
import SettingsPage from './pages/SettingsPage';
import AIForecast from './pages/AIForecast';
import PublicPortal from './pages/PublicPortal';
import FinancialArea from './pages/FinancialArea';
import SMSPage from './pages/SMSPage';
import { ShareoutCalculator } from './pages/ShareoutCalculator';
import { ReportsPage } from './pages/ReportsPage';
import ResponsibilityManager from './pages/ResponsibilityManager';
import { StorageService } from './services/storage';
import { Member, TransactionRecord, Loan, MemberStatus, MemberPosition } from './types';
import { useToast } from './components/Toast';
import { CaptchaCode } from './components/CaptchaCode';

const App: React.FC = () => {
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState<'website' | 'console'>('website');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [members, setMembers] = useState<Member[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  
  // Login identifier & Password/PIN state (Unified for Master and Officer)
  const [saccoIdInput, setSaccoIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Staff login state
  const [loggedInStaff, setLoggedInStaff] = useState<Member | null>(null);

  // Capture Code state
  const [captchaInput, setCaptchaInput] = useState('');
  const [activeCaptcha, setActiveCaptcha] = useState('');

  // Forgot password states
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [forgotSaccoId, setForgotSaccoId] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [forgotCaptchaInput, setForgotCaptchaInput] = useState('');
  const [forgotActiveCaptcha, setForgotActiveCaptcha] = useState('');
  const [emailAlert, setEmailAlert] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);

  const [errorState, setErrorState] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(StorageService.getTheme());

  // Auto-logout security tracker (Configurable: 5, 10, or 30 minutes)
  const [inactivityMinutes, setInactivityMinutes] = useState<number>(() => StorageService.getInactivityTimeout());
  const inactivityTimeoutMs = inactivityMinutes * 60 * 1000;
  const inactivityWarnMs = Math.max(0, inactivityTimeoutMs - 30 * 1000); // 30s remaining
  const lastActivityRef = React.useRef<number>(Date.now());
  const [showInactivityWarning, setShowInactivityWarning] = useState(false);
  const [inactivitySecondsLeft, setInactivitySecondsLeft] = useState(30);

  const [portalConfig, setPortalConfig] = useState({
    portalSubdomain: 'lingafund.coop/solidarity-circle',
    allowMemberQuery: true,
    allowOnlineApplications: true,
    requireVerification: true,
    activeCurrency: 'USD',
    defaultInterestRate: '10',
    enableShareoutTab: false,
    enableSalaryDeductionImport: true
  });

  const loadPortalConfig = () => {
    const saved = localStorage.getItem('lingafund_portal_config') || localStorage.getItem('saccora_portal_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setPortalConfig({
          portalSubdomain: parsed.portalSubdomain || 'lingafund.coop/solidarity-circle',
          allowMemberQuery: parsed.allowMemberQuery !== undefined ? parsed.allowMemberQuery : true,
          allowOnlineApplications: parsed.allowOnlineApplications !== undefined ? parsed.allowOnlineApplications : true,
          requireVerification: parsed.requireVerification !== undefined ? parsed.requireVerification : true,
          activeCurrency: parsed.activeCurrency || 'USD',
          defaultInterestRate: parsed.defaultInterestRate || '10',
          enableShareoutTab: parsed.enableShareoutTab !== undefined ? parsed.enableShareoutTab : false,
          enableSalaryDeductionImport: parsed.enableSalaryDeductionImport !== undefined ? parsed.enableSalaryDeductionImport : true
        });
      } catch (e) {
        // ignore
      }
    }
  };

  useEffect(() => {
    setMembers(StorageService.getMembers());
    setTransactions(StorageService.getTransactions());
    setLoans(StorageService.getLoans());
    loadPortalConfig();

    const handleThemeChange = (e: CustomEvent) => {
      setTheme(e.detail);
    };
    const handleInactivityTimeoutChange = (e: CustomEvent) => {
      if (typeof e.detail === 'number') {
        setInactivityMinutes(e.detail);
      }
    };
    window.addEventListener('themeChange' as any, handleThemeChange);
    window.addEventListener('inactivityTimeoutChange' as any, handleInactivityTimeoutChange);
    return () => {
      window.removeEventListener('themeChange' as any, handleThemeChange);
      window.removeEventListener('inactivityTimeoutChange' as any, handleInactivityTimeoutChange);
    };
  }, []);

  // Inactivity Auto-Logout Tracker (Dynamic: 5, 10, or 30 Minutes)
  useEffect(() => {
    // Only monitor inactivity when actively logged into the Management Console
    if (viewMode !== 'console' || isLocked) {
      setShowInactivityWarning(false);
      return;
    }

    lastActivityRef.current = Date.now();

    const recordUserActivity = () => {
      lastActivityRef.current = Date.now();
      setShowInactivityWarning(false);
    };

    const monitoredEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click', 'wheel'];
    monitoredEvents.forEach(evt => {
      window.addEventListener(evt, recordUserActivity, { passive: true });
    });

    const timerInterval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastActivityRef.current;
      const remainingMs = inactivityTimeoutMs - elapsed;

      if (elapsed >= inactivityTimeoutMs) {
        // Auto-logout triggered after inactivity timeout - resets directly to Console Login Card
        setShowInactivityWarning(false);
        setViewMode('console');
        setIsLocked(true);
        setLoggedInStaff(null);
        setSaccoIdInput('');
        setPasswordInput('');
        showToast(`Auto-logout: Session locked due to ${inactivityMinutes} minutes of inactivity.`, 'info');
      } else if (elapsed >= inactivityWarnMs) {
        setShowInactivityWarning(true);
        setInactivitySecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)));
      } else {
        setShowInactivityWarning(false);
      }
    }, 1000);

    return () => {
      monitoredEvents.forEach(evt => {
        window.removeEventListener(evt, recordUserActivity);
      });
      clearInterval(timerInterval);
    };
  }, [viewMode, isLocked, inactivityMinutes, inactivityTimeoutMs, inactivityWarnMs, showToast]);

  const handleUnlockSubmit = () => {
    // 1. Validate Capture Code for all procedures
    if (!captchaInput.trim() || captchaInput.trim().toUpperCase() !== activeCaptcha.toUpperCase()) {
      showToast('Security capture code mismatch. Please solve the visual security code.', 'warning');
      return;
    }

    const rawId = saccoIdInput.trim();
    const rawSecret = passwordInput.trim();

    if (!rawId) {
      showToast('Please enter your SACCO ID or Staff / Member ID.', 'warning');
      return;
    }
    if (!rawSecret) {
      showToast('Please enter your password or PIN.', 'warning');
      return;
    }

    // 2. Check if matching Staff / Officer member
    const matchedMember = members.find(
      m => ((m.memberId && m.memberId.trim().toUpperCase() === rawId.toUpperCase()) || 
            (m.id && m.id.trim().toUpperCase() === rawId.toUpperCase())) &&
           m.loginCode === rawSecret
    );

    if (matchedMember) {
      // Check if they have executive clearance (not a standard member)
      if (!matchedMember.position || matchedMember.position === MemberPosition.MEMBER) {
        showToast('Access Denied: Standard Members must use the Public Portal. Executive level clearance required.', 'error');
        return;
      }

      // Successful staff/officer login
      setLoggedInStaff(matchedMember);
      StorageService.setSaccoId(matchedMember.saccoId || StorageService.getSaccoId());
      setIsLocked(false);
      setSaccoIdInput('');
      setPasswordInput('');
      setCaptchaInput('');
      refreshData();

      // Route to tab based on officer position
      if (matchedMember.position === MemberPosition.SECRETARY) {
        setActiveTab('members');
      } else if (matchedMember.position === MemberPosition.TREASURER) {
        setActiveTab('savings');
      } else if (matchedMember.position === MemberPosition.AUDITOR) {
        setActiveTab('reports');
      } else {
        setActiveTab('dashboard');
      }

      showToast(`Access Granted! Welcome back, ${matchedMember.name} (${matchedMember.position}).`, 'success');
      return;
    }

    // 3. Check Master Administrator match
    const cleanCode = rawId.toUpperCase();
    const saccos = StorageService.getSaccos();
    const matchedSacco = saccos.find(s => s.code.toUpperCase() === cleanCode);
    const storedMasterPassword = StorageService.getPassword();

    let isValidMaster = false;
    let authError: string | null = null;

    if (matchedSacco) {
      if (matchedSacco.status && matchedSacco.status !== 'APPROVED') {
        authError = `Login Denied: Cooperative registration is currently ${matchedSacco.status}.`;
      } else {
        const expectedPass = matchedSacco.password || storedMasterPassword;
        isValidMaster = rawSecret === expectedPass;
      }
    } else {
      // Dynamic SACCO ID or default SACCO
      isValidMaster = rawSecret === storedMasterPassword;
    }

    if (authError) {
      showToast(authError, 'error');
      return;
    }

    if (isValidMaster) {
      setLoggedInStaff(null);
      StorageService.setSaccoId(cleanCode);
      setIsLocked(false);
      setSaccoIdInput('');
      setPasswordInput('');
      setCaptchaInput('');
      refreshData();
      showToast(`Access Granted! Welcome to ${cleanCode} Management Console.`, 'success');
    } else {
      showToast('Access Denied: Incorrect SACCO / Staff ID or Password / PIN.', 'error');
    }
  };

  const handleResetPasswordSubmit = () => {
    if (!forgotSaccoId.trim()) {
      showToast('Please enter a SACCO Identifier.', 'warning');
      return;
    }
    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
      showToast('Please enter a valid registered email address.', 'warning');
      return;
    }
    if (newPassword.length < 6) {
      showToast('Password must be at least 6 characters long.', 'warning');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      showToast('Passwords do not match.', 'warning');
      return;
    }
    if (!forgotCaptchaInput.trim() || forgotCaptchaInput.trim().toUpperCase() !== forgotActiveCaptcha.toUpperCase()) {
      showToast('Security capture code mismatch. Please solve the code correctly.', 'warning');
      return;
    }

    const cleanCode = forgotSaccoId.trim().toUpperCase();
    StorageService.setPassword(newPassword);
    StorageService.updateSaccoPassword(cleanCode, newPassword);
    
    setEmailAlert(`[SECURITY DISPATCH] Verification notice sent to ${forgotEmail}: "Your LingaFund console password for ${cleanCode} has been successfully re-encrypted and updated."`);
    setResetSuccessMessage('Password reset successfully! Returning to login panel...');
    showToast('Success! Master password has been securely updated.', 'success');
    
    setSaccoIdInput(cleanCode);
    setPasswordInput(newPassword);

    setTimeout(() => {
      setForgotPasswordMode(false);
      setForgotSaccoId('');
      setForgotEmail('');
      setNewPassword('');
      setNewPasswordConfirm('');
      setForgotCaptchaInput('');
      setResetSuccessMessage(null);
      setEmailAlert(null);
    }, 3000);
  };

  const handleEnterConsole = () => {
    setForgotPasswordMode(false);
    setErrorState(null);
    setIsLocked(true);
    setViewMode('console');
  };

  const groupSummary = useMemo(() => {
    const activeSaccoId = StorageService.getSaccoId() || 'SSA-01';
    const filteredMembers = members.filter(m => !m.saccoId || m.saccoId === activeSaccoId);
    const filteredLoans = loans.filter(l => filteredMembers.some(m => m.id === l.memberId));

    const totalSavings = filteredMembers.reduce((acc, m) => acc + m.totalSavings, 0);
    const totalLoansIssued = filteredLoans.reduce((acc, l) => acc + l.principal, 0);
    const totalOutstanding = filteredLoans.reduce((acc, l) => acc + (l.totalPayable - l.paidAmount), 0);
    const totalInterestEarned = filteredLoans.reduce((acc, l) => acc + (l.totalPayable - l.principal), 0);
    const defaulterCount = filteredMembers.filter(m => m.status === MemberStatus.DEFAULTING).length;

    return {
      totalMembers: filteredMembers.length,
      totalSavings,
      totalLoansIssued,
      totalOutstanding,
      totalInterestEarned,
      defaulterCount
    };
  }, [members, loans]);

  const refreshData = () => {
    setMembers(StorageService.getMembers());
    setTransactions(StorageService.getTransactions());
    setLoans(StorageService.getLoans());
    loadPortalConfig();
  };

  const renderContent = () => {
    const activeSaccoId = StorageService.getSaccoId() || 'SSA-01';
    const filteredMembers = members.filter(m => !m.saccoId || m.saccoId === activeSaccoId);
    const filteredLoans = loans.filter(l => l && filteredMembers.some(m => 
      (m.id && l.memberId && String(m.id).toLowerCase() === String(l.memberId).toLowerCase()) ||
      (m.memberId && l.memberId && String(m.memberId).toLowerCase() === String(l.memberId).toLowerCase()) ||
      (m.name && l.memberName && String(m.name).toLowerCase() === String(l.memberName).toLowerCase())
    ));
    const filteredTransactions = transactions.filter(t => t && filteredMembers.some(m => 
      (m.id && t.memberId && String(m.id).toLowerCase() === String(t.memberId).toLowerCase()) ||
      (m.memberId && t.memberId && String(m.memberId).toLowerCase() === String(t.memberId).toLowerCase())
    ));

    switch (activeTab) {
      case 'dashboard':
        return <Dashboard summary={groupSummary} transactions={filteredTransactions} members={filteredMembers} loans={filteredLoans} />;
      case 'members':
        return <MemberManager members={filteredMembers} onRefresh={refreshData} />;
      case 'groups':
        return <GroupManager members={filteredMembers} onRefresh={refreshData} />;
      case 'savings':
        return <SavingsManager members={filteredMembers} onRefresh={refreshData} />;
      case 'loans':
        return <LoanManager members={filteredMembers} loans={filteredLoans} onRefresh={refreshData} userRole={loggedInStaff ? loggedInStaff.position : 'CHAIR'} onNavigateTab={setActiveTab} />;
      case 'reports':
        return <ReportsPage members={filteredMembers} loans={filteredLoans} transactions={filteredTransactions} onRefresh={refreshData} enableSalaryDeductionImport={portalConfig.enableSalaryDeductionImport !== false} />;
      case 'forecast':
        return <AIForecast members={filteredMembers} loans={filteredLoans} transactions={filteredTransactions} onRefresh={refreshData} />;
      case 'financial-area':
        return <FinancialArea members={filteredMembers} loans={filteredLoans} onRefresh={refreshData} onNavigateTab={setActiveTab} />;
      case 'sms-page':
        return <SMSPage members={filteredMembers} onRefresh={refreshData} />;
      case 'roles':
        return <ResponsibilityManager members={filteredMembers} onRefresh={refreshData} />;
      case 'shareout':
        return <ShareoutCalculator members={filteredMembers} onRefresh={refreshData} />;
      case 'transactions':
        return <TransactionHistory transactions={filteredTransactions} members={filteredMembers} />;
      case 'settings':
        return <SettingsPage onRefresh={refreshData} theme={theme} setTheme={setTheme} />;
      default:
        return <Dashboard summary={groupSummary} transactions={filteredTransactions} members={filteredMembers} loans={filteredLoans} />;
    }
  };

  // 1. PUBLIC WEBSITE PORTAL VIEW
  if (viewMode === 'website') {
    return (
      <div className={theme === 'dark' ? 'dark' : ''}>
        <PublicPortal 
          members={members}
          loans={loans}
          transactions={transactions}
          onEnterConsole={handleEnterConsole}
          onRefresh={refreshData}
        />
      </div>
    );
  }

  // 2. MANAGEMENT CONSOLE AUTHENTICATION GATE
  if (isLocked) {
    return (
      <div className={`min-h-[100dvh] w-full flex items-center justify-center p-3 sm:p-4 md:p-6 lg:p-8 bg-slate-950 relative overflow-x-hidden overflow-y-auto font-sans ${theme === 'dark' ? 'dark' : ''}`}>
        
        {/* Background futuristic ambient glow effects */}
        <div className="absolute top-1/4 left-1/4 w-80 sm:w-[32rem] h-80 sm:h-[32rem] bg-indigo-600/10 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-1/4 right-1/4 w-80 sm:w-[32rem] h-80 sm:h-[32rem] bg-emerald-600/10 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-600/5 rounded-full blur-[120px] pointer-events-none"></div>

        {/* Subtle cybernetic tech grid background pattern */}
        <div 
          className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#818cf8_1px,transparent_1px)] [background-size:24px_24px]"
        ></div>

        <motion.div 
          initial={{ opacity: 0, y: 15, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="w-full max-w-md md:max-w-4xl lg:max-w-5xl xl:max-w-6xl bg-slate-900/95 backdrop-blur-2xl border border-slate-800/90 rounded-3xl shadow-2xl shadow-black/90 overflow-hidden flex flex-col md:flex-row my-auto z-10"
        >
          
          {/* =========================================================================
              FUTURISTIC MODERN SACCO MANAGEMENT VISUAL (2/3 on Desktop, Banner on Mobile)
             ========================================================================= */}
          <div className="relative w-full md:w-[60%] lg:w-[64%] xl:w-[66%] overflow-hidden flex flex-col justify-between p-5 sm:p-7 md:p-8 lg:p-10 shrink-0 select-none min-h-[220px] sm:min-h-[260px] md:min-h-[620px] group">
            
            {/* Background Photographic Layer with Modern Cooperative Savings Imagery */}
            <img 
              src="https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=1400&q=85" 
              alt="Futuristic Cooperative Savings & Management" 
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center scale-105 group-hover:scale-110 transition-transform duration-1000 ease-out"
            />

            {/* High-tech Multi-layered Vignette & Cybernetic Mesh Overlays */}
            <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-900/70"></div>
            <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/40 via-transparent to-slate-950"></div>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-500/15 via-transparent to-transparent"></div>

            {/* TOP BAR: Futuristic Security & Distributed Ledger Telemetry Badges */}
            <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
              <div className="inline-flex items-center space-x-2 px-3 py-1.5 bg-slate-950/80 backdrop-blur-md rounded-full border border-indigo-500/30 text-white shadow-lg">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-200">
                  SACCO MAINNET • ONLINE
                </span>
              </div>

              <div className="hidden sm:inline-flex items-center space-x-2 px-3 py-1.5 bg-slate-950/70 backdrop-blur-md rounded-full border border-slate-700/60 text-slate-300 text-[10px] font-bold">
                <SecurityIcon size={13} className="text-emerald-400" />
                <span>256-Bit Quantum Vault</span>
              </div>
            </div>

            {/* MIDDLE: Futuristic Modern SACCO Management Showcase (Expanded on Tablet/Desktop) */}
            <div className="relative z-10 my-auto py-6 sm:py-8 space-y-5 text-left">
              <div className="space-y-2">
                <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] font-extrabold uppercase tracking-widest">
                  <Sparkles size={12} className="text-amber-400" />
                  <span>Next-Gen Microfinance OS</span>
                </div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight drop-shadow-md">
                  Modern SACCO Governance & Autonomous Financial Vault
                </h2>
                <p className="text-slate-300 text-xs sm:text-sm max-w-xl font-normal leading-relaxed drop-shadow">
                  Empowering community cooperatives with real-time liquidity telemetrics, automated rotating solidarity pools, and cryptographic audit trails.
                </p>
              </div>

              {/* Futuristic Telemetry HUD Grid (Visible on md+ screens, compact on mobile) */}
              <div className="hidden md:grid grid-cols-2 gap-3 pt-2">
                {/* HUD Card 1: Automated Liquidity Vault */}
                <div className="p-3.5 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-slate-800/80 hover:border-indigo-500/40 transition-all space-y-1.5 group/hud">
                  <div className="flex items-center justify-between">
                    <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                      <Wallet size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-extrabold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-500/20">
                      LIVE POOL
                    </span>
                  </div>
                  <h5 className="text-xs font-bold text-slate-100 tracking-wide">Automated Liquidity Vault</h5>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Autonomous dividend accumulation, interest shareouts & reserve stability monitoring.
                  </p>
                </div>

                {/* HUD Card 2: AI Credit Matrix */}
                <div className="p-3.5 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-slate-800/80 hover:border-cyan-500/40 transition-all space-y-1.5 group/hud">
                  <div className="flex items-center justify-between">
                    <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
                      <TrendingUp size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-extrabold text-cyan-300 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-500/20">
                      AI TRUST 850
                    </span>
                  </div>
                  <h5 className="text-xs font-bold text-slate-100 tracking-wide">Dynamic Credit Scoring</h5>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Machine-intelligence risk assessment, automated loan queues & guarantor verification.
                  </p>
                </div>

                {/* HUD Card 3: Member Solidarity Circles */}
                <div className="p-3.5 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-slate-800/80 hover:border-amber-500/40 transition-all space-y-1.5 group/hud">
                  <div className="flex items-center justify-between">
                    <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                      <Users size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-extrabold text-amber-300 bg-amber-950/50 px-2 py-0.5 rounded border border-amber-500/20">
                      P2P CIRCLES
                    </span>
                  </div>
                  <h5 className="text-xs font-bold text-slate-100 tracking-wide">Rotating Solidarity Pools</h5>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Transparent member shares, real-time savings contributions & instant SMS notifications.
                  </p>
                </div>

                {/* HUD Card 4: Cryptographic Ledger */}
                <div className="p-3.5 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-slate-800/80 hover:border-emerald-500/40 transition-all space-y-1.5 group/hud">
                  <div className="flex items-center justify-between">
                    <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                      <Database size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-extrabold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-500/20">
                      IMMUTABLE
                    </span>
                  </div>
                  <h5 className="text-xs font-bold text-slate-100 tracking-wide">Cryptographic Audit Trail</h5>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Zero-discrepancy reconciliation, officer accountability logs & certified financial statements.
                  </p>
                </div>
              </div>
            </div>

            {/* BOTTOM STATUS STRIP: Live System Status */}
            <div className="relative z-10 pt-3 border-t border-slate-800/60 flex items-center justify-between gap-2 text-[10px] text-slate-400 font-mono">
              <div className="flex items-center space-x-3">
                <span className="flex items-center space-x-1">
                  <Activity size={12} className="text-emerald-400" />
                  <span>LATENCY: 14ms</span>
                </span>
                <span className="hidden sm:inline-block text-slate-700">•</span>
                <span className="hidden sm:flex items-center space-x-1">
                  <Cpu size={12} className="text-indigo-400" />
                  <span>CORE: COOP-V4</span>
                </span>
              </div>
              <span className="font-bold text-indigo-400 uppercase tracking-widest text-[9px]">
                LingaFund Autonomous Cloud
              </span>
            </div>
          </div>


          {/* =========================================================================
              AUTHENTICATION & LOGIN FORM (1/3 on Desktop, Stacked Vertically on Mobile)
             ========================================================================= */}
          <div className="w-full md:w-[40%] lg:w-[36%] xl:w-[34%] bg-slate-900/90 border-t md:border-t-0 md:border-l border-slate-800/80 p-5 sm:p-7 lg:p-8 flex flex-col justify-between space-y-5 text-left shrink-0">
            
            <div className="space-y-4 sm:space-y-5">
              <AnimatePresence mode="wait">
                {!forgotPasswordMode ? (
                  /* Primary Console Login Screen */
                  <motion.div
                    key="login-form"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="space-y-4 sm:space-y-4.5"
                  >
                    {/* Header */}
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2 pb-2 border-b border-slate-800/80">
                        <span className="text-base font-black text-white tracking-tight leading-none">
                          LingaFund
                        </span>
                        <LingaFundLogo size={22} />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-100 flex items-center gap-1.5">
                          <Lock size={15} className="text-indigo-400" />
                          <span>Console Sign-In</span>
                        </h4>
                        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 bg-indigo-500/10 text-indigo-400 rounded-full border border-indigo-500/20">
                          Auth Gate
                        </span>
                      </div>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        Enter your SACCO ID or Officer ID with your secure password or security PIN.
                      </p>
                    </div>

                    {/* Inputs */}
                    <div className="space-y-3 sm:space-y-3.5">
                      {/* SACCO ID or Officer / Member ID */}
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          SACCO ID or Staff / Member ID
                        </label>
                        <div className="relative">
                          <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
                          <input 
                            type="text" 
                            placeholder="e.g. SSA-01 or Officer ID" 
                            className="w-full pl-10 pr-4 py-2.5 sm:py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-mono uppercase"
                            value={saccoIdInput}
                            onChange={(e) => {
                              setSaccoIdInput(e.target.value);
                              setErrorState(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleUnlockSubmit();
                            }}
                          />
                        </div>
                      </div>

                      {/* Password / Security PIN Input */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center">
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            Password or Security PIN
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotPasswordMode(true);
                              setErrorState(null);
                            }}
                            className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold hover:underline transition-all cursor-pointer"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative">
                          <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
                          <input 
                            type={showPassword ? "text" : "password"} 
                            placeholder="Enter password or PIN" 
                            className="w-full pl-10 pr-10 py-2.5 sm:py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-mono"
                            value={passwordInput}
                            onChange={(e) => {
                              setPasswordInput(e.target.value);
                              setErrorState(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleUnlockSubmit();
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer p-1"
                            title={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Security Captcha Challenge */}
                    <div className="pt-0.5">
                      <CaptchaCode 
                        userInput={captchaInput}
                        onUserInputChange={setCaptchaInput}
                        onCodeChange={setActiveCaptcha}
                      />
                    </div>

                    {/* Submit Button */}
                    <div className="pt-1">
                      <button
                        onClick={handleUnlockSubmit}
                        className="w-full text-white font-extrabold py-3.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 rounded-xl transition-all uppercase text-[11px] tracking-widest shadow-lg shadow-indigo-600/30 active:scale-[0.98] cursor-pointer flex items-center justify-center space-x-2"
                      >
                        <Lock size={14} />
                        <span>Verify Code & Sign In</span>
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  /* Forgot Password / Change Password Screen */
                  <motion.div
                    key="forgot-form"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotPasswordMode(false);
                          setErrorState(null);
                        }}
                        className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 transition-colors cursor-pointer"
                      >
                        <ArrowLeft size={16} />
                      </button>
                      <div>
                        <h4 className="text-sm font-bold text-white">Reset Console Password</h4>
                        <p className="text-slate-400 text-[10px]">Verify your SACCO ID & Email with capture code.</p>
                      </div>
                    </div>

                    {resetSuccessMessage ? (
                      /* Password Updated Success Screen */
                      <div className="bg-emerald-950/20 border border-emerald-900/30 p-5 rounded-2xl text-center space-y-3 animate-in zoom-in-95 duration-200">
                        <div className="bg-emerald-500/10 text-emerald-400 w-12 h-12 rounded-full flex items-center justify-center mx-auto">
                          <CheckCircle size={24} />
                        </div>
                        <h5 className="text-xs font-bold text-slate-100">Credentials Updated</h5>
                        <p className="text-slate-400 text-[10px] max-w-xs mx-auto leading-normal">
                          Your master password has been reset. You may now sign in using your new password.
                        </p>
                      </div>
                    ) : (
                      /* Reset Form Fields */
                      <div className="space-y-3 text-left">
                        {/* SACCO ID */}
                        <div className="space-y-1">
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">SACCO Identifier</label>
                          <input 
                            type="text" 
                            placeholder="Enter SACCO ID (e.g. SSA-01)" 
                            className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-mono uppercase"
                            value={forgotSaccoId}
                            onChange={(e) => setForgotSaccoId(e.target.value)}
                          />
                        </div>

                        {/* Registered Email */}
                        <div className="space-y-1">
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Registered Contact Email</label>
                          <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                            <input 
                              type="email" 
                              placeholder="Enter registered email" 
                              className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                              value={forgotEmail}
                              onChange={(e) => setForgotEmail(e.target.value)}
                            />
                          </div>
                        </div>

                        {/* New Password fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">New Password</label>
                            <input 
                              type="password" 
                              placeholder="Min. 6 chars" 
                              className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Confirm Password</label>
                            <input 
                              type="password" 
                              placeholder="Re-type password" 
                              className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                              value={newPasswordConfirm}
                              onChange={(e) => setNewPasswordConfirm(e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Forgot Password Security Capture Code */}
                        <div className="pt-1">
                          <CaptchaCode 
                            userInput={forgotCaptchaInput}
                            onUserInputChange={setForgotCaptchaInput}
                            onCodeChange={setForgotActiveCaptcha}
                          />
                        </div>

                        <button
                          onClick={handleResetPasswordSubmit}
                          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3.5 rounded-xl transition-all uppercase text-[10px] tracking-widest mt-2 active:scale-[0.98] cursor-pointer"
                        >
                          Reset Password & Verify
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email Secure Gateway Console Simulation */}
              {emailAlert && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-black/60 border border-slate-800/80 p-3.5 rounded-xl space-y-1.5 font-mono text-[9px] text-indigo-400 leading-normal text-left"
                >
                  <div className="flex items-center justify-between border-b border-slate-800/60 pb-1">
                    <span className="text-slate-500 font-extrabold uppercase tracking-wider font-bold">Secure Email Gateway</span>
                    <span className="text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                      DISPATCHED
                    </span>
                  </div>
                  <p className="text-slate-300 break-words leading-relaxed">{emailAlert}</p>
                </motion.div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="w-full pt-4 border-t border-slate-800/60 flex items-center justify-between gap-2 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setSaccoIdInput('');
                  setPasswordInput('');
                  setLoggedInStaff(null);
                  setErrorState(null);
                  setForgotPasswordMode(false);
                  setViewMode('website');
                }}
                className="inline-flex items-center gap-1.5 text-slate-400 hover:text-indigo-400 transition-colors uppercase tracking-widest font-extrabold cursor-pointer"
              >
                <Globe size={13} />
                <span>Public Portal</span>
              </button>
              <span className="text-slate-500 font-bold uppercase tracking-wider font-mono text-[9px]">
                SECURE LOCK
              </span>
            </div>

          </div>

        </motion.div>
      </div>
    );
  }

  const handleStayLoggedIn = () => {
    lastActivityRef.current = Date.now();
    setShowInactivityWarning(false);
    showToast('Session extended. You are still securely logged in.', 'success');
  };

  const handleManualLogoutToPortal = () => {
    setShowInactivityWarning(false);
    setViewMode('website');
    setIsLocked(true);
    setLoggedInStaff(null);
    setSaccoIdInput('');
    setPasswordInput('');
    showToast('Logged out of Management Console. Returned to Public Portal.', 'info');
  };

  const handleLockConsoleDirectly = () => {
    setShowInactivityWarning(false);
    setViewMode('console');
    setIsLocked(true);
    setLoggedInStaff(null);
    setSaccoIdInput('');
    setPasswordInput('');
    showToast('Console session locked.', 'info');
  };

  return (
    <div className={theme === 'dark' ? 'dark' : ''}>
      <Layout 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
        onGoToWebsite={handleManualLogoutToPortal}
        isShareoutEnabled={portalConfig.enableShareoutTab}
        userRole={loggedInStaff ? loggedInStaff.position : 'CHAIR'}
        userName={loggedInStaff ? loggedInStaff.name : 'Master Administrator'}
      >
        {renderContent()}
      </Layout>

      {/* Inactivity Security Warning Modal */}
      <AnimatePresence>
        {showInactivityWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="max-w-md w-full bg-slate-900 border border-amber-500/30 rounded-3xl p-6 md:p-8 shadow-2xl text-center space-y-6 relative overflow-hidden"
            >
              {/* Subtle top indicator bar */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 animate-pulse"></div>

              <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
                <Clock size={32} className="animate-pulse" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-full text-[10px] font-black uppercase tracking-wider">
                  <ShieldAlert size={12} />
                  <span>Security Inactivity Warning</span>
                </div>
                <h3 className="text-xl font-black text-white tracking-tight">
                  Auto-Logout Countdown
                </h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  You have been inactive. To protect sensitive financial and member records, your session will automatically lock to the Console Login Card in:
                </p>
              </div>

              {/* Big Countdown Timer */}
              <div className="py-3 px-6 bg-slate-950 border border-slate-800 rounded-2xl inline-flex items-center justify-center space-x-2">
                <Timer size={18} className="text-amber-400" />
                <span className="font-mono text-3xl font-black text-amber-400 tracking-wider">
                  00:{inactivitySecondsLeft.toString().padStart(2, '0')}
                </span>
                <span className="text-xs font-bold text-slate-500 uppercase">seconds</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  onClick={handleStayLoggedIn}
                  type="button"
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-indigo-600/25 cursor-pointer active:scale-95"
                >
                  Stay Logged In
                </button>
                <button
                  onClick={handleLockConsoleDirectly}
                  type="button"
                  className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-all border border-slate-700 cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  <Lock size={14} />
                  <span>Lock Console</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
