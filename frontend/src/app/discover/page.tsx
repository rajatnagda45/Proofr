'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Compass,
  MapPin,
  Briefcase,
  Zap,
  SlidersHorizontal,
  AlertCircle,
  X,
  ExternalLink,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Founder, Profile } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { MatchScore } from '@/components/ui/MatchScore';
import { EmailStatusBadge } from '@/components/ui/StatusBadge';
import { TopBar } from '@/components/layout/TopBar';

const INDUSTRIES = ['', 'FinTech', 'EdTech', 'HealthTech', 'SaaS', 'E-commerce', 'AgriTech', 'LogTech', 'CleanTech', 'AI/ML'];
const STAGES = ['', 'Pre-seed', 'Seed', 'Series A', 'Series B', 'Series C+', 'Bootstrapped'];

function FounderCardSkeleton() {
  return (
    <div className="bg-surface border border-border rounded-lg p-4 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-surface-elevated flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-surface-elevated rounded w-32" />
          <div className="h-3 bg-surface-elevated rounded w-24" />
        </div>
        <div className="w-11 h-11 rounded-full bg-surface-elevated" />
      </div>
      <div className="mt-3 space-y-1.5">
        <div className="h-3 bg-surface-elevated rounded w-full" />
        <div className="h-3 bg-surface-elevated rounded w-3/4" />
      </div>
    </div>
  );
}

function FounderAvatar({ name }: { name: string }) {
  const colors = [
    'bg-blue-500/20 text-blue-400',
    'bg-purple-500/20 text-purple-400',
    'bg-green-500/20 text-green-400',
    'bg-orange-500/20 text-orange-400',
    'bg-pink-500/20 text-pink-400',
    'bg-teal-500/20 text-teal-400',
    'bg-accent/20 text-accent',
  ];
  const index = name.charCodeAt(0) % colors.length;
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div
      className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold flex-shrink-0 ${colors[index]}`}
    >
      {initials}
    </div>
  );
}

function FounderCard({ founder, onGenerateEmail }: { founder: Founder; onGenerateEmail: (f: Founder) => void }) {
  const matchScore = founder.match_score ?? 0;

  return (
    <div className="bg-surface border border-border rounded-lg p-4 hover:border-[#3a3a3a] transition-all duration-150 group">
      <div className="flex items-start gap-3">
        <FounderAvatar name={founder.name} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text-primary truncate">{founder.name}</p>
              <p className="text-xs text-text-secondary truncate">
                {founder.role} · {founder.startup?.name}
              </p>
            </div>
            {matchScore > 0 && <MatchScore score={matchScore} size="sm" />}
          </div>
        </div>
      </div>

      {/* Company info */}
      <div className="flex items-center gap-2 mt-2.5 flex-wrap">
        {founder.startup?.industry && (
          <Badge variant="indigo">{founder.startup.industry}</Badge>
        )}
        {founder.startup?.stage && (
          <Badge variant="default">{founder.startup.stage}</Badge>
        )}
        {founder.startup?.hq_city && (
          <span className="flex items-center gap-1 text-2xs text-text-secondary">
            <MapPin className="w-2.5 h-2.5" />
            {founder.startup.hq_city}
          </span>
        )}
        <EmailStatusBadge status={founder.email_status} />
      </div>

      {/* Match reasons */}
      {founder.match_reasons && founder.match_reasons.length > 0 && (
        <div className="mt-2.5 space-y-1">
          {founder.match_reasons.slice(0, 2).map((reason, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <Zap className="w-3 h-3 text-accent flex-shrink-0 mt-0.5" />
              <p className="text-2xs text-text-secondary leading-relaxed">{reason}</p>
            </div>
          ))}
        </div>
      )}

      {/* Background snippet */}
      {founder.background_summary && (
        <p className="mt-2.5 text-xs text-text-secondary line-clamp-2 leading-relaxed">
          {founder.background_summary}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border opacity-0 group-hover:opacity-100 transition-opacity">
        <Link href={`/founders/${founder.id}`} className="flex-1">
          <Button variant="secondary" size="xs" className="w-full">
            <ExternalLink className="w-3 h-3" />
            View Profile
          </Button>
        </Link>
        <Button
          variant="primary"
          size="xs"
          className="flex-1"
          onClick={() => onGenerateEmail(founder)}
        >
          <Zap className="w-3 h-3" />
          Generate Email
        </Button>
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  const router = useRouter();
  const [founders, setFounders] = useState<Founder[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [industry, setIndustry] = useState('');
  const [stage, setStage] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    api.profile.get()
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setProfileLoading(false));
  }, []);

  const fetchFounders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.discover.founders({
        search: search || undefined,
        industry: industry || undefined,
        stage: stage || undefined,
        limit: 100,
      });
      setFounders(data.results);
    } catch {
      setError('Failed to load founders. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  }, [search, industry, stage]);

  useEffect(() => {
    const timer = setTimeout(fetchFounders, 300);
    return () => clearTimeout(timer);
  }, [fetchFounders]);

  const handleGenerateEmail = async (founder: Founder) => {
    if (!profile) {
      router.push('/profile');
      return;
    }
    router.push(`/email-studio?founder_id=${founder.id}`);
  };

  const hasProfile = !profileLoading && profile && (profile.skills?.length > 0);

  return (
    <div className="min-h-screen">
      <TopBar
        title="Discover"
        subtitle={`${founders.length} founders indexed`}
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={showFilters ? 'text-accent' : ''}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </Button>
        }
      />

      <div className="p-6">
        {/* Profile incomplete warning */}
        {!profileLoading && !hasProfile && (
          <div className="flex items-center gap-3 bg-warning/5 border border-warning/20 rounded-lg p-4 mb-5">
            <AlertCircle className="w-4 h-4 text-warning flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text-primary">Complete your profile to see match scores</p>
              <p className="text-xs text-text-secondary mt-0.5">
                Add your skills and experience to get personalized founder matches.
              </p>
            </div>
            <Link href="/profile">
              <Button variant="outline" size="sm">Complete Profile</Button>
            </Link>
          </div>
        )}

        {/* Search + Filters */}
        <div className="space-y-3 mb-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search founders by name, company, or background..."
              className="w-full pl-9 pr-4 py-2.5 bg-surface border border-border rounded-lg text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-accent/50 transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {showFilters && (
            <div className="flex gap-3 flex-wrap animate-slide-up">
              <div className="flex items-center gap-2">
                <label className="text-xs text-text-secondary">Industry</label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="text-sm bg-surface-elevated border border-border rounded-md px-3 py-1.5 text-text-primary focus:outline-none focus:border-accent/50"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>{ind || 'All Industries'}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-text-secondary">Stage</label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="text-sm bg-surface-elevated border border-border rounded-md px-3 py-1.5 text-text-primary focus:outline-none focus:border-accent/50"
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>{s || 'All Stages'}</option>
                  ))}
                </select>
              </div>
              {(industry || stage) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setIndustry(''); setStage(''); }}
                >
                  <X className="w-3.5 h-3.5" />
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Error state */}
        {error && (
          <div className="flex items-center gap-2 bg-error/5 border border-error/20 rounded-lg p-4 mb-4">
            <AlertCircle className="w-4 h-4 text-error" />
            <p className="text-sm text-error">{error}</p>
          </div>
        )}

        {/* Top 3 picks for you */}
        {!loading && hasProfile && founders.length >= 3 && !search && !industry && !stage && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center">
                <Zap className="w-3 h-3 text-accent" />
              </div>
              <span className="text-sm font-semibold text-text-primary">Top picks for you</span>
              <span className="text-xs text-text-secondary ml-1">— ranked by profile match</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[...founders]
                .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0))
                .slice(0, 3)
                .map((founder, i) => (
                  <div
                    key={founder.id}
                    className={`relative bg-surface border rounded-lg p-4 transition-all hover:border-accent/40 ${
                      i === 0
                        ? 'border-accent/40 ring-1 ring-accent/10'
                        : 'border-border'
                    }`}
                  >
                    {i === 0 && (
                      <div className="absolute -top-2.5 left-3">
                        <span className="text-2xs bg-accent text-black font-bold px-2 py-0.5 rounded-full tracking-wide">
                          BEST MATCH
                        </span>
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-2 mt-1">
                      <div>
                        <p className="text-sm font-semibold text-text-primary">{founder.name}</p>
                        <p className="text-xs text-text-secondary">{founder.role} · {founder.startup?.name}</p>
                      </div>
                      {(founder.match_score ?? 0) > 0 && (
                        <span className={`text-sm font-bold flex-shrink-0 ${
                          (founder.match_score ?? 0) >= 70 ? 'text-success' :
                          (founder.match_score ?? 0) >= 50 ? 'text-accent' : 'text-warning'
                        }`}>
                          {founder.match_score}
                        </span>
                      )}
                    </div>
                    {founder.match_reasons && founder.match_reasons[0] && (
                      <p className="text-2xs text-text-secondary mt-2 leading-relaxed line-clamp-2">
                        {founder.match_reasons[0]}
                      </p>
                    )}
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleGenerateEmail(founder)}
                        className="flex-1 text-2xs font-medium text-center py-1.5 bg-accent/10 text-accent border border-accent/20 rounded hover:bg-accent/20 transition-colors"
                      >
                        Generate Email
                      </button>
                      <Link href={`/founders/${founder.id}`} className="flex-1">
                        <button className="w-full text-2xs font-medium text-center py-1.5 bg-surface-elevated text-text-secondary border border-border rounded hover:text-text-primary transition-colors">
                          View Profile
                        </button>
                      </Link>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Results grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {Array.from({ length: 9 }).map((_, i) => <FounderCardSkeleton key={i} />)}
          </div>
        ) : founders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-xl bg-surface border border-border flex items-center justify-center mb-4">
              <Compass className="w-7 h-7 text-[#333]" />
            </div>
            <p className="text-base font-semibold text-text-primary">No founders found</p>
            <p className="text-sm text-text-secondary mt-1">
              {search || industry || stage
                ? 'Try adjusting your search or filters'
                : 'Seed the database from the dashboard to get started'}
            </p>
            {(search || industry || stage) && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => { setSearch(''); setIndustry(''); setStage(''); }}
              >
                Clear all filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <p className="text-xs text-text-secondary mb-3">
              Showing {founders.length} founders
              {search && ` matching "${search}"`}
              {industry && ` in ${industry}`}
              {stage && ` · ${stage}`}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {founders.map((founder) => (
                <FounderCard
                  key={founder.id}
                  founder={founder}
                  onGenerateEmail={handleGenerateEmail}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
