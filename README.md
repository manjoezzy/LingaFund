# LingaFund - SACCO Management System

LingaFund is an advanced, modern SACCO & Microfinance management platform designed for group savings, digital loan origination, dynamic interest calculations, shareout distributions, and automated member ledgers.

## Features

- **Multi-Tenant SACCO Architecture**: Seamless multi-sacco isolation, custom branding, currency switching, and instant self-service onboarding.
- **Member Management**: Comprehensive member directory, KYC profiles, savings ledgers, credit scores, and guarantor linkages.
- **Loan Portfolio Engine**: Straight-line, reducing balance, and flat-rate loan schedules with amortized repayment tracking.
- **Cycle Shareout & Dividend Calculator**: Automated year-end dividend allocations and bulk cellular disbursement preparation.
- **Bulk Payroll & Deduction Importer**: Flexible CSV/Excel payroll deduction parser with live identity matching and reconciliation.
- **Reports & PDF Export**: Instant generation of official audit-ready PDF ledgers and portfolio summaries.
- **Responsive & Dark/Light Theme**: Sleek, high-contrast user interface with auto-scaling metrics.

## Getting Started

### Prerequisites
- Node.js 18+ or 20+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/manjoezzy/LingaFund.git

# Navigate into project directory
cd LingaFund

# Install dependencies
npm install

# Start development server
npm run dev
```

### Production Build

```bash
# Build for production
npm run build

# Preview production build locally
npm run preview
```

## Deployment

### Deploying to Vercel
1. Connect your GitHub repository to [Vercel](https://vercel.com).
2. The project is pre-configured with `vercel.json`:
   - Framework: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Click **Deploy**.

### Deploying to Netlify / Cloudflare Pages / GitHub Pages
- **Build Command**: `npm run build`
- **Publish Directory**: `dist`

---
Built with React 19, Vite, Tailwind CSS, Lucide Icons, and Motion.
