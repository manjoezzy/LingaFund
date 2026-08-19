import React from 'react';
import { Download, Printer, ShieldCheck, Phone, Key, Building2, UserCheck, Sparkles, CreditCard } from 'lucide-react';
import { Member, MemberPosition } from '../types';
import { StorageService } from '../services/storage';
import { PDFGeneratorService } from '../services/pdfGenerator';
import { LingaFundLogo } from './Layout';

interface MemberBusinessCardProps {
  member: Member;
  className?: string;
  showActions?: boolean;
}

export const MemberBusinessCard: React.FC<MemberBusinessCardProps> = ({ 
  member, 
  className = '',
  showActions = true 
}) => {
  const saccoName = StorageService.getSaccoName();
  const saccoCode = StorageService.getSaccoCode();

  const handleExportPDF = (e: React.MouseEvent) => {
    e.stopPropagation();
    PDFGeneratorService.exportSingleMemberBusinessCardPDF(member);
  };

  const handlePrint = (e: React.MouseEvent) => {
    e.stopPropagation();
    PDFGeneratorService.exportSingleMemberBusinessCardPDF(member);
  };

  const getPositionTitle = (pos?: MemberPosition) => {
    switch (pos) {
      case MemberPosition.CHAIR: return 'Chairperson / Admin';
      case MemberPosition.TREASURER: return 'Treasurer';
      case MemberPosition.SECRETARY: return 'Secretary';
      case MemberPosition.AUDITOR: return 'Auditor';
      default: return 'Active Member';
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Physical Business Card Container */}
      <div className="relative w-full max-w-[360px] h-[210px] mx-auto bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-xl overflow-hidden flex flex-col justify-between select-none group transition-all hover:shadow-2xl hover:border-indigo-500/50">
        
        {/* Decorative Watermark Grid */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:12px_12px] pointer-events-none"></div>

        {/* Top Header Branding Banner */}
        <div className="relative bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white p-3 border-b-2 border-emerald-500 flex justify-between items-center shrink-0">
          <div className="flex items-center space-x-2 overflow-hidden">
            <div className="truncate">
              <div className="flex items-center space-x-1.5">
                <h4 className="text-[11px] font-black tracking-tight text-white uppercase truncate" title={saccoName}>
                  {saccoName}
                </h4>
                <LingaFundLogo size={18} />
              </div>
              <div className="flex items-center space-x-1.5 text-[9px] font-mono text-emerald-400 font-bold">
                <Building2 size={10} className="shrink-0" />
                <span>SACCO NO: {saccoCode}</span>
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
              ID CARD
            </span>
          </div>
        </div>

        {/* Card Body - Member Details */}
        <div className="p-3.5 space-y-2 relative flex-1 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Member Full Name
                </p>
                <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                  {member.name}
                </h3>
              </div>

              {/* Status & Position Badge */}
              <div className="text-right space-y-1">
                <span className={`inline-block px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border ${
                  member.status === 'ACTIVE'
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                }`}>
                  {member.status || 'ACTIVE'}
                </span>
              </div>
            </div>

            <div className="mt-1">
              <span className="inline-flex items-center space-x-1 text-[9px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-200/60 dark:border-indigo-900/40">
                <UserCheck size={10} />
                <span>{getPositionTitle(member.position)}</span>
              </span>
            </div>
          </div>

          {/* Details Table & Micro QR graphic */}
          <div className="grid grid-cols-3 gap-2 items-end pt-1">
            <div className="col-span-2 space-y-1">
              <div className="flex items-center space-x-1.5 text-[10px]">
                <span className="text-slate-400 dark:text-slate-500 font-bold text-[9px] uppercase">Member No:</span>
                <span className="font-mono font-black text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-slate-700">
                  {member.memberId}
                </span>
              </div>

              <div className="flex items-center space-x-1.5 text-[10px]">
                <Phone size={11} className="text-slate-400 shrink-0" />
                <span className="font-bold text-slate-700 dark:text-slate-300 truncate">
                  {member.phone || 'N/A'}
                </span>
              </div>

              {member.loginCode && (
                <div className="flex items-center space-x-1.5 text-[10px]">
                  <Key size={11} className="text-indigo-500 shrink-0" />
                  <span className="font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                    PIN: {member.loginCode}
                  </span>
                </div>
              )}
            </div>

            {/* Micro Security QR Matrix Simulation Box */}
            <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-3 gap-0.5 w-6 h-6 p-0.5 bg-slate-900 rounded">
                <div className="bg-emerald-400 rounded-sm"></div>
                <div className="bg-slate-900"></div>
                <div className="bg-emerald-400 rounded-sm"></div>
                <div className="bg-slate-900"></div>
                <div className="bg-indigo-400 rounded-sm"></div>
                <div className="bg-slate-900"></div>
                <div className="bg-emerald-400 rounded-sm"></div>
                <div className="bg-slate-900"></div>
                <div className="bg-white rounded-sm"></div>
              </div>
              <span className="text-[7px] font-mono font-bold text-slate-400 uppercase tracking-tight mt-1">
                VERIFIED ID
              </span>
            </div>
          </div>
        </div>

        {/* Card Footer Security Line */}
        <div className="bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 border-t border-slate-200 dark:border-slate-700/80 flex justify-between items-center text-[8px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center space-x-1">
            <ShieldCheck size={10} className="text-emerald-500" />
            <span className="uppercase tracking-wider">Official Cooperative ID Credential</span>
          </div>
          <span className="font-mono text-[8px] text-slate-400">LINGAFUND SECURE</span>
        </div>
      </div>

      {/* Action Buttons under the card preview */}
      {showActions && (
        <div className="flex items-center justify-center space-x-2 pt-1">
          <button
            type="button"
            onClick={handleExportPDF}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow flex items-center space-x-1.5 active:scale-95"
            title="Download individual business card as PDF"
          >
            <Download size={13} />
            <span>Export Card PDF</span>
          </button>
        </div>
      )}
    </div>
  );
};
