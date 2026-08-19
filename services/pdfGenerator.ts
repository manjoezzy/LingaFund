import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Member, Loan, TransactionRecord, LoanStatus, MemberStatus } from '../types';
import { StorageService } from './storage';
import { FinanceEngine } from './finance';

interface HeaderOptions {
  title: string;
  subtitle: string;
  docRef?: string;
  saccoName?: string;
  classification?: string;
}

export class PDFGeneratorService {
  /**
   * Helper: Draws a premium fintech header banner with branding, doc metadata, and accents
   */
  private static drawHeader(doc: jsPDF, options: HeaderOptions): number {
    const pageWidth = doc.internal.pageSize.getWidth();
    const saccoTitle = options.saccoName || StorageService.getSaccoName() || 'LINGAFUND COOPERATIVE SACCO';
    const docRef = options.docRef || `REFSAC${Math.floor(100000 + Math.random() * 900000)}`;
    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    // Top Dark Indigo Banner Background
    doc.setFillColor(15, 23, 42); // #0f172a Deep Navy
    doc.rect(0, 0, pageWidth, 38, 'F');

    // Accent Stripe
    doc.setFillColor(99, 102, 241); // #6366f1 Indigo Accent
    doc.rect(0, 38, pageWidth, 2.5, 'F');

    // Brand Logo / Monogram Box
    doc.setFillColor(30, 27, 75); // #1e1b4b
    doc.roundedRect(12, 7, 24, 24, 3, 3, 'F');
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.5);
    doc.roundedRect(12, 7, 24, 24, 3, 3, 'S');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('L', 21, 23);

    // Left Header Text Area (Max width to prevent overlap with Right Doc Metadata)
    const maxLeftWidth = pageWidth - 110;

    // Institution Name & Tagline
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text(saccoTitle.toUpperCase(), 42, 14, { maxWidth: maxLeftWidth });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // #94a3b8
    doc.text(options.subtitle.toUpperCase(), 42, 21, { maxWidth: maxLeftWidth });

    doc.setFontSize(6.5);
    doc.setTextColor(16, 185, 129); // #10b981 Emerald
    doc.text(`VERIFIED COOPERATIVE AUDIT • ${options.classification || 'CONFIDENTIAL'}`, 42, 27, { maxWidth: maxLeftWidth });

    // Document Metadata Block (Top Right)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(options.title.toUpperCase(), pageWidth - 12, 13, { align: 'right', maxWidth: 85 });

    doc.setFont('courier', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(docRef, pageWidth - 12, 19, { align: 'right' });
    doc.text(`Issued: ${formattedDate}`, pageWidth - 12, 25, { align: 'right' });

    return 46; // Returns starting Y position for content
  }

  /**
   * Helper: Attaches organized running headers and footers to all document pages
   */
  private static addFootersAndPageNumbers(doc: jsPDF, classification = 'OFFICIAL AUDIT REPORT') {
    const totalPages = (doc as any).internal.getNumberOfPages();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);

      // Top line for pages > 1
      if (i > 1) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(12, 10, pageWidth - 12, 10);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text('LINGAFUND FINANCIAL MANAGEMENT SYSTEM', 12, 8);
        doc.text(classification, pageWidth - 12, 8, { align: 'right' });
      }

      // Footer Divider
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.4);
      doc.line(12, pageHeight - 14, pageWidth - 12, pageHeight - 14);

      // Footer Text
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text('LingaFund Cooperative System • Automated Audit Ledger • Immutable Record', 12, pageHeight - 8);

      doc.setFont('helvetica', 'bold');
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - 12, pageHeight - 8, { align: 'right' });
    }
  }

  /**
   * Helper: Draws key metric summary cards with strict boundaries & multi-line text wrapping to prevent overflows
   */
  private static drawSummaryCards(
    doc: jsPDF, 
    startY: number, 
    cards: Array<{ label: string; value: string; color?: [number, number, number]; subtext?: string }>
  ): number {
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 12;
    const availableWidth = pageWidth - (margin * 2);
    const gap = 4;
    const cardWidth = (availableWidth - (gap * (cards.length - 1))) / cards.length;
    const cardHeight = 22; // Height adjusted to comfortably fit wrapped labels

    cards.forEach((card, index) => {
      const x = margin + index * (cardWidth + gap);

      // Card Box Background
      doc.setFillColor(248, 250, 252); // #f8fafc
      doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'F');

      // Border
      doc.setDrawColor(226, 232, 240); // #e2e8f0
      doc.setLineWidth(0.3);
      doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'S');

      // Accent Left Bar
      const accentColor = card.color || [99, 102, 241];
      doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
      doc.rect(x, startY, 1.5, cardHeight, 'F');

      // Label with wrapping
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(100, 116, 139);
      const textWidth = cardWidth - 6;
      doc.text(card.label.toUpperCase(), x + 3.5, startY + 4.5, { maxWidth: textWidth });

      // Value with wrapping / sizing
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(card.value.length > 18 ? 7.5 : 8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(card.value, x + 3.5, startY + 13, { maxWidth: textWidth });

      // Subtext with wrapping
      if (card.subtext) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(148, 163, 184);
        doc.text(card.subtext, x + 3.5, startY + 18.5, { maxWidth: textWidth });
      }
    });

    return startY + cardHeight + 6;
  }

  /**
   * 1. Export Members General Financial Audit Ledger PDF
   */
  public static exportMembersLedgerPDF(
    members: Member[],
    loans: Loan[],
    currencySymbol: string,
    saccoName?: string,
    transactions: TransactionRecord[] = []
  ) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let currentY = this.drawHeader(doc, {
      title: 'General Members Financial Ledger',
      subtitle: 'Complete Membership Audit & Equity Directory',
      saccoName,
      classification: 'AUDIT VERIFIED'
    });

    const totalSavings = members.reduce((sum, m) => sum + (m.totalSavings || 0), 0);
    const totalLoans = members.reduce((sum, m) => sum + (m.outstandingBalance || 0), 0);
    const activeCount = members.filter(m => m.status === MemberStatus.ACTIVE).length;
    const defaultingCount = members.filter(m => m.status === MemberStatus.DEFAULTING).length;

    // Summary Cards
    currentY = this.drawSummaryCards(doc, currentY, [
      { 
        label: 'Total Registered Members', 
        value: `${members.length}`, 
        subtext: `${activeCount} Active • ${defaultingCount} Defaulting`,
        color: [99, 102, 241]
      },
      { 
        label: 'Cumulative Savings Pool', 
        value: `${currencySymbol} ${totalSavings.toLocaleString()}`, 
        subtext: `Avg ${currencySymbol} ${members.length > 0 ? Math.round(totalSavings / members.length).toLocaleString() : 0} / member`,
        color: [16, 185, 129]
      },
      { 
        label: 'Outstanding Loan Assets', 
        value: `${currencySymbol} ${totalLoans.toLocaleString()}`, 
        subtext: 'Receivable capital',
        color: [245, 158, 11]
      },
      { 
        label: 'Group Net Valuation', 
        value: `${currencySymbol} ${(totalSavings + totalLoans).toLocaleString()}`, 
        subtext: 'Combined wealth portfolio',
        color: [14, 165, 233]
      }
    ]);

    // Table Data
    const tableData = members.map((m, idx) => {
      const memberLoans = loans.filter(l => l.memberId === m.id);
      const interestEarned = FinanceEngine.calculateMemberInterestEarned(m, members, loans, transactions);
      const interestPaidOnLoans = memberLoans.reduce((sum, l) => {
        const interest = (l.totalPayable || 0) - (l.principal || 0);
        return sum + (l.status === LoanStatus.PAID ? interest : ((l.paidAmount || 0) / (l.totalPayable || 1)) * interest);
      }, 0);

      return [
        (idx + 1).toString(),
        m.name,
        m.memberId || `MB-${m.id.slice(0, 5)}`,
        m.phone || (m as any).phoneNumber || 'N/A',
        m.status || MemberStatus.ACTIVE,
        `${currencySymbol} ${(m.totalSavings || 0).toLocaleString()}`,
        `${currencySymbol} ${Math.round(interestEarned).toLocaleString()}`,
        `${currencySymbol} ${(m.outstandingBalance || 0).toLocaleString()}`,
        `${currencySymbol} ${Math.round(interestPaidOnLoans).toLocaleString()}`
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: [['#', 'Member Name', 'Account ID', 'Phone Number', 'Status', 'Savings Deposit', 'Interest Earned', 'Loan Balance', 'Interest Paid']],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 6.5,
        cellPadding: 2,
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 7,
        fontStyle: 'bold',
        halign: 'left',
        overflow: 'linebreak'
      },
      bodyStyles: {
        textColor: [51, 65, 85]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 36, fontStyle: 'bold' },
        2: { cellWidth: 26, font: 'courier' },
        3: { cellWidth: 24, font: 'courier' },
        4: { cellWidth: 20, fontStyle: 'bold', halign: 'center' },
        5: { halign: 'right', font: 'courier' },
        6: { halign: 'right', font: 'courier' },
        7: { halign: 'right', font: 'courier' }
      },
      margin: { left: 12, right: 12, bottom: 20 },
      didParseCell: function (data) {
        if (data.section === 'body' && data.column.index === 4) {
          const status = data.cell.raw as string;
          if (status === MemberStatus.ACTIVE) {
            data.cell.styles.textColor = [16, 185, 129];
          } else if (status === MemberStatus.DEFAULTING) {
            data.cell.styles.textColor = [225, 29, 72];
          }
        }
      }
    });

    this.addFootersAndPageNumbers(doc, 'MEMBERS GENERAL FINANCIAL LEDGER');
    doc.save(`Saccora_Members_Financial_Ledger_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  /**
   * 2. Export Loan Portfolio & Risk Analysis Report PDF (Landscape to prevent 11-column overflow)
   */
  public static exportLoanPortfolioPDF(
    loans: Loan[],
    members: Member[],
    currencySymbol: string,
    saccoName?: string
  ) {
    // Landscape A4 provides 297mm width (273mm printable area)
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    let currentY = this.drawHeader(doc, {
      title: 'Loan Portfolio & Risk Audit Report',
      subtitle: 'Comprehensive Amortization & Yield Analysis',
      saccoName,
      classification: 'CONFIDENTIAL FINANCIAL RISK AUDIT'
    });

    const activeLoans = loans.filter(l => l.status === LoanStatus.ACTIVE);
    const paidLoans = loans.filter(l => l.status === LoanStatus.PAID);
    const totalPrincipal = loans.reduce((sum, l) => sum + l.principal, 0);
    const totalPayable = loans.reduce((sum, l) => sum + l.totalPayable, 0);
    const totalPaid = loans.reduce((sum, l) => sum + l.paidAmount, 0);
    const totalOutstanding = Math.max(0, totalPayable - totalPaid);
    const totalInterestYield = totalPayable - totalPrincipal;

    // Summary Cards
    currentY = this.drawSummaryCards(doc, currentY, [
      { 
        label: 'Total Issued Capital', 
        value: `${currencySymbol} ${totalPrincipal.toLocaleString()}`, 
        subtext: `${loans.length} Total Issued Credit Lines`,
        color: [99, 102, 241]
      },
      { 
        label: 'Outstanding Balance', 
        value: `${currencySymbol} ${totalOutstanding.toLocaleString()}`, 
        subtext: `${activeLoans.length} Active Credit Facilities`,
        color: [239, 68, 68]
      },
      { 
        label: 'Repayments Collected', 
        value: `${currencySymbol} ${totalPaid.toLocaleString()}`, 
        subtext: `${paidLoans.length} Fully Cleared Loans`,
        color: [16, 185, 129]
      },
      { 
        label: 'Total Interest Profit Yield', 
        value: `${currencySymbol} ${totalInterestYield.toLocaleString()}`, 
        subtext: 'Accumulated Sacco Revenue',
        color: [245, 158, 11]
      }
    ]);

    // Loan Table
    const tableData = loans.map((l, idx) => {
      const member = members.find(m => m.id === l.memberId);
      const interestYield = l.totalPayable - l.principal;
      const remaining = Math.max(0, l.totalPayable - l.paidAmount);

      return [
        (idx + 1).toString(),
        member?.name || 'Unknown',
        member?.memberId || l.memberId,
        (l.interestType || 'FLAT').replace('_', ' '),
        `${l.interestRate}% (${l.period}m)`,
        `${currencySymbol} ${l.principal.toLocaleString()}`,
        `${currencySymbol} ${interestYield.toLocaleString()}`,
        `${currencySymbol} ${l.totalPayable.toLocaleString()}`,
        `${currencySymbol} ${l.paidAmount.toLocaleString()}`,
        `${currencySymbol} ${remaining.toLocaleString()}`,
        l.status || LoanStatus.ACTIVE
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: [['#', 'Borrower', 'Account ID', 'Interest Type', 'Rate / Term', 'Principal', 'Interest Yield', 'Total Payable', 'Paid Amount', 'Remaining', 'Status']],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 6.5,
        cellPadding: 2,
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 7,
        fontStyle: 'bold',
        halign: 'left',
        overflow: 'linebreak'
      },
      bodyStyles: {
        textColor: [51, 65, 85]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 38, fontStyle: 'bold' },
        2: { cellWidth: 26, font: 'courier' },
        3: { cellWidth: 24 },
        4: { cellWidth: 20 },
        5: { halign: 'right', font: 'courier' },
        6: { halign: 'right', font: 'courier' },
        7: { halign: 'right', font: 'courier' },
        8: { halign: 'right', font: 'courier' },
        9: { halign: 'right', font: 'courier' },
        10: { cellWidth: 22, fontStyle: 'bold', halign: 'center' }
      },
      margin: { left: 12, right: 12, bottom: 20 },
      didParseCell: function (data) {
        if (data.section === 'body' && data.column.index === 10) {
          const status = data.cell.raw as string;
          if (status === LoanStatus.PAID) {
            data.cell.styles.textColor = [16, 185, 129];
          } else if (status === LoanStatus.ACTIVE) {
            data.cell.styles.textColor = [99, 102, 241];
          } else if (status === LoanStatus.DEFAULTED) {
            data.cell.styles.textColor = [225, 29, 72];
          }
        }
      }
    });

    this.addFootersAndPageNumbers(doc, 'LOAN PORTFOLIO & RISK AUDIT REPORT');
    doc.save(`Saccora_Loan_Portfolio_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  /**
   * 3. Export Individual Member Statement of Account PDF
   */
  public static exportMemberIndividualStatementPDF(
    member: Member,
    memberLoans: Loan[] = [],
    memberTransactions: TransactionRecord[] = [],
    currencySymbol: string = '$',
    saccoName?: string
  ) {
    if (!member) return;
    const memberName = member.name || 'Member';
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let currentY = this.drawHeader(doc, {
      title: 'Member Statement of Account',
      subtitle: `Official Financial Ledger Statement for ${memberName}`,
      saccoName,
      classification: 'OFFICIAL MEMBER AUDIT STATEMENT'
    });

    const totalSavings = member.totalSavings || 0;
    const totalLoans = member.outstandingBalance || 0;
    const loansList = Array.isArray(memberLoans) ? memberLoans : [];
    const txList = Array.isArray(memberTransactions) ? memberTransactions : [];
    const activeLoan = loansList.find(l => l && l.status === LoanStatus.ACTIVE);
    const memberInterestEarned = FinanceEngine.calculateMemberInterestEarned(member, StorageService.getMembers(), loansList, txList);

    // Individual Summary Cards
    currentY = this.drawSummaryCards(doc, currentY, [
      { 
        label: 'Member Name & ID', 
        value: memberName, 
        subtext: `ID: ${member.memberId || member.id || 'N/A'} • ${member.phone || 'No phone'}`,
        color: [99, 102, 241]
      },
      { 
        label: 'Total Savings Balance', 
        value: `${currencySymbol} ${totalSavings.toLocaleString()}`, 
        subtext: 'Total liquid equity balance',
        color: [16, 185, 129]
      },
      { 
        label: 'Interest Earned (Dividends)', 
        value: `${currencySymbol} ${memberInterestEarned.toLocaleString()}`, 
        subtext: 'SACCO interest pool & yield',
        color: [14, 165, 233]
      },
      { 
        label: 'Outstanding Credit Balance', 
        value: `${currencySymbol} ${totalLoans.toLocaleString()}`, 
        subtext: activeLoan ? `${activeLoan.interestType || 'FLAT'} • ${activeLoan.interestRate || 0}% interest` : 'No active loan balance',
        color: [239, 68, 68]
      }
    ]);

    // Section 1: Active Loan Details (if exists)
    if (loansList.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('CREDIT FACILITY SUMMARY & LOAN SCHEDULES', 12, currentY + 2);
      currentY += 5;

      const loanRows = loansList.map(l => [
        (l.id || '').slice(0, 8).toUpperCase(),
        (l.interestType || 'FLAT').replace(/_/g, ' '),
        `${l.interestRate || 0}%`,
        `${currencySymbol} ${(l.principal || 0).toLocaleString()}`,
        `${currencySymbol} ${(l.totalPayable || 0).toLocaleString()}`,
        `${currencySymbol} ${(l.paidAmount || 0).toLocaleString()}`,
        `${currencySymbol} ${Math.max(0, (l.totalPayable || 0) - (l.paidAmount || 0)).toLocaleString()}`,
        l.status || 'ACTIVE'
      ]);

      autoTable(doc, {
        startY: currentY,
        head: [['Loan Ref', 'Type', 'Rate', 'Principal', 'Total Payable', 'Paid to Date', 'Balance', 'Status']],
        body: loanRows,
        theme: 'grid',
        styles: { fontSize: 6.5, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold' },
        columnStyles: {
          3: { halign: 'right', font: 'courier' },
          4: { halign: 'right', font: 'courier' },
          5: { halign: 'right', font: 'courier' },
          6: { halign: 'right', font: 'courier' },
          7: { halign: 'center', fontStyle: 'bold' }
        },
        margin: { left: 12, right: 12 }
      });

      currentY = (doc as any).lastAutoTable.finalY + 8;
    }

    // Section 2: Transaction History
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('HISTORICAL TRANSACTION AUDIT LOG', 12, currentY + 2);
    currentY += 5;

    const txRows = txList.map(t => [
      t.date ? new Date(t.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A',
      (t.id || '').slice(0, 8).toUpperCase(),
      (t.type || 'TRANSACTION').replace(/_/g, ' '),
      t.description || 'Routine Ledger Deposit',
      `${currencySymbol} ${(t.amount || 0).toLocaleString()}`,
      t.balanceAfter !== undefined ? `${currencySymbol} ${(t.balanceAfter || 0).toLocaleString()}` : '-'
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['Date', 'Tx Hash', 'Type', 'Description / Note', 'Amount', 'Ledger Balance']],
      body: txRows,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 22, font: 'courier' },
        1: { cellWidth: 20, font: 'courier' },
        2: { cellWidth: 28 },
        4: { halign: 'right', font: 'courier', textColor: [16, 185, 129] },
        5: { halign: 'right', font: 'courier' }
      },
      margin: { left: 12, right: 12, bottom: 20 }
    });

    this.addFootersAndPageNumbers(doc, `MEMBER STATEMENT - ${memberName.toUpperCase()}`);
    doc.save(`Saccora_Statement_${memberName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  /**
   * 4. Export Salary Deduction Audit Sheet PDF (Landscape for wide multi-column payroll data)
   */
  public static exportSalaryDeductionSheetPDF(
    parsedData: any[],
    currencySymbol: string,
    saccoName?: string
  ) {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    let currentY = this.drawHeader(doc, {
      title: 'Salary Deduction Audit Sheet',
      subtitle: 'Payroll Bulk Deduction & Loan Settlement Ledger',
      saccoName,
      classification: 'PAYROLL AUDIT EXECUTION RECORD'
    });

    const totalSavings = parsedData.reduce((sum, r) => sum + (r.savingsDeduction || 0), 0);
    const totalLoans = parsedData.reduce((sum, r) => sum + (r.loanDeduction || 0), 0);
    const matchedCount = parsedData.filter(r => r.matched).length;

    currentY = this.drawSummaryCards(doc, currentY, [
      { 
        label: 'Total Processed Employees', 
        value: `${parsedData.length}`, 
        subtext: `${matchedCount} Matched in Sacco System`,
        color: [99, 102, 241]
      },
      { 
        label: 'Bulk Savings Contributions', 
        value: `${currencySymbol} ${totalSavings.toLocaleString()}`, 
        subtext: 'Direct payroll deposits',
        color: [16, 185, 129]
      },
      { 
        label: 'Bulk Loan Amortizations', 
        value: `${currencySymbol} ${totalLoans.toLocaleString()}`, 
        subtext: 'Automated credit recoveries',
        color: [14, 165, 233]
      },
      { 
        label: 'Gross Payroll Inflow', 
        value: `${currencySymbol} ${(totalSavings + totalLoans).toLocaleString()}`, 
        subtext: 'Total payroll funds remitted',
        color: [245, 158, 11]
      }
    ]);

    const tableRows = parsedData.map((r, idx) => [
      (idx + 1).toString(),
      r.memberId || 'N/A',
      r.rawName || r.member?.name || 'Unmatched',
      `${currencySymbol} ${(r.savingsDeduction || 0).toLocaleString()}`,
      `${currencySymbol} ${(r.loanDeduction || 0).toLocaleString()}`,
      `${currencySymbol} ${((r.savingsDeduction || 0) + (r.loanDeduction || 0)).toLocaleString()}`,
      r.matched ? 'MATCHED' : 'UNMATCHED'
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['#', 'Member ID', 'Employee Name', 'Savings Deposit', 'Loan Amortization', 'Total Deduction', 'Status']],
      body: tableRows,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 32, font: 'courier' },
        2: { fontStyle: 'bold' },
        3: { halign: 'right', font: 'courier' },
        4: { halign: 'right', font: 'courier' },
        5: { halign: 'right', font: 'courier', fontStyle: 'bold' },
        6: { cellWidth: 26, halign: 'center', fontStyle: 'bold' }
      },
      margin: { left: 12, right: 12, bottom: 20 },
      didParseCell: function (data) {
        if (data.section === 'body' && data.column.index === 6) {
          const val = data.cell.raw as string;
          if (val === 'MATCHED') {
            data.cell.styles.textColor = [16, 185, 129];
          } else {
            data.cell.styles.textColor = [225, 29, 72];
          }
        }
      }
    });

    this.addFootersAndPageNumbers(doc, 'SALARY DEDUCTION AUDIT SHEET');
    doc.save(`Saccora_Salary_Deduction_Sheet_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  /**
   * 5. Export Amortization & Repayment Schedule Blueprint PDF
   */
  public static exportLoanSchedulePDF(
    loan: Loan,
    borrowerName: string,
    scheduleData: Array<{
      month: number;
      dueDate: string;
      principalPayment: number;
      interestPayment: number;
      totalPayment: number;
      remainingBalance: number;
    }>,
    currencySymbol: string,
    saccoName?: string
  ) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let currentY = this.drawHeader(doc, {
      title: 'Loan Amortization Schedule Blueprint',
      subtitle: `Binding Credit Facility Agreement for ${borrowerName}`,
      saccoName,
      classification: 'OFFICIAL LOAN SCHEDULE AGREEMENT'
    });

    const interestYield = loan.totalPayable - loan.principal;

    currentY = this.drawSummaryCards(doc, currentY, [
      {
        label: 'Borrower Name',
        value: borrowerName,
        subtext: `Loan Ref: ${loan.id.slice(0, 8).toUpperCase()}`,
        color: [99, 102, 241]
      },
      {
        label: 'Principal Amount',
        value: `${currencySymbol} ${loan.principal.toLocaleString()}`,
        subtext: `${loan.period} Months • ${loan.interestRate}% ${loan.interestType}`,
        color: [16, 185, 129]
      },
      {
        label: 'Total Interest Charge',
        value: `${currencySymbol} ${interestYield.toLocaleString()}`,
        subtext: 'Accumulated financing yield',
        color: [245, 158, 11]
      },
      {
        label: 'Total Debt Commitment',
        value: `${currencySymbol} ${loan.totalPayable.toLocaleString()}`,
        subtext: `Monthly: ${currencySymbol} ${scheduleData.length > 0 ? scheduleData[0].totalPayment.toLocaleString() : 0}`,
        color: [239, 68, 68]
      }
    ]);

    const tableRows = scheduleData.map(inst => [
      `Month ${inst.month}`,
      inst.dueDate,
      `${currencySymbol} ${inst.principalPayment.toLocaleString()}`,
      `${currencySymbol} ${inst.interestPayment.toLocaleString()}`,
      `${currencySymbol} ${inst.totalPayment.toLocaleString()}`,
      `${currencySymbol} ${inst.remainingBalance.toLocaleString()}`
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['Installment', 'Due Date', 'Principal Paid', 'Interest Paid', 'Total Installment', 'Remaining Balance']],
      body: tableRows,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold' },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 22 },
        1: { font: 'courier', cellWidth: 26 },
        2: { halign: 'right', font: 'courier' },
        3: { halign: 'right', font: 'courier' },
        4: { halign: 'right', font: 'courier', fontStyle: 'bold' },
        5: { halign: 'right', font: 'courier' }
      },
      margin: { left: 12, right: 12, bottom: 20 }
    });

    this.addFootersAndPageNumbers(doc, `LOAN SCHEDULE - ${borrowerName.toUpperCase()}`);
    doc.save(`Saccora_Loan_Schedule_${borrowerName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  /**
   * 6. Export Official Transaction Receipt PDF
   */
  public static exportTransactionReceiptPDF(
    transaction: TransactionRecord,
    memberName: string,
    currencySymbol: string,
    saccoName?: string
  ) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let currentY = this.drawHeader(doc, {
      title: 'Official Transaction Audit Receipt',
      subtitle: `Digital Proof of Transaction • Hash #${transaction.id.slice(0, 8).toUpperCase()}`,
      saccoName,
      classification: 'IMMUTABLE TRANSACTION RECEIPT'
    });

    // Main Receipt Card Box
    const margin = 12;
    const pageWidth = doc.internal.pageSize.getWidth();
    const boxWidth = pageWidth - (margin * 2);

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, currentY, boxWidth, 90, 4, 4, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.roundedRect(margin, currentY, boxWidth, 90, 4, 4, 'S');

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('TRANSACTION RECEIPT DETAILS', margin + 8, currentY + 12);

    doc.setDrawColor(226, 232, 240);
    doc.line(margin + 8, currentY + 16, pageWidth - margin - 8, currentY + 16);

    const details = [
      ['Transaction Hash ID:', transaction.id.toUpperCase()],
      ['Member / Depositor Name:', memberName],
      ['Transaction Category:', transaction.type.replace(/_/g, ' ')],
      ['Date & Timestamp:', new Date(transaction.date).toLocaleString()],
      ['Description / Notes:', transaction.description || 'Standard Cooperative Ledger Entry'],
      ['Amount Processed:', `${currencySymbol} ${transaction.amount.toLocaleString()}`],
      ['Ledger Balance After:', transaction.balanceAfter !== undefined ? `${currencySymbol} ${transaction.balanceAfter.toLocaleString()}` : 'N/A']
    ];

    let detailY = currentY + 24;
    details.forEach(([lbl, val]) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(lbl, margin + 8, detailY);

      doc.setFont('helvetica', lbl.includes('Amount') || lbl.includes('Hash') ? 'bold' : 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(lbl.includes('Amount') ? 16 : 15, lbl.includes('Amount') ? 185 : 23, lbl.includes('Amount') ? 129 : 42);
      doc.text(val, margin + 65, detailY, { maxWidth: boxWidth - 75 });

      detailY += 9;
    });

    // Verification Stamp Box
    detailY += 12;
    doc.setFillColor(240, 253, 244);
    doc.roundedRect(margin, detailY, boxWidth, 24, 3, 3, 'F');
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(margin, detailY, boxWidth, 24, 3, 3, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(22, 101, 52);
    doc.text('VERIFIED & COMMITTED TO SACCO LEDGER', margin + 8, detailY + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(22, 101, 52);
    doc.text('This receipt confirms cryptographically validated entry into the cooperative financial records.', margin + 8, detailY + 17);

    this.addFootersAndPageNumbers(doc, `RECEIPT - ${transaction.id.slice(0, 8).toUpperCase()}`);
    doc.save(`Saccora_Receipt_${transaction.id.slice(0, 8)}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  /**
   * Helper: Renders a high-quality vector Business Card (3.37" x 2.125" / 85.6mm x 54mm)
   */
  private static drawBusinessCardContent(
    doc: jsPDF,
    member: Member,
    x: number,
    y: number,
    w: number,
    h: number,
    saccoName: string,
    saccoCode: string,
    drawCropMarks = false
  ) {
    // 1. Card Outer Background
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, w, h, 2.5, 2.5, 'F');
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.setLineWidth(0.4);
    doc.roundedRect(x, y, w, h, 2.5, 2.5, 'S');

    // 2. Top Navy Branding Strip
    doc.setFillColor(15, 23, 42); // slate-900 navy
    doc.roundedRect(x, y, w, 13.5, 2.5, 2.5, 'F');
    doc.rect(x, y + 9.5, w, 4, 'F'); // square bottom corners of top header

    // Emerald Accent Bar
    doc.setFillColor(16, 185, 129); // emerald-500
    doc.rect(x, y + 13.5, w, 1.2, 'F');

    // SACCO Monogram Box
    doc.setFillColor(30, 27, 75); // indigo-950
    doc.roundedRect(x + 3, y + 2, 9, 9, 1.5, 1.5, 'F');
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.3);
    doc.roundedRect(x + 3, y + 2, 9, 9, 1.5, 1.5, 'S');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('S', x + 6.3, y + 8, { align: 'center' });

    // SACCO Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 255, 255);
    const displayName = saccoName.length > 28 ? saccoName.substring(0, 26) + '...' : saccoName;
    doc.text(displayName.toUpperCase(), x + 14, y + 6);

    // SACCO Number / Code
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5);
    doc.setTextColor(16, 185, 129); // Emerald
    doc.text(`SACCO NO: ${saccoCode}`, x + 14, y + 10.5);

    // Header Right Label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    doc.setTextColor(203, 213, 225);
    doc.text('MEMBER ID CARD', x + w - 3, y + 6.5, { align: 'right' });

    // 3. Main Member Details Area
    // Member Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const cleanMemberName = member.name.length > 24 ? member.name.substring(0, 22) + '...' : member.name;
    doc.text(cleanMemberName.toUpperCase(), x + 4, y + 20);

    // Member Position Badge
    const posText = (member.position && member.position !== MemberPosition.MEMBER ? member.position : 'ACTIVE MEMBER').toUpperCase();
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(x + 4, y + 21.5, 30, 4, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    doc.setTextColor(79, 70, 229);
    doc.text(posText, x + 5, y + 24.2);

    // Key Data Rows
    // Member SACCO ID / Number
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text('MEMBER NO:', x + 4, y + 29.5);
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(member.memberId, x + 23, y + 29.5);

    // Phone Contact
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text('PHONE NO:', x + 4, y + 34.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(30, 41, 59);
    doc.text(member.phone || 'N/A', x + 23, y + 34.5);

    // Security PIN
    if (member.loginCode) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(100, 116, 139);
      doc.text('LOGIN PIN:', x + 4, y + 39.5);
      doc.setFont('courier', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(79, 70, 229);
      doc.text(member.loginCode, x + 23, y + 39.5);
    }

    // Right Side: Micro Security QR / Matrix Graphic
    const qrX = x + w - 20;
    const qrY = y + 17.5;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(qrX, qrY, 16, 16, 1.5, 1.5, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(qrX, qrY, 16, 16, 1.5, 1.5, 'S');

    // Matrix dots
    doc.setFillColor(15, 23, 42);
    doc.rect(qrX + 2, qrY + 2, 3.5, 3.5, 'F');
    doc.rect(qrX + 10.5, qrY + 2, 3.5, 3.5, 'F');
    doc.rect(qrX + 2, qrY + 10.5, 3.5, 3.5, 'F');
    doc.rect(qrX + 7, qrY + 5.5, 2.5, 2.5, 'F');
    doc.rect(qrX + 6, qrY + 10, 3.5, 2, 'F');
    doc.rect(qrX + 11, qrY + 9, 3, 4.5, 'F');

    doc.setFont('courier', 'bold');
    doc.setFontSize(3.5);
    doc.setTextColor(100, 116, 139);
    doc.text('VERIFIED ID', qrX + 8, qrY + 15, { align: 'center' });

    // 4. Card Bottom Strip
    doc.setFillColor(241, 245, 249);
    doc.rect(x, y + h - 6.5, w, 6.5, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(x, y + h - 6.5, x + w, y + h - 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4);
    doc.setTextColor(100, 116, 139);
    doc.text('OFFICIAL SACCO COOPERATIVE MEMBER ID CARD', x + 3, y + h - 2.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    doc.setTextColor(16, 185, 129);
    doc.text(`STATUS: ${member.status || 'ACTIVE'}`, x + w - 3, y + h - 2.2, { align: 'right' });

    // 5. Crop Marks for printable batch mode
    if (drawCropMarks) {
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.15);
      const markLen = 2;
      doc.line(x - markLen, y, x, y);
      doc.line(x, y - markLen, x, y);
      doc.line(x + w, y, x + w + markLen, y);
      doc.line(x + w, y - markLen, x + w, y);
      doc.line(x - markLen, y + h, x, y + h);
      doc.line(x, y + h, x, y + h + markLen);
      doc.line(x + w, y + h, x + w + markLen, y + h);
      doc.line(x + w, y + h, x + w, y + h + markLen);
    }
  }

  /**
   * Export a single business card PDF for a specific member
   */
  static exportSingleMemberBusinessCardPDF(member: Member) {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [85.6, 54] // Standard Business Card Dimensions
    });

    const saccoName = StorageService.getSaccoName() || 'LINGAFUND COOPERATIVE SACCO';
    const saccoCode = StorageService.getSaccoCode() || 'SACEAST01';

    this.drawBusinessCardContent(doc, member, 0, 0, 85.6, 54, saccoName, saccoCode, false);

    const safeName = member.name.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Member_Card_${safeName}_${member.memberId}.pdf`);
  }

  /**
   * Export batch business cards PDF for ALL members (A4 10 cards per sheet with crop marks)
   */
  static exportAllMembersBusinessCardsPDF(members: Member[]) {
    if (!members || members.length === 0) return;

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4' // 210mm x 297mm
    });

    const saccoName = StorageService.getSaccoName() || 'LINGAFUND COOPERATIVE SACCO';
    const saccoCode = StorageService.getSaccoCode() || 'SACEAST01';

    const cardW = 85.6;
    const cardH = 50.8;
    const marginX = 14;
    const marginY = 16;
    const gapX = 10;
    const gapY = 4.5;

    const cols = 2;
    const rows = 5;
    const cardsPerPage = cols * rows; // 10 cards per page

    const totalPages = Math.ceil(members.length / cardsPerPage);

    const drawHeader = (pageNum: number) => {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 11, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(`${saccoName.toUpperCase()} — BATCH MEMBER BUSINESS CARDS`, 12, 7.5);

      doc.setFont('courier', 'bold');
      doc.setFontSize(7);
      doc.text(`PAGE ${pageNum} OF ${totalPages} • SACCO NO: ${saccoCode}`, 198, 7.5, { align: 'right' });
    };

    members.forEach((m, idx) => {
      const pageIndex = Math.floor(idx / cardsPerPage);
      const itemOnPage = idx % cardsPerPage;

      if (itemOnPage === 0 && idx > 0) {
        doc.addPage();
      }

      if (itemOnPage === 0) {
        drawHeader(pageIndex + 1);
      }

      const col = itemOnPage % cols;
      const row = Math.floor(itemOnPage / cols);

      const x = marginX + col * (cardW + gapX);
      const y = marginY + row * (cardH + gapY);

      this.drawBusinessCardContent(doc, m, x, y, cardW, cardH, saccoName, saccoCode, true);
    });

    doc.save(`LINGAFUND_All_Member_Business_Cards_${saccoCode}.pdf`);
  }
}

