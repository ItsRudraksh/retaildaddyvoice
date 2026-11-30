'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ReceiptText, Package, PlusCircle, ChevronLeft, ChevronRight } from 'lucide-react';

type NavItem = {
  label: string;
  icon: React.ElementType;
  href: string;
  isPrimary?: boolean;
};

const navItems: NavItem[] = [
  { label: 'Billing', icon: ReceiptText, href: '/dashboard/billing' },
  { label: 'Inventory', icon: Package, href: '/dashboard/inventory' },
  { label: 'New Bill', icon: PlusCircle, href: '/dashboard/billing/new', isPrimary: true },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <motion.aside
        className="glass relative flex flex-col"
        style={{
          borderRadius: '0',
          borderRight: `1px solid var(--border-subtle)`,
        }}
        initial={false}
        animate={{
          width: isCollapsed ? '80px' : '240px',
        }}
        transition={{ duration: 0.2 }}
      >
        {/* Toggle Button */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute -right-3 top-6 w-6 h-6 rounded-full flex items-center justify-center glass-strong hover:scale-110 transition-transform"
          style={{
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
          ) : (
            <ChevronLeft className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
          )}
        </button>

        {/* Logo/Brand */}
        <div className="px-6 py-6">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{
                backgroundColor: 'var(--primary-muted)',
                color: 'var(--primary)',
              }}
            >
              <ReceiptText className="w-5 h-5" />
            </div>
            <AnimatePresence>
              {!isCollapsed && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <h2 className="font-semibold text-lg whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                    Retail Daddy
                  </h2>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-150 ${
                  isActive ? 'bg-primary-active' : 'hover:bg-glass-strong'
                }`}
                style={{
                  backgroundColor: isActive ? 'var(--primary-muted)' : undefined,
                  color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <AnimatePresence>
                  {!isCollapsed && (
                    <motion.span
                      className="font-medium whitespace-nowrap"
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
                {item.isPrimary && !isCollapsed && (
                  <motion.div
                    className="ml-auto w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--primary)' }}
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-6 py-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <AnimatePresence>
            {!isCollapsed ? (
              <motion.p
                className="text-xs"
                style={{ color: 'var(--text-muted)' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                Demo Prototype
              </motion.p>
            ) : (
              <motion.div
                className="w-2 h-2 rounded-full mx-auto"
                style={{ backgroundColor: 'var(--text-muted)' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            )}
          </AnimatePresence>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-8">{children}</div>
      </main>
    </div>
  );
}
