
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  Users, 
  Wallet, 
  HandCoins, 
  History, 
  Settings, 
  Menu, 
  X,
  Lock,
  PiggyBank,
  BrainCircuit,
  UsersRound,
  Globe,
  Smartphone,
  MessageSquare,
  Coins,
  TrendingUp,
  Shield,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
  BookOpen,
  Search,
  Phone,
  UserCheck,
  UserX,
  AlertTriangle,
  UserPlus,
  Command,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { StorageService } from '../services/storage';
import { Member, MemberStatus, MemberPosition } from '../types';

interface SidebarItemProps {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
  locked?: boolean;
  badge?: number | string;
}

export const LingaFundLogo: React.FC<{ size?: number; className?: string }> = ({ size = 26, className = "" }) => (
  <svg 
    className={`inline-block shrink-0 ${className}`} 
    width={size} 
    height={size} 
    viewBox="0 0 120 120" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      {/* Dynamic multi-stop gradient for artistic ribbon 'L' */}
      <linearGradient id="artLfGradL" x1="10%" y1="10%" x2="90%" y2="90%">
        <stop offset="0%" stopColor="#818CF8" />
        <stop offset="45%" stopColor="#4F46E5" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>

      {/* Dynamic gradient for artistic ribbon 'F' */}
      <linearGradient id="artLfGradF" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#059669" />
        <stop offset="50%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#34D399" />
      </linearGradient>

      {/* Gold luminous bridge highlight */}
      <linearGradient id="artLfGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>

      {/* Radial soft background backdrop */}
      <linearGradient id="artLfBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1E1B4B" />
        <stop offset="50%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#022C22" />
      </linearGradient>

      {/* Soft dimensional shadow */}
      <filter id="artLfShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.4" />
      </filter>

      {/* Core glow */}
      <filter id="artLfGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.5" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>

    {/* Outer Artistic Rounded Shield Base */}
    <rect 
      x="8" y="8" width="104" height="104" rx="28" 
      fill="url(#artLfBg)" 
      stroke="url(#artLfGradL)" 
      strokeWidth="2.5"
      filter="url(#artLfShadow)"
    />

    {/* Geometric Precision Orbit Ring */}
    <circle cx="60" cy="60" r="44" stroke="#818CF8" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="4 4" />

    {/* Ambient Light Refraction Arc */}
    <path 
      d="M20 34 C 40 18, 80 18, 100 34" 
      stroke="#FFFFFF" 
      strokeOpacity="0.4" 
      strokeWidth="2" 
      strokeLinecap="round" 
    />

    {/* === ARTISTIC LETTER 'L' RIBBON === */}
    <path 
      d="M32 26 C32 23.8 33.8 22 36 22 H40 C42.2 22 44 23.8 44 26 V66 C44 71.5 48.5 76 54 76 H76 C78.2 76 80 77.8 80 80 C80 82.2 78.2 84 76 84 H52 C41 84 32 75 32 64 V26 Z" 
      fill="url(#artLfGradL)" 
    />
    <path 
      d="M36 26 V64 C36 72.8 43.2 80 52 80 H76 C77.1 80 78 80.9 78 82 C78 83.1 77.1 84 76 84 H52 C41 84 32 75 32 64 V26 C32 24.9 32.9 24 34 24 C35.1 24 36 24.9 36 26 Z" 
      fill="#FFFFFF" 
      fillOpacity="0.3" 
    />

    {/* === ARTISTIC LETTER 'F' RIBBON === */}
    <path 
      d="M54 24 C54 21.8 55.8 20 58 20 H92 C94.2 20 96 21.8 96 24 C96 26.2 94.2 28 92 28 H66 C63.8 28 62 29.8 62 32 V44 H86 C88.2 44 90 45.8 90 48 C90 50.2 88.2 52 86 52 H62 V70 C62 72.2 60.2 74 58 74 C55.8 74 54 72.2 54 70 V24 Z" 
      fill="url(#artLfGradF)" 
      filter="url(#artLfShadow)"
    />

    {/* Diagonal Synergy Bridge */}
    <path 
      d="M44 48 C 50 40, 68 36, 88 28" 
      stroke="url(#artLfGold)" 
      strokeWidth="2.5" 
      strokeLinecap="round" 
      strokeOpacity="0.9" 
    />

    {/* Luminous Core Nodes */}
    <circle cx="92" cy="24" r="3.5" fill="#6EE7B7" filter="url(#artLfGlow)" />
    <circle cx="86" cy="48" r="3" fill="#A7F3D0" />
    <circle cx="76" cy="80" r="3.5" fill="#38BDF8" filter="url(#artLfGlow)" />
    <circle cx="58" cy="48" r="4" fill="#FBBF24" filter="url(#artLfGlow)" />
  </svg>
);

export const LingaFundBrand: React.FC<{
  size?: number;
  subtitle?: string;
  className?: string;
  theme?: 'light' | 'dark' | 'auto';
  showBadge?: boolean;
}> = ({ size = 26, subtitle = "Digital Cooperative", className = "", showBadge = true }) => (
  <div className={`flex flex-col justify-center ${className}`}>
    <div className="flex items-center space-x-2">
      <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
        LingaFund
      </span>
      {showBadge && <LingaFundLogo size={size} />}
    </div>
    {subtitle && (
      <p className="text-[10px] text-indigo-500 dark:text-indigo-400 font-extrabold uppercase tracking-widest leading-tight mt-1">
        {subtitle}
      </p>
    )}
  </div>
);

export const SaccoraLogo = LingaFundLogo;

const SidebarItem: React.FC<SidebarItemProps> = ({ icon: Icon, label, active, onClick, locked, badge }) => (
  <button
    onClick={onClick}
    disabled={locked}
    className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-all duration-150 ${
      active 
        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15 font-semibold' 
        : locked
        ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed hover:bg-slate-100/30 dark:hover:bg-slate-900/30'
        : 'text-slate-600 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 hover:text-indigo-600 dark:hover:text-indigo-400'
    }`}
  >
    <div className="flex items-center space-x-3">
      <Icon size={18} className={locked ? 'opacity-40' : ''} />
      <span className={`font-medium text-xs ${locked ? 'opacity-60 text-slate-400 dark:text-slate-600' : ''}`}>{label}</span>
    </div>
    <div className="flex items-center space-x-1.5 ml-auto">
      {badge !== undefined && Number(badge) > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
          active 
            ? 'bg-white text-indigo-700' 
            : 'bg-rose-500 text-white shadow-sm'
        }`}>
          {badge}
        </span>
      )}
      {locked && (
        <Lock size={12} className="text-slate-400 dark:text-slate-600" />
      )}
    </div>
  </button>
);

// Global Search Bar Component
const GlobalSearchBar: React.FC<{
  setActiveTab: (tab: string) => void;
}> = ({ setActiveTab }) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'OFFICER' | 'DEFAULTING'>('ALL');
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Dynamic Members fetch from Storage
  const allMembers: Member[] = useMemo(() => {
    return StorageService.getMembers();
  }, [isOpen, query]);

  // Keyboard shortcut (Cmd+K / Ctrl+K / Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside to close popover
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter members by query and category filter
  const filteredMembers = useMemo(() => {
    const q = query.toLowerCase().trim();
    return allMembers.filter(m => {
      const matchesText = !q || (
        m.name.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        (m.saccoId && m.saccoId.toLowerCase().includes(q)) ||
        (m.position && m.position.toLowerCase().includes(q))
      );

      const matchesStatus = 
        statusFilter === 'ALL' ? true :
        statusFilter === 'ACTIVE' ? m.status === MemberStatus.ACTIVE :
        statusFilter === 'DEFAULTING' ? m.status === MemberStatus.DEFAULTING :
        statusFilter === 'OFFICER' ? (m.position && m.position !== MemberPosition.MEMBER) : true;

      return matchesText && matchesStatus;
    });
  }, [allMembers, query, statusFilter]);

  const activeCount = useMemo(() => allMembers.filter(m => m.status === MemberStatus.ACTIVE).length, [allMembers]);
  const defaultingCount = useMemo(() => allMembers.filter(m => m.status === MemberStatus.DEFAULTING).length, [allMembers]);
  const officerCount = useMemo(() => allMembers.filter(m => m.position && m.position !== MemberPosition.MEMBER).length, [allMembers]);
  const totalSavings = useMemo(() => allMembers.reduce((acc, m) => acc + (m.totalSavings || 0), 0), [allMembers]);

  const handleSelectMember = (member: Member, targetTab: string = 'members') => {
    setActiveTab(targetTab);
    setIsOpen(false);
    setQuery('');
    
    // Dispatch custom select event to MemberManager
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('saccora:select-member', { 
        detail: { memberId: member.id, member } 
      }));
    }, 50);
  };

  const handleOpenEnrollment = () => {
    setActiveTab('members');
    setIsOpen(false);
    setQuery('');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('saccora:select-member', { 
        detail: { action: 'open_enrollment' } 
      }));
    }, 50);
  };

  return (
    <div ref={searchContainerRef} className="relative w-full z-30">
      {/* Search Input Field */}
      <div className={`relative flex items-center transition-all duration-200 rounded-2xl border ${
        isOpen 
          ? 'bg-white dark:bg-slate-900 border-indigo-500 ring-2 ring-indigo-500/20 shadow-xl' 
          : 'bg-white/90 dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-700'
      }`}>
        <div className="pl-4 text-indigo-500 shrink-0">
          <Search size={18} />
        </div>

        <input 
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Global member search (e.g. Name, ID like CF20261029, Phone, Role)..."
          className="w-full pl-3 pr-10 py-3 bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none"
        />

        {query ? (
          <button 
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="pr-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            title="Clear search"
          >
            <X size={16} />
          </button>
        ) : (
          <div className="pr-4 flex items-center space-x-1 pointer-events-none">
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-1 text-[10px] font-mono font-black text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md">
              <Command size={10} /> K
            </kbd>
          </div>
        )}
      </div>

      {/* Instant Search Results Dropdown Popover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 right-0 mt-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-50 divide-y divide-slate-100 dark:divide-slate-800/80"
          >
            {/* Filter Tabs Header */}
            <div className="p-2.5 bg-slate-50/80 dark:bg-slate-950/80 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-1 overflow-x-auto text-[10px]">
                <button
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg font-black transition-all ${
                    statusFilter === 'ALL'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  All ({allMembers.length})
                </button>
                <button
                  onClick={() => setStatusFilter('ACTIVE')}
                  className={`px-2.5 py-1 rounded-lg font-black transition-all ${
                    statusFilter === 'ACTIVE'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Active ({activeCount})
                </button>
                <button
                  onClick={() => setStatusFilter('OFFICER')}
                  className={`px-2.5 py-1 rounded-lg font-black transition-all ${
                    statusFilter === 'OFFICER'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Officers ({officerCount})
                </button>
                {defaultingCount > 0 && (
                  <button
                    onClick={() => setStatusFilter('DEFAULTING')}
                    className={`px-2.5 py-1 rounded-lg font-black transition-all ${
                      statusFilter === 'DEFAULTING'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-rose-500 hover:text-rose-700 dark:hover:text-rose-300'
                    }`}
                  >
                    At Risk ({defaultingCount})
                  </button>
                )}
              </div>

              <span className="text-[10px] font-mono font-bold text-slate-400 pr-2 hidden sm:inline">
                {filteredMembers.length} result{filteredMembers.length === 1 ? '' : 's'}
              </span>
            </div>

            {/* Results List */}
            <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
              {filteredMembers.length > 0 ? (
                filteredMembers.map((member) => (
                  <div
                    key={member.id}
                    onClick={() => handleSelectMember(member, 'members')}
                    className="p-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-all cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      {/* Avatar Circle */}
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                        {member.name.charAt(0).toUpperCase()}
                      </div>

                      {/* Member Identifiers */}
                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {member.name}
                          </p>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200/60 dark:border-slate-700">
                            {member.memberId}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1 font-mono">
                            <Phone size={10} className="text-slate-400" />
                            {member.phone}
                          </span>

                          {member.position && member.position !== MemberPosition.MEMBER && (
                            <span className={`font-black uppercase tracking-wider px-1.5 py-0.5 rounded text-[9px] border ${
                              member.position === MemberPosition.CHAIR ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' :
                              member.position === MemberPosition.TREASURER ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' :
                              member.position === MemberPosition.SECRETARY ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' :
                              'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20'
                            }`}>
                              {member.position}
                            </span>
                          )}

                          <span className={`font-bold px-1.5 py-0.5 rounded text-[9px] border ${
                            member.status === MemberStatus.ACTIVE ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' :
                            member.status === MemberStatus.DEFAULTING ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' :
                            'bg-slate-100 text-slate-500 border-slate-200'
                          }`}>
                            {member.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Snapshot & Quick Buttons */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                      <div className="text-left sm:text-right font-mono">
                        <div className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                          ${(member.totalSavings || 0).toLocaleString()} <span className="text-[9px] font-normal text-slate-400">saved</span>
                        </div>
                        {member.outstandingBalance > 0 && (
                          <div className="text-[10px] font-bold text-rose-500">
                            ${member.outstandingBalance.toLocaleString()} <span className="text-[9px] font-normal text-slate-400">due</span>
                          </div>
                        )}
                      </div>

                      {/* Action Links */}
                      <div className="flex items-center space-x-1 opacity-90 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectMember(member, 'members');
                          }}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-extrabold rounded-lg transition-all shadow-sm flex items-center gap-1"
                          title="View Ledger & Profile"
                        >
                          <span>Profile</span>
                          <ChevronRight size={12} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectMember(member, 'savings');
                          }}
                          className="p-1.5 bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-600 dark:text-slate-300 hover:text-emerald-500 rounded-lg transition-all border border-slate-200 dark:border-slate-700"
                          title="View Savings Ledger"
                        >
                          <Wallet size={12} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectMember(member, 'loans');
                          }}
                          className="p-1.5 bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/40 text-slate-600 dark:text-slate-300 hover:text-blue-500 rounded-lg transition-all border border-slate-200 dark:border-slate-700"
                          title="View Loans"
                        >
                          <HandCoins size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                /* No Results Box */
                <div className="py-8 px-4 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                    <Users size={20} />
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-slate-800 dark:text-slate-200">
                      No members found matching &quot;{query}&quot;
                    </h5>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Check spelling or try searching by member ID or telephone number.
                    </p>
                  </div>
                  <button
                    onClick={handleOpenEnrollment}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95"
                  >
                    <UserPlus size={14} />
                    <span>Register &quot;{query || 'New Member'}&quot;</span>
                  </button>
                </div>
              )}
            </div>

            {/* Quick Footer Stats Bar */}
            <div className="p-2.5 bg-slate-50 dark:bg-slate-950/90 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-mono">
              <span className="flex items-center gap-1">
                <Sparkles size={11} className="text-indigo-500" />
                Press <kbd className="px-1 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-bold text-slate-700 dark:text-slate-300">Esc</kbd> to exit
              </span>
              <span>
                Savings Pool: <strong className="text-emerald-500 font-bold">${totalSavings.toLocaleString()}</strong>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onGoToWebsite?: () => void;
  isShareoutEnabled?: boolean;
  userRole?: string;
  userName?: string;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab, onGoToWebsite, isShareoutEnabled = false, userRole, userName }) => {
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  const isItemAllowed = (itemId: string, role?: string) => {
    if (!role) return true;
    if (role === 'CHAIR') return true;
    
    if (role === 'TREASURER') {
      return ['dashboard', 'savings', 'loans', 'reports', 'financial-area', 'shareout', 'forecast', 'transactions', 'settings'].includes(itemId);
    }
    
    if (role === 'SECRETARY') {
      return ['dashboard', 'members', 'groups', 'sms-page', 'forecast', 'settings'].includes(itemId);
    }
    
    if (role === 'AUDITOR') {
      return ['dashboard', 'reports', 'forecast', 'transactions'].includes(itemId);
    }
    
    return true;
  };

  const pendingTransfersCount = useMemo(() => {
    try {
      const transfers = StorageService.getDisbursementTransfers();
      return transfers.filter(t => t.status === 'AWAITING_ADMIN_APPROVAL').length;
    } catch {
      return 0;
    }
  }, [activeTab]);

  const pendingLoanAppsCount = useMemo(() => {
    try {
      const apps = StorageService.getApplications();
      return apps.filter(a => a.status === 'PENDING').length;
    } catch {
      return 0;
    }
  }, [activeTab]);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'groups', label: 'Solidarity Groups', icon: UsersRound },
    { id: 'savings', label: 'Savings', icon: Wallet },
    { id: 'loans', label: 'Loans', icon: HandCoins, badge: pendingLoanAppsCount },
    { id: 'reports', label: 'Reports & Importers', icon: TrendingUp },
    { id: 'financial-area', label: 'Financial Area', icon: Smartphone, badge: pendingTransfersCount },
    { id: 'sms-page', label: 'SMS Notifications', icon: MessageSquare },
    ...(isShareoutEnabled ? [{ id: 'shareout', label: 'Cycle Shareout', icon: Coins }] : []),
    { id: 'forecast', label: 'AI Forecast', icon: BrainCircuit },
    { id: 'roles', label: 'Executive Roles', icon: Shield },
    { id: 'transactions', label: 'Transactions', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ].map(item => ({
    ...item,
    locked: !isItemAllowed(item.id, userRole)
  }));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col md:flex-row text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-x-hidden w-full max-w-full">
      {/* Mobile Header */}
      <header className="md:hidden bg-indigo-900 text-white px-4 py-3.5 flex justify-between items-center sticky top-0 z-40 shadow-md">
        <div className="flex items-center space-x-2">
          <span className="text-xl font-black tracking-tight">LingaFund</span>
          <LingaFundLogo size={24} />
        </div>
        <div className="flex items-center space-x-2">
          {onGoToWebsite && (
            <button 
              onClick={onGoToWebsite}
              className="px-2.5 py-1.5 bg-indigo-800 hover:bg-indigo-700 text-white font-bold rounded-lg text-[10px] uppercase tracking-wider flex items-center space-x-1 transition-colors"
            >
              <Globe size={11} />
              <span>Portal</span>
            </button>
          )}
          <button 
            onClick={() => setSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-indigo-800 text-white transition-colors"
            aria-label="Toggle navigation menu"
          >
            {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </header>

      {/* Sidebar / Drawer */}
      <aside className={`
        fixed inset-y-0 left-0 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} 
        md:relative md:translate-x-0 transition-transform duration-200 ease-in-out
        w-72 sm:w-64 max-w-[85vw] bg-slate-50 dark:bg-slate-900 border-r border-slate-200/60 dark:border-slate-800/80 p-4 z-50 md:z-30 shadow-2xl md:shadow-none flex flex-col h-full overflow-y-auto
      `}>
        {/* Mobile Sidebar Close Header */}
        <div className="flex md:hidden items-center justify-between pb-3 mb-2 border-b border-slate-200/60 dark:border-slate-800 shrink-0">
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="text-base font-black text-slate-800 dark:text-slate-100">LingaFund Vault</span>
              <LingaFundLogo size={20} />
            </div>
            <p className="text-[9px] text-indigo-500 font-bold uppercase tracking-widest mt-0.5">Cooperative Console</p>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        {/* Desktop Brand Header */}
        <div className="hidden md:flex items-center mb-5 px-2 shrink-0">
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">LingaFund</h1>
              <LingaFundLogo size={26} />
            </div>
            <p className="text-[10px] text-indigo-500 font-extrabold uppercase tracking-widest mt-1">Digital Cooperative</p>
          </div>
        </div>

        {onGoToWebsite && (
          <div className="px-1 mb-4 shrink-0">
            <button 
              onClick={onGoToWebsite}
              className="w-full flex items-center justify-center space-x-2 px-3.5 py-2 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white font-extrabold rounded-xl text-[10px] uppercase tracking-wider transition-all shadow-md hover:scale-[1.02]"
            >
              <Globe size={12} className="text-indigo-400" />
              <span>Go to Public Portal</span>
            </button>
          </div>
        )}

        {/* Dynamic Sidebar Items */}
        <nav className="space-y-1 flex-1">
          <AnimatePresence mode="popLayout">
            {navItems.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
              >
                <SidebarItem
                  icon={item.icon}
                  label={item.label}
                  active={activeTab === item.id}
                  locked={item.locked}
                  badge={item.badge}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </nav>

        <div className="mt-8 pt-4 pb-2 shrink-0">
          {userName && (
            <div className="mb-4 px-3 py-2.5 bg-indigo-50/50 dark:bg-slate-800/40 rounded-xl border border-indigo-500/5 dark:border-slate-800 flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 truncate">{userName}</p>
                <p className="text-[9px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider truncate">
                  {userRole === 'CHAIR' ? 'Chair / Admin' :
                   userRole === 'TREASURER' ? 'Treasurer' :
                   userRole === 'SECRETARY' ? 'Secretary' :
                   userRole === 'AUDITOR' ? 'Auditor' : 'Executive Officer'}
                </p>
              </div>
            </div>
          )}

          <div className="p-4 bg-gradient-to-br from-indigo-50/50 to-indigo-100/10 dark:from-indigo-950/20 dark:to-slate-800/20 rounded-2xl border border-indigo-100/30 dark:border-indigo-900/30">
            <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-400 mb-1">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs font-bold uppercase tracking-wider">Status: Active</span>
              </div>
              <span className="text-[9px] font-black px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded-md border border-indigo-200 dark:border-indigo-800">Vault Protected</span>
            </div>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight mt-1">Console auto-logs out during prolonged inactivity for cooperative security.</p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6 lg:p-8 relative min-w-0 w-full">
        {/* Artistic background watermark */}
        <div className="absolute right-0 bottom-0 overflow-hidden pointer-events-none select-none opacity-[0.02] dark:opacity-[0.03] transition-opacity duration-300">
          <SaccoraLogo size={460} />
        </div>

        <div className="max-w-[1800px] w-full mx-auto relative z-10 space-y-6">
          {/* Global Search Header */}
          <div className="w-full">
            <GlobalSearchBar setActiveTab={setActiveTab} />
          </div>

          {/* Render Active Page Content with a smooth Fade Transition */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default Layout;

