'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { PlusCircle, Eye } from 'lucide-react';
import { getAllBills } from '@/lib/db';
import type { Bill } from '@/lib/mock-data';

export default function BillingPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBills();
  }, []);

  async function loadBills() {
    try {
      const allBills = await getAllBills();
      setBills(allBills);
    } catch (error) {
      console.error('Failed to load bills:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div
            className="w-12 h-12 border-4 border-t-transparent rounded-full animate-spin mx-auto mb-4"
            style={{ borderColor: 'var(--primary)', borderTopColor: 'transparent' }}
          />
          <p style={{ color: 'var(--text-secondary)' }}>Loading bills...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            Billing History
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>View and manage all your bills</p>
        </div>
        <Link
          href="/dashboard/billing/new"
          className="flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all duration-200 hover:scale-105"
          style={{
            backgroundColor: 'var(--primary)',
            color: 'var(--text-inverse)',
          }}
        >
          <PlusCircle className="w-5 h-5" />
          New Bill
        </Link>
      </div>

      {/* Bills Table */}
      {bills.length === 0 ? (
        <div
          className="glass rounded-2xl p-12 text-center"
          style={{ borderRadius: 'var(--radius)' }}
        >
          <p className="text-lg mb-4" style={{ color: 'var(--text-secondary)' }}>
            No bills yet
          </p>
          <Link
            href="/dashboard/billing/new"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all duration-200 hover:scale-105"
            style={{
              backgroundColor: 'var(--primary)',
              color: 'var(--text-inverse)',
            }}
          >
            <PlusCircle className="w-5 h-5" />
            Create Your First Bill
          </Link>
        </div>
      ) : (
        <div className="glass rounded-2xl overflow-hidden" style={{ borderRadius: 'var(--radius)' }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--border-subtle)` }}>
                  <th className="px-6 py-4 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Bill ID
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Customer
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Items
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Total
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Date
                  </th>
                  <th className="px-6 py-4 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill, index) => (
                  <motion.tr
                    key={bill.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="hover:bg-glass-strong cursor-pointer transition-colors"
                    style={{ borderBottom: `1px solid var(--border-subtle)` }}
                    onClick={() => window.location.href = `/dashboard/billing/${bill.id}`}
                  >
                    <td className="px-6 py-4">
                      <span className="font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                        {bill.id.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4" style={{ color: 'var(--text-primary)' }}>
                      {bill.customerName}
                    </td>
                    <td className="px-6 py-4" style={{ color: 'var(--text-secondary)' }}>
                      {bill.items.length} {bill.items.length === 1 ? 'item' : 'items'}
                    </td>
                    <td className="px-6 py-4 font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {formatCurrency(bill.total)}
                    </td>
                    <td className="px-6 py-4" style={{ color: 'var(--text-secondary)' }}>
                      {formatDate(bill.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/dashboard/billing/${bill.id}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg transition-colors"
                        style={{
                          color: 'var(--primary)',
                          backgroundColor: 'var(--primary-muted)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Eye className="w-4 h-4" />
                        View
                      </Link>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
