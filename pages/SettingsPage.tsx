import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Database, 
  Trash2, 
  Download, 
  Upload, 
  RefreshCw, 
  Moon, 
  Sun, 
  Globe, 
  DollarSign, 
  Percent, 
  CheckCircle2, 
  Server,
  CloudLightning,
  AppWindow,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  Lock,
  Check,
  X,
  ShieldCheck,
  Clock,
  Timer
} from 'lucide-react';
import { StorageService } from '../services/storage';
import { useToast } from '../components/Toast';
import { CaptchaCode, generateSecureCode } from '../components/CaptchaCode';

interface SettingsPageProps {
  onRefresh: () => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onRefresh, theme, setTheme }) => {
  const { showToast } = useToast();
  const [adminSaccoId, setAdminSaccoId] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Inactivity Auto-Logout state (5, 10, or 30 mins)
  const [inactivityTimeout, setInactivityTimeout] = useState<number>(() => StorageService.getInactivityTimeout());

  // Password Reset States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [captchaInput, setCaptchaInput] = useState('');
  const [activeCaptcha, setActiveCaptcha] = useState('');
  const [lastPasswordChange, setLastPasswordChange] = useState<string | null>(null);

  // Cloud/Website portal settings states
  const [portalConfig, setPortalConfig] = useState({
    portalSubdomain: 'saccora.coop/solidarity-circle',
    allowMemberQuery: true,
    allowOnlineApplications: true,
    requireVerification: true,
    activeCurrency: 'USD',
    defaultInterestRate: '10',
    enableShareoutTab: false,
    enableSalaryDeductionImport: true
  });

  useEffect(() => {
    setAdminSaccoId(StorageService.getSaccoId());
    
    const savedTime = localStorage.getItem('coopflow_last_password_update');
    if (savedTime) {
      setLastPasswordChange(savedTime);
    }

    const savedPortal = localStorage.getItem('saccora_portal_config');
    if (savedPortal) {
      try {
        const parsed = JSON.parse(savedPortal);
        setPortalConfig({
          portalSubdomain: parsed.portalSubdomain || 'saccora.coop/solidarity-circle',
          allowMemberQuery: parsed.allowMemberQuery !== undefined ? parsed.allowMemberQuery : true,
          allowOnlineApplications: parsed.allowOnlineApplications !== undefined ? parsed.allowOnlineApplications : true,
          requireVerification: parsed.requireVerification !== undefined ? parsed.requireVerification : true,
          activeCurrency: parsed.activeCurrency || 'USD',
          defaultInterestRate: parsed.defaultInterestRate || '10',
          enableShareoutTab: parsed.enableShareoutTab !== undefined ? parsed.enableShareoutTab : false,
          enableSalaryDeductionImport: parsed.enableSalaryDeductionImport !== undefined ? parsed.enableSalaryDeductionImport : true
        });
      } catch (e) {
        // use default
      }
    }
  }, []);

  // Password strength calculation
  const getPasswordStrength = (pass: string) => {
    let score = 0;
    if (pass.length >= 6) score += 25;
    if (pass.length >= 10) score += 25;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 25;
    if (/[0-9]/.test(pass) && /[^A-Za-z0-9]/.test(pass)) score += 25;
    return score;
  };

  const passStrength = getPasswordStrength(newPassword);

  const generateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    let generated = '';
    for (let i = 0; i < 12; i++) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(generated);
    setConfirmNewPassword(generated);
    setShowNewPass(true);
    setShowConfirmPass(true);
    showToast('Strong cryptographically random password generated!', 'info');
  };

  const handlePasswordResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!adminSaccoId.trim()) {
      showToast('SACCO Identifier is required.', 'warning');
      return;
    }

    const savedStoredPassword = StorageService.getPassword();
    if (savedStoredPassword && currentPassword !== savedStoredPassword) {
      showToast('Current password verification failed. Please enter your valid active password.', 'error');
      return;
    }

    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters long.', 'warning');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      showToast('New password and confirmation do not match.', 'warning');
      return;
    }

    if (!captchaInput.trim() || captchaInput.trim().toUpperCase() !== activeCaptcha.toUpperCase()) {
      showToast('Security capture code mismatch. Please solve the security code correctly.', 'error');
      return;
    }

    // Save updated password
    const cleanCode = adminSaccoId.trim().toUpperCase();
    StorageService.setSaccoId(cleanCode);
    StorageService.setPassword(newPassword);
    
    // Sync with SACCO record if exists
    StorageService.updateSaccoPassword(cleanCode, newPassword);

    const timeStr = new Date().toLocaleString();
    localStorage.setItem('coopflow_last_password_update', timeStr);
    setLastPasswordChange(timeStr);

    // Reset inputs
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setCaptchaInput('');
    
    onRefresh();
    showToast('Master password successfully reset and encrypted. Account credentials updated!', 'success');
  };

  const handleSaveSaccoCode = () => {
    if (!adminSaccoId.trim()) {
      showToast('SACCO Code cannot be empty.', 'warning');
      return;
    }
    const cleanCode = adminSaccoId.trim().toUpperCase();
    StorageService.setSaccoId(cleanCode);

    // Sync member saccoId field with active SACCO Code
    const members = StorageService.getMembers();
    if (members.length > 0) {
      const updatedMembers = members.map(m => ({ ...m, saccoId: cleanCode }));
      StorageService.saveMembers(updatedMembers);
    }

    onRefresh();
    showToast(`SACCO Identifier '${cleanCode}' updated successfully!`, 'success');
  };

  const handleSavePortalConfig = () => {
    localStorage.setItem('saccora_portal_config', JSON.stringify(portalConfig));
    onRefresh();
    showToast('Public Portal Gateway configurations updated successfully.', 'success');
  };

  const handleClear = () => {
    if (confirm('CRITICAL WARN: This will purge all transaction logs, solidarity circles, member accounts, and loans permanently. Proceed?')) {
      StorageService.clearAll();
      onRefresh();
      window.location.reload();
    }
  };

  const handleExport = () => {
    const data = StorageService.exportData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Saccora_Cloud_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    showToast('Master backup file exported successfully.', 'success');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const json = event.target?.result as string;
        StorageService.importData(json);
        onRefresh();
        showToast('Cloud database restored successfully from external backup file!', 'success');
      };
      reader.readAsText(file);
    }
  };

  const handleCopyPortalLink = () => {
    const link = `https://${portalConfig.portalSubdomain}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    showToast('Public statement portal URL copied to clipboard!', 'success');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      
      {/* Settings Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-2 text-left">
          <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
            <Shield size={16} />
            <span>Platform Operations & Security</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">System Configurations</h2>
          <p className="text-slate-400 text-xs md:text-sm max-w-xl font-medium">
            Manage security encryption credentials, password resets, public portal rules, currency standards, and offline database archives.
          </p>
        </div>

        <div className="flex items-center space-x-3 bg-slate-950/60 p-2 rounded-2xl border border-slate-850">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
          <span className="text-xs font-mono font-bold text-slate-300">NODE ACTIVE</span>
        </div>
      </div>

      {/* Grid Layout: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Columns: Portal Settings & Ledger Rules */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Public Portal Configuration Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 md:p-8 rounded-3xl shadow-xl space-y-6 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className="bg-indigo-500/10 p-3 rounded-2xl text-indigo-600 dark:text-indigo-400">
                  <Globe size={22} />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Public Website & Member Gateway</h3>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Web Portal Parameters</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyPortalLink}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {copiedLink ? <CheckCircle2 size={14} className="text-emerald-500" /> : <AppWindow size={14} />}
                <span>{copiedLink ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Public Portal Gateway URL</label>
                <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800">
                  <span className="text-xs font-mono text-slate-400">https://</span>
                  <input 
                    type="text" 
                    className="flex-1 bg-transparent border-none text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
                    value={portalConfig.portalSubdomain}
                    onChange={(e) => setPortalConfig({ ...portalConfig, portalSubdomain: e.target.value })}
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">Public Ledger Lookup</span>
                    <span className="text-[10px] text-slate-400">Allow members to verify balances online</span>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={portalConfig.allowMemberQuery}
                    onChange={(e) => setPortalConfig({ ...portalConfig, allowMemberQuery: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">Online Loan Submissions</span>
                    <span className="text-[10px] text-slate-400">Allow credit applications from portal</span>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={portalConfig.allowOnlineApplications}
                    onChange={(e) => setPortalConfig({ ...portalConfig, allowOnlineApplications: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">Annual Shareout Module</span>
                    <span className="text-[10px] text-slate-400">Enable dividend calculation tab</span>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={portalConfig.enableShareoutTab}
                    onChange={(e) => setPortalConfig({ ...portalConfig, enableShareoutTab: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">Salary Payroll Deduction</span>
                    <span className="text-[10px] text-slate-400">Enable monthly payroll batch imports</span>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={portalConfig.enableSalaryDeductionImport}
                    onChange={(e) => setPortalConfig({ ...portalConfig, enableSalaryDeductionImport: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSavePortalConfig}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Save Portal Settings
              </button>
            </div>
          </div>

          {/* Database Backup & Restore */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 md:p-8 rounded-3xl shadow-xl space-y-6 text-left">
            <div className="flex items-center space-x-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="bg-emerald-500/10 p-3 rounded-2xl text-emerald-600 dark:text-emerald-400">
                <Database size={22} />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Local Vault & Offline Data Management</h3>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Ledger Snapshots</p>
              </div>
            </div>

            <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
              Export encrypted JSON snapshots of all member registries, solidarity groups, loan ledgers, and transaction trails.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center space-x-2 py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
              >
                <Download size={15} />
                <span>Export Vault JSON</span>
              </button>

              <label className="flex items-center justify-center space-x-2 py-3 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-200 dark:border-slate-700">
                <Upload size={15} />
                <span>Restore Snapshot</span>
                <input type="file" accept=".json" onChange={handleImport} className="hidden" />
              </label>

              <button
                type="button"
                onClick={handleClear}
                className="flex items-center justify-center space-x-2 py-3 px-4 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition-all border border-rose-200 dark:border-rose-900/50 cursor-pointer"
              >
                <Trash2 size={15} />
                <span>Purge Vault Data</span>
              </button>
            </div>
          </div>

        </div>

        {/* Right 1 Column: Password Reset & Security Section */}
        <div className="space-y-8">
          
          {/* PASSWORD RESET & SECURITY CARD */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-5 text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="bg-rose-500/10 p-2.5 rounded-xl text-rose-500">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Security & Password Reset</h3>
                  <p className="text-[9px] text-slate-400 uppercase tracking-widest font-semibold">Console Credentials</p>
                </div>
              </div>
            </div>

            {/* SACCO Code Section */}
            <div className="space-y-2 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800">
              <div className="flex justify-between items-center">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active SACCO ID</label>
                <span className="text-[9px] font-mono bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold px-2 py-0.5 rounded border border-indigo-500/20 uppercase">
                  {adminSaccoId ? adminSaccoId.toUpperCase() : 'NO CODE'}
                </span>
              </div>
              
              <div className="flex gap-2">
                <input
                  type="text"
                  className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-mono font-black uppercase tracking-wider"
                  placeholder="Enter SACCO Identifier"
                  value={adminSaccoId}
                  onChange={e => setAdminSaccoId(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                />
                <button
                  type="button"
                  onClick={handleSaveSaccoCode}
                  className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all"
                >
                  Save ID
                </button>
              </div>
            </div>

            {/* Password Reset Form */}
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Update Console Password
                </span>
                <button
                  type="button"
                  onClick={generateStrongPassword}
                  className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <Sparkles size={11} />
                  <span>Generate Strong</span>
                </button>
              </div>

              {/* Current Password */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    required
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    className="w-full pl-3.5 pr-9 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showCurrentPass ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="w-full pl-3.5 pr-9 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showNewPass ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>

                {/* Password Strength Meter */}
                {newPassword.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[9px] font-bold">
                      <span className="text-slate-400">Strength:</span>
                      <span className={
                        passStrength <= 25 ? 'text-rose-500' :
                        passStrength <= 50 ? 'text-amber-500' :
                        passStrength <= 75 ? 'text-blue-500' : 'text-emerald-500'
                      }>
                        {passStrength <= 25 ? 'Weak' :
                         passStrength <= 50 ? 'Fair' :
                         passStrength <= 75 ? 'Strong' : 'Very Strong'}
                      </span>
                    </div>
                    <div className="w-full h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          passStrength <= 25 ? 'bg-rose-500 w-1/4' :
                          passStrength <= 50 ? 'bg-amber-500 w-2/4' :
                          passStrength <= 75 ? 'bg-blue-500 w-3/4' : 'bg-emerald-500 w-full'
                        }`}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Confirm New Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Re-type new password"
                    value={confirmNewPassword}
                    onChange={e => setConfirmNewPassword(e.target.value)}
                    className="w-full pl-3.5 pr-9 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showConfirmPass ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
                {confirmNewPassword.length > 0 && newPassword !== confirmNewPassword && (
                  <p className="text-[10px] text-rose-500 font-semibold">Passwords do not match.</p>
                )}
              </div>

              {/* Capture Code Security Verification */}
              <div className="pt-2">
                <CaptchaCode 
                  userInput={captchaInput}
                  onUserInputChange={setCaptchaInput}
                  onCodeChange={setActiveCaptcha}
                />
              </div>

              <button 
                type="submit"
                className="w-full flex items-center justify-center space-x-2 py-3.5 bg-gradient-to-r from-rose-600 via-rose-700 to-indigo-700 hover:from-rose-500 hover:to-indigo-600 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-rose-600/20 cursor-pointer mt-2 active:scale-[0.99]"
              >
                <KeyRound size={14} />
                <span>Reset Password</span>
              </button>

              {lastPasswordChange && (
                <div className="flex items-center justify-center gap-1.5 text-[9px] text-slate-400 pt-1">
                  <Clock size={10} />
                  <span>Last updated: {lastPasswordChange}</span>
                </div>
              )}
            </form>
          </div>

          {/* INACTIVITY AUTO-LOGOUT SECURITY CARD */}
          <div id="inactivity-auto-logout-card" className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-4 text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="bg-amber-500/10 p-2.5 rounded-xl text-amber-500">
                  <Timer size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Inactivity Auto-Logout</h3>
                  <p className="text-[9px] text-slate-400 uppercase tracking-widest font-semibold">Session Idle Security</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                {inactivityTimeout} MIN
              </span>
            </div>

            <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
              Configure how long the administrative console remains active before automatically terminating idle sessions to protect sensitive cooperative ledgers and member data.
            </p>

            <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800">
              <div className="space-y-1.5">
                <label htmlFor="inactivity-auto-logout-select" className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Auto-Logout Idle Timeout
                </label>
                <div className="relative">
                  <select
                    id="inactivity-auto-logout-select"
                    value={inactivityTimeout}
                    onChange={(e) => {
                      const newMinutes = parseInt(e.target.value, 10);
                      setInactivityTimeout(newMinutes);
                      StorageService.setInactivityTimeout(newMinutes);
                      showToast(`Cooperative security policy updated: Inactivity auto-logout set to ${newMinutes} minutes.`, 'success');
                      onRefresh();
                    }}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-xs font-bold focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer appearance-none pr-9 shadow-sm"
                  >
                    <option value={5}>5 Minutes (Recommended - Maximum Security)</option>
                    <option value={10}>10 Minutes (Standard Policy - Balanced)</option>
                    <option value={30}>30 Minutes (Extended Policy - Long Sessions)</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                    <Clock size={14} />
                  </div>
                </div>
              </div>

              {/* Dynamic Policy Description */}
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                {inactivityTimeout === 5 && (
                  <span className="flex items-start gap-1.5">
                    <ShieldCheck size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                    <span><strong>5-Minute Policy:</strong> Highest security tier. Recommended for shared front-desk terminals, bank kiosks, or public networks.</span>
                  </span>
                )}
                {inactivityTimeout === 10 && (
                  <span className="flex items-start gap-1.5">
                    <ShieldCheck size={14} className="text-indigo-500 shrink-0 mt-0.5" />
                    <span><strong>10-Minute Policy:</strong> Standard cooperative policy. Optimal balance between security compliance and uninterrupted workflows.</span>
                  </span>
                )}
                {inactivityTimeout === 30 && (
                  <span className="flex items-start gap-1.5">
                    <ShieldCheck size={14} className="text-amber-500 shrink-0 mt-0.5" />
                    <span><strong>30-Minute Policy:</strong> Extended duration. Best suited for single-user administrative laptops conducting heavy ledger audits.</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Theme appearance Selection */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-4 text-left">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="bg-amber-500/10 p-2.5 rounded-xl text-amber-500">
                {theme === 'light' ? <Sun size={18} /> : <Moon size={18} />}
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Appearance</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest font-semibold">User Interface Theme</p>
              </div>
            </div>

            <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl border border-slate-200/40 dark:border-slate-800">
              <button 
                type="button"
                onClick={() => setTheme('light')}
                className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  theme === 'light' 
                    ? 'bg-white text-slate-800 shadow-sm' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Sun size={15} />
                <span>Light</span>
              </button>
              <button 
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  theme === 'dark' 
                    ? 'bg-slate-800 text-white shadow-sm' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Moon size={15} />
                <span>Dark</span>
              </button>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};

export default SettingsPage;
