'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, Share2 } from 'lucide-react';
import { getBill, getAllInventory } from '@/lib/db';
import type { Bill, InventoryItem } from '@/lib/mock-data';

type BillItemWithDetails = {
  name: string;
  quantity: number;
  unit: string;
  price: number;
  total: number;
};

export default function BillDetailPage() {
  const router = useRouter();
  const params = useParams();
  const billId = params.id as string;

  const [bill, setBill] = useState<Bill | null>(null);
  const [billItems, setBillItems] = useState<BillItemWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBill();
  }, [billId]);

  async function loadBill() {
    try {
      const billData = await getBill(billId);
      if (!billData) {
        router.push('/dashboard/billing');
        return;
      }

      setBill(billData);

      // Enrich with inventory details
      const inventory = await getAllInventory();
      const enrichedItems = billData.items.map((item) => {
        const inventoryItem = inventory.find((inv) => inv.id === item.inventoryId);
        return {
          name: inventoryItem?.name || 'Unknown Product',
          quantity: item.quantity,
          unit: inventoryItem?.unit || 'units',
          price: item.price,
          total: item.quantity * item.price,
        };
      });

      setBillItems(enrichedItems);
    } catch (error) {
      console.error('Failed to load bill:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (dateString: string) => {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(dateString));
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
          <p style={{ color: 'var(--text-secondary)' }}>Loading bill...</p>
        </div>
      </div>
    );
  }

  if (!bill) {
    return null;
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 mb-4 hover:opacity-70 transition-opacity"
          style={{ color: 'var(--text-secondary)' }}
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Billing
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
              Bill #{bill.id.toUpperCase()}
            </h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {formatDate(bill.createdAt)}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 hover:scale-105"
              style={{
                backgroundColor: 'transparent',
                border: `1px solid var(--border-subtle)`,
                color: 'var(--text-primary)',
              }}
            >
              <Share2 className="w-5 h-5" />
              Share
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 hover:scale-105"
              style={{
                backgroundColor: 'var(--primary-muted)',
                color: 'var(--primary)',
              }}
            >
              <Download className="w-5 h-5" />
              Download
            </button>
          </div>
        </div>
      </div>

      {/* Virtual Receipt */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto glass rounded-2xl overflow-hidden"
        style={{ borderRadius: 'var(--radius)' }}
      >
        {/* Store Header */}
        <div
          className="p-8 text-center border-b"
          style={{
            backgroundColor: 'var(--bg-glass-strong)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            Retail Daddy Store
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            123 Main Street, Mumbai, MH 400001
          </p>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            +91 98765 43210
          </p>
        </div>

        {/* Customer Info */}
        <div
          className="p-6 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
                Customer
              </p>
              <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {bill.customerName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
                Bill ID
              </p>
              <p className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                {bill.id.toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="p-6">
          <table className="w-full">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <th className="pb-3 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Item
                </th>
                <th className="pb-3 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Qty
                </th>
                <th className="pb-3 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Price
                </th>
                <th className="pb-3 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {billItems.map((item, index) => (
                <tr
                  key={index}
                  className="border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <td className="py-3" style={{ color: 'var(--text-primary)' }}>
                    {item.name}
                  </td>
                  <td className="py-3 text-right" style={{ color: 'var(--text-secondary)' }}>
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-3 text-right" style={{ color: 'var(--text-secondary)' }}>
                    {formatCurrency(item.price)}
                  </td>
                  <td className="py-3 text-right font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {formatCurrency(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Total */}
        <div
          className="p-6 border-t"
          style={{
            backgroundColor: 'var(--bg-glass-strong)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex justify-between items-center">
            <p className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              Total Amount
            </p>
            <p className="text-3xl font-bold" style={{ color: 'var(--primary)' }}>
              {formatCurrency(bill.total)}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 text-center">
          <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>
            Thank you for your business!
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Powered by Retail Daddy Voice Suite
          </p>
        </div>
      </motion.div>
    </div>
  );
}
