'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  GraduationCap,
  Tag,
  ExternalLink,
  Zap,
  Building2,
  Globe,
  Users,
  Calendar,
  AlertCircle,
  Linkedin,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Founder } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { MatchScore } from '@/components/ui/MatchScore';
import { EmailStatusBadge } from '@/components/ui/StatusBadge';
import { TopBar } from '@/components/layout/TopBar';

function FounderAvatar({ name, size = 'lg' }: { name: string; size?: 'md' | 'lg' }) {
  const colors = [
    'bg-blue-500/20 text-blue-400 border-blue-500/20',
    'bg-purple-500/20 text-purple-400 border-purple-500/20',
    'bg-green-500/20 text-green-400 border-green-500/20',
    'bg-orange-500/20 text-orange-400 border-orange-500/20',
    'bg-pink-500/20 text-pink-400 border-pink-500/20',
    'bg-accent/20 text-accent border-accent/20',
  ];
  const index = name.charCodeAt(0) % colors.length;
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  const sizeClass = size === 'lg' ? 'w-16 h-16 text-xl' : 'w-11 h-11 text-sm';

  return (
    <div
      className={`rounded-full flex items-center justify-center font-semibold border ${sizeClass} ${colors[index]}`}
    >
      {initials}
    </div>
  );
}

type TabKey = 'overview' | 'background' | 'contact' | 'email';

export default function FounderProfilePage() {
  const params = useParams();
  const router = useRouter();
  const founderId = Number(params.id);

  const [founder, setFounder] = useState<Founder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      try {
        setLoading(true);
        const data = await api.discover.founder(founderId);
        setFounder(data);
      } catch {
        setError('Failed to load founder profile.');
      } finally {
        setLoading(false);
      }
    };
    if (founderId) fetch();
  }, [founderId]);

  const handleGenerateEmail = async () => {
    setGenerating(true);
    router.push(`/email-studio?founder_id=${founderId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <TopBar title="Founder Profile" />
        <div className="p-6 max-w-4xl mx-auto space-y-4">
          <div className="bg-surface border border-border rounded-lg p-6 animate-pulse">
            <div className="flex gap-4">
              <div className="w-16 h-16 rounded-full bg-surface-elevated" />
              <div className="flex-1 space-y-2">
                <div className="h-6 bg-surface-elevated rounded w-48" />
                <div className="h-4 bg-surface-elevated rounded w-32" />
                <div className="h-4 bg-surface-elevated rounded w-56" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !founder) {
    return (
      <div className="min-h-screen">
        <TopBar title="Founder Profile" />
        <div className="p-6 max-w-4xl mx-auto">
          <div className="flex items-center gap-3 bg-error/5 border border-error/20 rounded-lg p-4">
            <AlertCircle className="w-4 h-4 text-error" />
            <p className="text-sm text-error">{error || 'Founder not found'}</p>
          </div>
          <Link href="/discover" className="mt-4 inline-flex">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Discover
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'background', label: 'Background' },
    { key: 'contact', label: 'Contact' },
    { key: 'email', label: 'Generate Email' },
  ];

  return (
    <div className="min-h-screen">
      <TopBar
        title={founder.name}
        subtitle={`${founder.role} at ${founder.startup?.name}`}
        actions={
          <Link href="/discover">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </Button>
          </Link>
        }
      />

      <div className="p-6 max-w-4xl mx-auto">
        {/* Hero header */}
        <div className="bg-surface border border-border rounded-lg p-6 mb-4">
          <div className="flex items-start gap-5">
            <FounderAvatar name={founder.name} />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold text-text-primary">{founder.name}</h1>
                  <p className="text-base text-text-secondary mt-0.5">
                    {founder.role} ·{' '}
                    <span className="text-text-primary font-medium">{founder.startup?.name}</span>
                  </p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    {founder.startup?.industry && (
                      <Badge variant="indigo">{founder.startup.industry}</Badge>
                    )}
                    {founder.startup?.stage && (
                      <Badge variant="default">{founder.startup.stage}</Badge>
                    )}
                    {founder.startup?.hq_city && (
                      <span className="flex items-center gap-1 text-xs text-text-secondary">
                        <MapPin className="w-3 h-3" />
                        {founder.startup.hq_city}
                      </span>
                    )}
                  </div>
                </div>
                {founder.match_score !== undefined && founder.match_score > 0 && (
                  <MatchScore score={founder.match_score} size="lg" />
                )}
              </div>

              {/* Match reasons */}
              {founder.match_reasons && founder.match_reasons.length > 0 && (
                <div className="mt-3 p-3 bg-accent/5 border border-accent/15 rounded-lg">
                  <p className="text-xs font-semibold text-accent mb-2">Why you match:</p>
                  <div className="space-y-1">
                    {founder.match_reasons.map((reason, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Zap className="w-3 h-3 text-accent flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-text-secondary">{reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-border">
            <Button
              variant="primary"
              size="md"
              loading={generating}
              onClick={handleGenerateEmail}
            >
              <Zap className="w-4 h-4" />
              Generate Personalized Email
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-border mb-4">
          <div className="flex gap-0">
            {tabs.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === key
                    ? 'border-accent text-text-primary'
                    : 'border-transparent text-text-secondary hover:text-text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="animate-fade-in">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Background summary */}
              <div className="bg-surface border border-border rounded-lg p-4">
                <h3 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-accent" />
                  Background
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">
                  {founder.background_summary || 'No background information available.'}
                </p>
              </div>

              {/* Company card */}
              <div className="bg-surface border border-border rounded-lg p-4">
                <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-accent" />
                  {founder.startup?.name}
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed mb-3">
                  {founder.startup?.description}
                </p>
                <div className="space-y-2">
                  {founder.startup?.website && (
                    <a
                      href={founder.startup.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-xs text-accent hover:underline"
                    >
                      <Globe className="w-3 h-3" />
                      {founder.startup.website}
                    </a>
                  )}
                  {founder.startup?.founded_year && (
                    <div className="flex items-center gap-2 text-xs text-text-secondary">
                      <Calendar className="w-3 h-3" />
                      Founded {founder.startup.founded_year}
                    </div>
                  )}
                  {founder.startup?.employee_count_range && (
                    <div className="flex items-center gap-2 text-xs text-text-secondary">
                      <Users className="w-3 h-3" />
                      {founder.startup.employee_count_range} employees
                    </div>
                  )}
                </div>
                {founder.startup?.tech_stack?.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-text-secondary mb-1.5">Tech Stack</p>
                    <div className="flex flex-wrap gap-1.5">
                      {founder.startup.tech_stack.map((tech, i) => (
                        <span
                          key={i}
                          className="text-xs px-2 py-0.5 bg-surface-elevated border border-border rounded text-text-secondary"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'background' && (
            <div className="space-y-4">
              {/* Previous companies */}
              {founder.previous_companies?.length > 0 && (
                <div className="bg-surface border border-border rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-accent" />
                    Previous Companies
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {founder.previous_companies.map((company, i) => (
                      <Badge key={i} variant="default">
                        {company}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Education */}
              {founder.education_background && (
                <div className="bg-surface border border-border rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-accent" />
                    Education
                  </h3>
                  <p className="text-sm text-text-secondary">{founder.education_background}</p>
                </div>
              )}

              {/* Interests */}
              {founder.interests?.length > 0 && (
                <div className="bg-surface border border-border rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-accent" />
                    Interests
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {founder.interests.map((interest, i) => (
                      <span
                        key={i}
                        className="text-xs px-2.5 py-1 bg-surface-elevated border border-border rounded-md text-text-secondary"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'contact' && (
            <div className="space-y-4">
              <div className="bg-surface border border-border rounded-lg p-4">
                <h3 className="text-sm font-semibold text-text-primary mb-4">Contact Information</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <div className="flex items-center gap-2 text-sm text-text-secondary">
                      <span>Email Status</span>
                    </div>
                    <EmailStatusBadge status={founder.email_status} />
                  </div>

                  {founder.email && (
                    <div className="flex items-center justify-between py-2 border-b border-border">
                      <span className="text-sm text-text-secondary">Email</span>
                      <span className="text-sm text-text-primary font-mono">{founder.email}</span>
                    </div>
                  )}

                  {founder.linkedin_url ? (
                    <div className="flex items-center justify-between py-2">
                      <span className="text-sm text-text-secondary">LinkedIn</span>
                      <a
                        href={founder.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-sm text-accent hover:underline"
                      >
                        <Linkedin className="w-3.5 h-3.5" />
                        View Profile
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between py-2">
                      <span className="text-sm text-text-secondary">LinkedIn</span>
                      <span className="text-sm text-[#444]">Not available</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-warning/5 border border-warning/20 rounded-lg p-4">
                <p className="text-xs text-warning font-medium mb-1">Important Note</p>
                <p className="text-xs text-text-secondary">
                  Always use the test email feature before reaching out. Only send emails through
                  Proofr&apos;s email studio after reviewing your draft carefully.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'email' && (
            <div className="bg-surface border border-border rounded-lg p-6 text-center">
              <div className="w-14 h-14 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center mx-auto mb-4">
                <Zap className="w-6 h-6 text-accent" />
              </div>
              <h3 className="text-base font-semibold text-text-primary mb-2">
                Generate Personalized Email
              </h3>
              <p className="text-sm text-text-secondary mb-5 max-w-md mx-auto">
                Our AI will craft a highly personalized cold email based on your profile and{' '}
                {founder.name}&apos;s background, interests, and company.
              </p>
              <Button
                variant="primary"
                size="md"
                loading={generating}
                onClick={handleGenerateEmail}
              >
                <Zap className="w-4 h-4" />
                Generate Email for {founder.name}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
