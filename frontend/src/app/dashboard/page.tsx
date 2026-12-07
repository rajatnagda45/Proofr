'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Users,
  Mail,
  Send,
  ArrowRight,
  Zap,
  AlertCircle,
  TrendingUp,
  Clock,
  CheckCircle2,
  RefreshCw,
  Database,
  ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { DashboardStats } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { TopBar } from '@/components/layout/TopBar';

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  loading,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  loading: boolean;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg p-4 hover:border-[#3a3a3a] transition-colors">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-text-secondary font-medium">{label}</span>
        <div className={`w-7 h-7 rounded-md flex items-center justify-center ${color}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      {loading ? (
        <div className="h-7 w-16 bg-surface-elevated rounded animate-pulse" />
      ) : (
        <span className="text-2xl font-semibold text-text-primary">{value}</span>
      )}
    </div>
  );
}

function ActivityIcon({ type }: { type: string }) {
  if (type === 'email') return <Mail className="w-3.5 h-3.5 text-accent" />;
  if (type === 'outreach') return <Send className="w-3.5 h-3.5 text-success" />;
  if (type === 'profile') return <CheckCircle2 className="w-3.5 h-3.5 text-warning" />;
  return <Zap className="w-3.5 h-3.5 text-text-secondary" />;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [coldStart, setColdStart] = useState(false);

  const fetchStats = async (isRetry = false) => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.dashboard.stats();
      setColdStart(false);
      setStats(data);
      // Auto-seed if database is empty
      if ((data.total_founders ?? 0) === 0) {
        try {
          await api.seed();
          const fresh = await api.dashboard.stats();
          setStats(fresh);
        } catch {
          // ignore seed errors
        }
      }
    } catch {
      if (isRetry) {
        setColdStart(true);
        setError('waking_up');
      } else {
        setError('waking_up');
        setColdStart(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await api.seed();
      setSeedSuccess(true);
      await fetchStats();
      setTimeout(() => setSeedSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSeeding(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  // Auto-retry on cold start (Render free tier takes ~30s to wake)
  useEffect(() => {
    if (error === 'waking_up' && retryCount < 6) {
      const timer = setTimeout(() => {
        setRetryCount((c) => c + 1);
        fetchStats(true);
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [error, retryCount]);

  const completeness = stats?.profile_completeness ?? 0;
  const isProfileComplete = completeness >= 70;

  return (
    <div className="min-h-screen">
      <TopBar
        title="Dashboard"
        subtitle="Your outreach overview"
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchStats(false)}
            className="gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Cold start / backend waking up */}
        {error === 'waking_up' && (
          <div className="flex items-start gap-3 bg-accent/5 border border-accent/20 rounded-lg p-4">
            <RefreshCw className="w-4 h-4 text-accent mt-0.5 flex-shrink-0 animate-spin" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text-primary">Backend is waking up</p>
              <p className="text-xs text-text-secondary mt-1">
                Render free tier sleeps after 15 minutes of inactivity. Cold start takes ~30 seconds.
                Auto-retrying… ({retryCount}/6)
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => { setRetryCount(0); fetchStats(false); }}>
              Retry now
            </Button>
          </div>
        )}

        {/* Seed button for empty DB (fallback if auto-seed failed) */}
        {!error && !seeding && stats?.total_founders === 0 && (
          <div className="flex items-center gap-4 bg-accent/5 border border-accent/20 rounded-lg p-4">
            <Database className="w-4 h-4 text-accent flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text-primary">Database is empty</p>
              <p className="text-xs text-text-secondary mt-0.5">
                Seed the database with Indian startup founders to get started.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              loading={seeding}
              onClick={handleSeed}
            >
              {seedSuccess ? 'Seeded!' : 'Seed Database'}
            </Button>
          </div>
        )}

        {/* Profile completeness banner */}
        {!isProfileComplete && !loading && (
          <div className="flex items-center gap-4 bg-warning/5 border border-warning/20 rounded-lg p-4">
            <AlertCircle className="w-4 h-4 text-warning flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text-primary">
                Complete your profile to unlock personalized matching
              </p>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-1.5 bg-surface-elevated rounded-full overflow-hidden">
                  <div
                    className="h-full bg-warning rounded-full transition-all duration-500"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
                <span className="text-xs text-text-secondary">{completeness}%</span>
              </div>
            </div>
            <Link href="/profile">
              <Button variant="outline" size="sm">
                Complete Profile
              </Button>
            </Link>
          </div>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Startups in DB"
            value={stats?.total_startups ?? 0}
            icon={Building2}
            color="bg-blue-500/10 text-blue-400"
            loading={loading}
          />
          <StatCard
            label="Founders Indexed"
            value={stats?.total_founders ?? 0}
            icon={Users}
            color="bg-accent/10 text-accent"
            loading={loading}
          />
          <StatCard
            label="Emails Drafted"
            value={stats?.emails_drafted ?? 0}
            icon={Mail}
            color="bg-warning/10 text-warning"
            loading={loading}
          />
          <StatCard
            label="Test Emails Sent"
            value={stats?.emails_sent ?? 0}
            icon={Send}
            color="bg-success/10 text-success"
            loading={loading}
          />
        </div>

        {/* Outreach pipeline funnel */}
        {!loading && stats && stats.total_founders > 0 && (
          <div className="bg-surface border border-border rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent" />
                Outreach Pipeline
              </h2>
              <span className="text-xs text-text-secondary">
                Discovery → Outreach conversion
              </span>
            </div>
            <div className="space-y-2.5">
              {[
                { label: 'Founders Indexed', value: stats.total_founders, color: 'bg-blue-500/50', textColor: 'text-blue-400' },
                { label: 'Tracked in CRM', value: stats.outreach_records ?? 0, color: 'bg-accent/50', textColor: 'text-accent' },
                { label: 'Emails Drafted', value: stats.emails_drafted ?? 0, color: 'bg-warning/50', textColor: 'text-warning' },
                { label: 'Tests Sent', value: stats.emails_sent ?? 0, color: 'bg-success/50', textColor: 'text-success' },
              ].map(({ label, value, color, textColor }) => {
                const pct = stats.total_founders > 0 ? Math.min((value / stats.total_founders) * 100, 100) : 0;
                const displayPct = stats.total_founders > 0
                  ? value === stats.total_founders
                    ? '100%'
                    : `${((value / stats.total_founders) * 100).toFixed(0)}%`
                  : '—';
                return (
                  <div key={label} className="flex items-center gap-3">
                    <span className="text-xs text-text-secondary w-36 flex-shrink-0">{label}</span>
                    <div className="flex-1 h-1.5 bg-surface-elevated rounded-full overflow-hidden">
                      <div
                        className={`h-full ${color} rounded-full transition-all duration-700`}
                        style={{ width: value > 0 ? `${Math.max(pct, 3)}%` : '0%' }}
                      />
                    </div>
                    <div className="flex items-center gap-2 w-20 justify-end">
                      <span className={`text-xs font-semibold ${textColor}`}>{value}</span>
                      <span className="text-2xs text-[#555]">{displayPct}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
              <p className="text-xs text-text-secondary">
                {stats.outreach_records > 0
                  ? `${((stats.emails_drafted / Math.max(stats.outreach_records, 1)) * 100).toFixed(0)}% of tracked founders have an email draft`
                  : 'Start by discovering founders and generating emails'}
              </p>
              <Link href="/discover">
                <button className="flex items-center gap-1 text-xs text-accent hover:underline">
                  Discover more <ChevronRight className="w-3 h-3" />
                </button>
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Quick Actions */}
          <div className="bg-surface border border-border rounded-lg p-4">
            <h2 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4 text-accent" />
              Quick Actions
            </h2>
            <div className="space-y-2">
              <Link href="/profile">
                <div className="flex items-center gap-3 p-2.5 rounded-md hover:bg-surface-elevated transition-colors group cursor-pointer">
                  <div className="w-7 h-7 rounded-md bg-surface-elevated group-hover:bg-[#222] flex items-center justify-center transition-colors">
                    <TrendingUp className="w-3.5 h-3.5 text-text-secondary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text-primary font-medium">
                      {isProfileComplete ? 'View Profile' : 'Complete Profile'}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {isProfileComplete ? 'Review your data' : `${completeness}% complete`}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
              <Link href="/discover">
                <div className="flex items-center gap-3 p-2.5 rounded-md hover:bg-surface-elevated transition-colors group cursor-pointer">
                  <div className="w-7 h-7 rounded-md bg-surface-elevated group-hover:bg-[#222] flex items-center justify-center transition-colors">
                    <Users className="w-3.5 h-3.5 text-text-secondary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text-primary font-medium">Discover Founders</p>
                    <p className="text-xs text-text-secondary">
                      {stats?.total_founders ?? 0} indexed
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
              <Link href="/email-studio">
                <div className="flex items-center gap-3 p-2.5 rounded-md hover:bg-surface-elevated transition-colors group cursor-pointer">
                  <div className="w-7 h-7 rounded-md bg-surface-elevated group-hover:bg-[#222] flex items-center justify-center transition-colors">
                    <Mail className="w-3.5 h-3.5 text-text-secondary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text-primary font-medium">Generate Email</p>
                    <p className="text-xs text-text-secondary">AI-personalized outreach</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
              <Link href="/outreach">
                <div className="flex items-center gap-3 p-2.5 rounded-md hover:bg-surface-elevated transition-colors group cursor-pointer">
                  <div className="w-7 h-7 rounded-md bg-surface-elevated group-hover:bg-[#222] flex items-center justify-center transition-colors">
                    <Send className="w-3.5 h-3.5 text-text-secondary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text-primary font-medium">Track Outreach</p>
                    <p className="text-xs text-text-secondary">
                      {stats?.outreach_records ?? 0} records
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
            </div>
          </div>

          {/* Workflow steps */}
          <div className="bg-surface border border-border rounded-lg p-4">
            <h2 className="text-sm font-semibold text-text-primary mb-3">Recommended Steps</h2>
            <div className="space-y-3">
              {[
                {
                  step: 1,
                  label: 'Upload Resume',
                  desc: 'Extract your skills and experience',
                  done: completeness > 10,
                  href: '/profile',
                },
                {
                  step: 2,
                  label: 'Discover Founders',
                  desc: 'Browse matching startup founders',
                  done: (stats?.outreach_records ?? 0) > 0,
                  href: '/discover',
                },
                {
                  step: 3,
                  label: 'Generate Emails',
                  desc: 'AI-crafted personalized outreach',
                  done: (stats?.emails_drafted ?? 0) > 0,
                  href: '/email-studio',
                },
                {
                  step: 4,
                  label: 'Send Test Email',
                  desc: 'Review before sending to founder',
                  done: (stats?.emails_sent ?? 0) > 0,
                  href: '/email-studio',
                },
              ].map(({ step, label, desc, done, href }) => (
                <Link href={href} key={step}>
                  <div className="flex items-start gap-3 group cursor-pointer">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-semibold transition-colors ${
                        done
                          ? 'bg-success/20 text-success border border-success/30'
                          : 'bg-surface-elevated text-text-secondary border border-border group-hover:border-accent/30'
                      }`}
                    >
                      {done ? '✓' : step}
                    </div>
                    <div>
                      <p
                        className={`text-sm font-medium ${
                          done ? 'text-text-secondary line-through' : 'text-text-primary'
                        }`}
                      >
                        {label}
                      </p>
                      <p className="text-xs text-text-secondary">{desc}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-surface border border-border rounded-lg p-4">
            <h2 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-text-secondary" />
              Recent Activity
            </h2>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-2 animate-pulse">
                    <div className="w-7 h-7 bg-surface-elevated rounded-md flex-shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 bg-surface-elevated rounded w-4/5" />
                      <div className="h-2.5 bg-surface-elevated rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : stats?.recent_activity && stats.recent_activity.length > 0 ? (
              <div className="space-y-2.5">
                {stats.recent_activity.slice(0, 6).map((activity, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-md bg-surface-elevated flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ActivityIcon type={activity.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-text-primary leading-relaxed">{activity.description}</p>
                      <p className="text-2xs text-text-secondary mt-0.5">{activity.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Clock className="w-8 h-8 text-[#333] mb-2" />
                <p className="text-xs text-text-secondary">No activity yet</p>
                <p className="text-2xs text-[#555] mt-1">Start by completing your profile</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
