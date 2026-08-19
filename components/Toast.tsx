import React, { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;
  toasts: Toast[];
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info', duration = 4000) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type, duration }]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast, removeToast, toasts }}>
      {children}
      
      {/* Toast Portal Container - Perfect centering on mobile and elegant right-alignment on desktop */}
      <div 
        id="toast-container"
        className="fixed top-4 left-1/2 -translate-x-1/2 sm:left-auto sm:right-6 sm:top-6 sm:translate-x-0 z-50 flex flex-col gap-3 w-[calc(100%-2rem)] sm:w-full max-w-sm pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            let bgClass = '';
            let borderClass = '';
            let textClass = '';
            let iconColorClass = '';
            let Icon = Info;

            switch (toast.type) {
              case 'success':
                bgClass = 'bg-white dark:bg-slate-900';
                borderClass = 'border-emerald-500 dark:border-emerald-400';
                textClass = 'text-slate-900 dark:text-white';
                iconColorClass = 'text-emerald-600 dark:text-emerald-400';
                Icon = CheckCircle;
                break;
              case 'error':
                bgClass = 'bg-white dark:bg-slate-900';
                borderClass = 'border-rose-500 dark:border-rose-400';
                textClass = 'text-slate-900 dark:text-white';
                iconColorClass = 'text-rose-600 dark:text-rose-400';
                Icon = AlertCircle;
                break;
              case 'warning':
                bgClass = 'bg-white dark:bg-slate-900';
                borderClass = 'border-amber-500 dark:border-amber-400';
                textClass = 'text-slate-900 dark:text-white';
                iconColorClass = 'text-amber-600 dark:text-amber-400';
                Icon = AlertTriangle;
                break;
              case 'info':
              default:
                bgClass = 'bg-white dark:bg-slate-900';
                borderClass = 'border-indigo-500 dark:border-indigo-400';
                textClass = 'text-slate-900 dark:text-white';
                iconColorClass = 'text-indigo-600 dark:text-indigo-400';
                Icon = Info;
                break;
            }

            return (
              <motion.div
                key={toast.id}
                id={`toast-${toast.id}`}
                layout
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9, y: -10, transition: { duration: 0.15 } }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                className={`p-4 rounded-2xl shadow-2xl flex items-start gap-3 border-2 pointer-events-auto backdrop-blur-md ${bgClass} ${borderClass} ${textClass}`}
              >
                <div className={`shrink-0 mt-0.5 ${iconColorClass}`}>
                  <Icon size={18} className="stroke-[2.5px]" />
                </div>
                <div className="flex-1 text-[13px] font-black leading-snug tracking-tight">
                  {toast.message}
                </div>
                <button
                  id={`close-toast-${toast.id}`}
                  onClick={() => removeToast(toast.id)}
                  className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={14} className="stroke-[2.5px]" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};
