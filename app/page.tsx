'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Mic, Zap } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <motion.div
        className="max-w-3xl w-full text-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Logo/Brand */}
        <motion.div
          className="mb-8 inline-flex items-center gap-2 px-4 py-2 rounded-full glass"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <Zap className="w-5 h-5" style={{ color: 'var(--primary)' }} />
          <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            Retail Daddy Voice Suite
          </span>
        </motion.div>

        {/* Hero Heading */}
        <motion.h1
          className="text-5xl md:text-6xl font-bold mb-6 leading-tight"
          style={{ color: 'var(--text-primary)' }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          Voice-first Billing
          <br />
          <span style={{ color: 'var(--primary)' }}>& Inventory</span>
          <br />
          for Modern Retail
        </motion.h1>

        {/* Subtext */}
        <motion.p
          className="text-lg md:text-xl mb-12 max-w-2xl mx-auto"
          style={{ color: 'var(--text-secondary)' }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          Manage your shop faster than ever. No typing. No menus. Just speak.
        </motion.p>

        {/* CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-3 px-8 py-4 rounded-full text-lg font-semibold transition-all duration-200 hover:scale-105"
            style={{
              backgroundColor: 'var(--primary)',
              color: 'var(--text-inverse)',
            }}
          >
            <Mic className="w-5 h-5" />
            Go to Dashboard
          </Link>
        </motion.div>

        {/* Feature Hints */}
        <motion.div
          className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          {[
            { label: 'Voice Billing', desc: 'Create bills in seconds' },
            { label: 'Smart Inventory', desc: 'Stock updates via voice' },
            { label: 'Instant Sync', desc: 'Local-first, always fast' },
          ].map((feature, idx) => (
            <div
              key={idx}
              className="glass rounded-2xl p-6 text-center"
              style={{
                borderRadius: 'var(--radius)',
              }}
            >
              <h3 className="font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
                {feature.label}
              </h3>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {feature.desc}
              </p>
            </div>
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}
