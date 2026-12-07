'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Mail,
  Zap,
  Send,
  Edit3,
  Eye,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  X,
  Clock,
  ChevronDown,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import { api } from '@/lib/api';
import { EmailDraft, Founder, Profile } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TopBar } from '@/components/layout/TopBar';

function SendTestDialog({
  onConfirm,
  onCancel,
  loading,
  error,
}: {
  onConfirm: (email: string) => void;
  onCancel: () => void;
  loading: boolean;
  error: string | null;
}) {
  const [email, setEmail] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative z-10 bg-surface-elevated border border-border rounded-xl p-6 w-full max-w-md mx-4 shadow-2xl animate-slide-up">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-text-primary">Send Test Email</h3>
            <p className="text-xs text-text-secondary mt-0.5">Review before reaching out to the founder</p>
          </div>
          <button
            onClick={onCancel}
            className="text-text-secondary hover:text-text-primary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-warning/5 border border-warning/20 rounded-lg p-3 mb-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-warning flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-warning">Test only — never sent to founder</p>
              <p className="text-xs text-text-secondary mt-0.5">
                This email will be sent exclusively to the address you enter below, not to the
                startup founder. Use it to review and approve before any real outreach.
              </p>
            </div>
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-medium text-text-secondary mb-1.5">
            Your email address
          </label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            type="email"
            className="w-full px-3 py-2 bg-surface border border-border rounded-md text-sm text-text-primary placeholder:text-[#444] focus:outline-none focus:border-accent/50"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 bg-error/5 border border-error/20 rounded-lg p-3 mb-4">
            <AlertCircle className="w-3.5 h-3.5 text-error flex-shrink-0 mt-0.5" />
            <p className="text-xs text-error">{error}</p>
          </div>
        )}

        <div className="flex gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={loading}
            disabled={!email.includes('@')}
            onClick={() => onConfirm(email)}
          >
            <Send className="w-3.5 h-3.5" />
            Send Test
          </Button>
        </div>
      </div>
    </div>
  );
}

function FounderAvatar({ name }: { name: string }) {
  const colors = ['bg-blue-500/20 text-blue-400', 'bg-accent/20 text-accent', 'bg-green-500/20 text-green-400', 'bg-orange-500/20 text-orange-400'];
  const index = name.charCodeAt(0) % colors.length;
  const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  return (
    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${colors[index]}`}>
      {initials}
    </div>
  );
}

function EmailStudioContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const preSelectedFounderId = searchParams.get('founder_id');

  const [profile, setProfile] = useState<Profile | null>(null);
  const [founders, setFounders] = useState<Founder[]>([]);
  const [selectedFounder, setSelectedFounder] = useState<Founder | null>(null);
  const [currentDraft, setCurrentDraft] = useState<EmailDraft | null>(null);
  const [allDrafts, setAllDrafts] = useState<EmailDraft[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [showSendDialog, setShowSendDialog] = useState(false);
  const [sendDialogError, setSendDialogError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [subjectAlternatives, setSubjectAlternatives] = useState<string[]>([]);
  const [showQualityBreakdown, setShowQualityBreakdown] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [founderSearch, setFounderSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editedSubject, setEditedSubject] = useState('');
  const [editedBody, setEditedBody] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [profileData, foundersData, draftsData] = await Promise.allSettled([
        api.profile.get(),
        api.discover.founders({ limit: 50 }),
        api.email.drafts(),
      ]);
      if (profileData.status === 'fulfilled') setProfile(profileData.value);
      if (foundersData.status === 'fulfilled') setFounders(foundersData.value.results);
      if (draftsData.status === 'fulfilled') {
        setAllDrafts(draftsData.value);
        setDraftsLoading(false);
      }
    } catch {}
  }, []);

  useEffect(() => {
    setDraftsLoading(true);
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (preSelectedFounderId && founders.length > 0) {
      const f = founders.find((f) => f.id === Number(preSelectedFounderId));
      if (f) setSelectedFounder(f);
    }
  }, [preSelectedFounderId, founders]);

  const handleGenerate = async () => {
    if (!selectedFounder || !profile) {
      setError('Please select a founder and ensure your profile is complete');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const result = await api.email.generate(selectedFounder.id, profile.id);
      const draft = (result as { draft: typeof currentDraft }).draft ?? result;
      setCurrentDraft(draft as EmailDraft);
      setEditedSubject((draft as EmailDraft).subject);
      setEditedBody((draft as EmailDraft).body);
      setIsDirty(false);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const alts = (result as any).subject_alternatives ?? [];
      setSubjectAlternatives(alts);
      setAllDrafts((prev) => [(draft as EmailDraft), ...prev.filter((d) => d.id !== (draft as EmailDraft).id)]);
      setSuccess('Email generated successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError('Failed to generate email. Make sure your profile has skills and experience.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!currentDraft) return;
    setSaving(true);
    try {
      const updated = await api.email.update(currentDraft.id, {
        subject: editedSubject,
        body: editedBody,
      });
      setCurrentDraft(updated);
      setIsDirty(false);
      setAllDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setSuccess('Draft saved!');
      setTimeout(() => setSuccess(null), 2000);
    } catch {
      setError('Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (email: string) => {
    if (!currentDraft) return;
    setSendingTest(true);
    setSendDialogError(null);
    try {
      await api.email.sendTest(currentDraft.id, email);
      setShowSendDialog(false);
      setSendDialogError(null);
      setSuccess(`Test email sent to ${email}!`);
      setTimeout(() => setSuccess(null), 4000);
      fetchData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send test email.';
      if (msg.includes('403')) {
        setSendDialogError('SMTP not configured on this deployment. Set EMAIL_TEST_RECIPIENT, SMTP_USER, and SMTP_PASSWORD in your backend environment to enable sending.');
      } else {
        setSendDialogError(msg || 'Failed to send test email.');
      }
    } finally {
      setSendingTest(false);
    }
  };

  const loadDraft = (draft: EmailDraft) => {
    setCurrentDraft(draft);
    setEditedSubject(draft.subject);
    setEditedBody(draft.body);
    setIsDirty(false);
    if (draft.founder) {
      setSelectedFounder(draft.founder);
    }
  };

  const filteredFounders = founders.filter(
    (f) =>
      f.name.toLowerCase().includes(founderSearch.toLowerCase()) ||
      f.startup?.name?.toLowerCase().includes(founderSearch.toLowerCase())
  );

  const noProfile = !profile;

  const wordCount = editedBody ? editedBody.trim().split(/\s+/).filter(Boolean).length : 0;
  const readingTimeSec = Math.ceil(wordCount / 3);
  const readingTimeLabel = readingTimeSec < 60 ? `${readingTimeSec}s read` : `${Math.ceil(readingTimeSec / 60)}m read`;

  const emailQuality = (() => {
    if (!editedBody) return null;
    const bodyLower = editedBody.toLowerCase();
    const founderFirst = (selectedFounder?.name || '').split(' ')[0].toLowerCase();
    const companyLower = (selectedFounder?.startup?.name || '').toLowerCase();

    const lengthScore = wordCount >= 120 && wordCount <= 220 ? 25 : wordCount >= 80 && wordCount <= 280 ? 15 : 5;
    const specificityScore = (founderFirst && bodyLower.includes(founderFirst) ? 10 : 0) +
      (companyLower && bodyLower.includes(companyLower) ? 15 : 0);
    const ctaScore = /\?|15.min|20.min|chat|call|talk|connect|conversation|brief/.test(bodyLower) ? 25 : 0;
    const concisenessScore = wordCount <= 200 ? 15 : wordCount <= 250 ? 8 : 0;
    const closingScore = /(thanks|regards|best|cheers)/i.test(editedBody) ? 10 : 0;
    const total = Math.min(lengthScore + specificityScore + ctaScore + concisenessScore + closingScore, 100);

    return {
      total,
      label: total >= 80 ? 'Send-ready' : total >= 60 ? 'Good' : total >= 40 ? 'Needs work' : 'Too generic',
      color: total >= 80 ? 'text-success' : total >= 60 ? 'text-accent' : total >= 40 ? 'text-warning' : 'text-error',
      bgColor: total >= 80 ? 'bg-success/10 border-success/20' : total >= 60 ? 'bg-accent/10 border-accent/20' : total >= 40 ? 'bg-warning/10 border-warning/20' : 'bg-error/10 border-error/20',
      breakdown: [
        { label: 'Length', score: lengthScore, max: 25, tip: `${wordCount} words (ideal: 120–220)` },
        { label: 'Specificity', score: specificityScore, max: 25, tip: 'Names founder + company' },
        { label: 'Clear ask', score: ctaScore, max: 25, tip: 'Has a specific call to action' },
        { label: 'Conciseness', score: concisenessScore, max: 15, tip: 'Under 200 words is ideal' },
        { label: 'Closing', score: closingScore, max: 10, tip: 'Professional sign-off present' },
      ],
    };
  })();

  const handleCopy = () => {
    const text = `Subject: ${editedSubject}\n\n${editedBody}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="min-h-screen">
      <TopBar
        title="Email Studio"
        subtitle="Craft AI-powered cold emails"
        actions={
          currentDraft && isDirty ? (
            <Button variant="primary" size="sm" loading={saving} onClick={handleSave}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Save draft
            </Button>
          ) : null
        }
      />

      {noProfile && (
        <div className="p-6">
          <div className="flex items-center gap-3 bg-warning/5 border border-warning/20 rounded-lg p-4">
            <AlertCircle className="w-4 h-4 text-warning flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text-primary">Profile required</p>
              <p className="text-xs text-text-secondary mt-0.5">
                Complete your profile to generate personalized emails.
              </p>
            </div>
            <Link href="/profile">
              <Button variant="outline" size="sm">Complete Profile</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Toast */}
      {(error || success) && (
        <div className="px-6 pt-4">
          {error && (
            <div className="flex items-center gap-2 bg-error/5 border border-error/20 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 text-error" />
              <p className="text-sm text-error">{error}</p>
              <button onClick={() => setError(null)} className="ml-auto text-error/60 hover:text-error">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 bg-success/5 border border-success/20 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <p className="text-sm text-success">{success}</p>
            </div>
          )}
        </div>
      )}

      <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left panel: Founder selector */}
        <div className="lg:col-span-1 space-y-3">
          <div className="bg-surface border border-border rounded-lg overflow-hidden">
            <div className="p-3 border-b border-border">
              <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">
                Select Founder
              </p>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary pointer-events-none" />
                <input
                  value={founderSearch}
                  onChange={(e) => setFounderSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-8 pr-3 py-1.5 bg-surface-elevated border border-border rounded text-xs text-text-primary placeholder:text-[#444] focus:outline-none focus:border-accent/40"
                />
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto">
              {filteredFounders.length === 0 ? (
                <div className="p-4 text-center text-xs text-text-secondary">
                  {founders.length === 0 ? 'No founders loaded' : 'No matches found'}
                </div>
              ) : (
                filteredFounders.slice(0, 20).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFounder(f)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-surface-elevated transition-colors border-b border-border/50 last:border-0 ${
                      selectedFounder?.id === f.id ? 'bg-accent/5 border-l-2 border-l-accent' : ''
                    }`}
                  >
                    <FounderAvatar name={f.name} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-text-primary truncate">{f.name}</p>
                      <p className="text-2xs text-text-secondary truncate">
                        {f.role} · {f.startup?.name}
                      </p>
                    </div>
                    {f.match_score !== undefined && f.match_score > 0 && (
                      <span
                        className={`text-2xs font-semibold ${
                          f.match_score >= 80
                            ? 'text-success'
                            : f.match_score >= 50
                            ? 'text-warning'
                            : 'text-text-secondary'
                        }`}
                      >
                        {f.match_score}%
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Generate button */}
          <Button
            variant="primary"
            size="md"
            className="w-full"
            loading={generating}
            disabled={!selectedFounder || !profile}
            onClick={handleGenerate}
          >
            <Sparkles className="w-4 h-4" />
            {currentDraft && selectedFounder
              ? 'Regenerate Email'
              : 'Generate Email'}
          </Button>

          {/* Context panel */}
          {currentDraft?.match_context && Object.keys(currentDraft.match_context).length > 0 && (
            <div className="bg-surface border border-border rounded-lg p-3">
              <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">
                Personalization Used
              </p>
              <div className="space-y-1.5">
                {Object.entries(currentDraft.match_context).slice(0, 5).map(([key, value]) => (
                  <div key={key} className="flex items-start gap-1.5">
                    <Zap className="w-3 h-3 text-accent flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-2xs text-text-secondary capitalize">
                        {key.replace(/_/g, ' ')}:{' '}
                      </span>
                      <span className="text-2xs text-text-primary">
                        {typeof value === 'string'
                          ? value
                          : Array.isArray(value)
                          ? (value as string[]).slice(0, 2).join(', ')
                          : String(value)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right panel: Email editor */}
        <div className="lg:col-span-2 space-y-3">
          {currentDraft ? (
            <>
              <div className="bg-surface border border-border rounded-lg overflow-hidden">
                {/* Editor toolbar */}
                <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-surface">
                  <span className="text-xs text-text-secondary">
                    Draft for{' '}
                    <span className="text-text-primary font-medium">
                      {selectedFounder?.name || currentDraft.founder?.name}
                    </span>
                  </span>
                  <StatusBadge status={currentDraft.status === 'draft' ? 'drafted' : currentDraft.status === 'sent_test' ? 'sent_test' : 'drafted'} />
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      onClick={() => setPreviewMode(!previewMode)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${
                        previewMode
                          ? 'bg-accent/10 text-accent border border-accent/20'
                          : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'
                      }`}
                    >
                      {previewMode ? <Edit3 className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {previewMode ? 'Edit' : 'Preview'}
                    </button>
                    <Button variant="ghost" size="xs" onClick={handleGenerate} loading={generating}>
                      <RefreshCw className="w-3 h-3" />
                      Regenerate
                    </Button>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  {/* Subject */}
                  <div>
                    <label className="block text-xs text-text-secondary mb-1">Subject</label>
                    {previewMode ? (
                      <p className="text-sm font-medium text-text-primary py-1">{editedSubject}</p>
                    ) : (
                      <>
                        <input
                          value={editedSubject}
                          onChange={(e) => {
                            setEditedSubject(e.target.value);
                            setIsDirty(true);
                          }}
                          className="w-full px-3 py-2 bg-surface-elevated border border-border rounded-md text-sm text-text-primary focus:outline-none focus:border-accent/50"
                        />
                        {subjectAlternatives.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5 items-center">
                            <span className="text-2xs text-[#555]">Try:</span>
                            {subjectAlternatives.map((alt, i) => (
                              <button
                                key={i}
                                onClick={() => { setEditedSubject(alt); setIsDirty(true); }}
                                className="text-2xs px-2 py-0.5 rounded-full border border-border bg-surface-elevated text-text-secondary hover:border-accent/40 hover:text-accent transition-colors"
                              >
                                {alt}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Body */}
                  <div>
                    <label className="block text-xs text-text-secondary mb-1">Message</label>
                    {previewMode ? (
                      <div
                        className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap min-h-64 py-2"
                        style={{ fontFamily: 'monospace' }}
                      >
                        {editedBody}
                      </div>
                    ) : (
                      <textarea
                        value={editedBody}
                        onChange={(e) => {
                          setEditedBody(e.target.value);
                          setIsDirty(true);
                        }}
                        rows={16}
                        className="w-full px-3 py-2 bg-surface-elevated border border-border rounded-md text-sm text-text-primary focus:outline-none focus:border-accent/50 resize-none font-mono leading-relaxed"
                      />
                    )}
                  </div>
                </div>

                {/* Quality score bar */}
                {emailQuality && (
                  <div className="border-t border-border">
                    <div className="flex items-center gap-3 px-4 py-2 bg-surface-elevated/40">
                      <span className="text-2xs text-text-secondary">{wordCount} words · {readingTimeLabel}</span>
                      <span className="text-[#333]">·</span>
                      <button
                        onClick={() => setShowQualityBreakdown(!showQualityBreakdown)}
                        className={`flex items-center gap-1.5 text-2xs font-semibold ${emailQuality.color} hover:opacity-80 transition-opacity`}
                      >
                        <span className="w-5 h-5 rounded-full border flex items-center justify-center text-2xs font-bold" style={{ borderColor: 'currentColor' }}>
                          {emailQuality.total}
                        </span>
                        {emailQuality.label}
                        <ChevronDown className={`w-3 h-3 transition-transform ${showQualityBreakdown ? 'rotate-180' : ''}`} />
                      </button>
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          onClick={handleCopy}
                          className="flex items-center gap-1 text-2xs text-text-secondary hover:text-text-primary transition-colors px-2 py-1 rounded hover:bg-surface"
                        >
                          {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    {showQualityBreakdown && (
                      <div className={`mx-4 mb-3 rounded-lg border p-3 ${emailQuality.bgColor}`}>
                        <p className="text-2xs font-semibold text-text-secondary mb-2">Score breakdown</p>
                        <div className="space-y-1.5">
                          {emailQuality.breakdown.map(({ label, score, max, tip }) => (
                            <div key={label} className="flex items-center gap-2">
                              <span className="text-2xs text-text-secondary w-20 flex-shrink-0">{label}</span>
                              <div className="flex-1 h-1 bg-surface-elevated rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${score === max ? 'bg-success/60' : score > 0 ? 'bg-accent/60' : 'bg-error/30'}`}
                                  style={{ width: `${(score / max) * 100}%` }}
                                />
                              </div>
                              <span className="text-2xs text-text-secondary w-10 text-right">{score}/{max}</span>
                              <span className="text-2xs text-[#555] hidden sm:block">{tip}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Action bar */}
                <div className="flex items-center gap-2 px-4 py-3 border-t border-border bg-surface">
                  {isDirty && (
                    <Button variant="secondary" size="sm" loading={saving} onClick={handleSave}>
                      Save Draft
                    </Button>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setShowSendDialog(true)}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Test Email
                    </Button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-surface border border-border rounded-lg flex flex-col items-center justify-center py-20 text-center">
              <div className="w-14 h-14 rounded-xl bg-surface-elevated border border-border flex items-center justify-center mb-4">
                <Mail className="w-6 h-6 text-[#333]" />
              </div>
              <p className="text-base font-semibold text-text-primary mb-1">No email draft yet</p>
              <p className="text-sm text-text-secondary">
                {selectedFounder
                  ? `Select "${selectedFounder.name}" and click Generate Email`
                  : 'Select a founder from the list and generate a personalized email'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Drafts table */}
      <div className="px-6 pb-6">
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-text-secondary" />
              All Drafts
              <span className="text-xs text-text-secondary font-normal">({allDrafts.length})</span>
            </h3>
          </div>
          {draftsLoading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 bg-surface-elevated rounded animate-pulse" />
              ))}
            </div>
          ) : allDrafts.length === 0 ? (
            <div className="p-8 text-center text-sm text-text-secondary">
              No drafts yet. Generate your first email above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {['Founder', 'Company', 'Subject', 'Status', 'Created', ''].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-2.5 text-left text-xs font-medium text-text-secondary"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allDrafts.map((draft) => (
                    <tr
                      key={draft.id}
                      className={`border-b border-border/50 last:border-0 hover:bg-surface-elevated/50 cursor-pointer transition-colors ${
                        currentDraft?.id === draft.id ? 'bg-accent/3' : ''
                      }`}
                      onClick={() => loadDraft(draft)}
                    >
                      <td className="px-4 py-2.5 text-sm text-text-primary font-medium">
                        {draft.founder?.name || `Founder #${draft.founder_id}`}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-text-secondary">
                        {draft.founder?.startup?.name || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-text-secondary max-w-[220px] truncate">
                        {draft.subject}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge
                          status={
                            draft.status === 'draft'
                              ? 'drafted'
                              : draft.status === 'sent_test'
                              ? 'sent_test'
                              : 'drafted'
                          }
                        />
                      </td>
                      <td className="px-4 py-2.5 text-xs text-text-secondary">
                        {new Date(draft.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="text-xs text-accent">Load →</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Send test dialog */}
      {showSendDialog && (
        <SendTestDialog
          onConfirm={handleSendTest}
          onCancel={() => { setShowSendDialog(false); setSendDialogError(null); }}
          loading={sendingTest}
          error={sendDialogError}
        />
      )}
    </div>
  );
}

export default function EmailStudioPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin w-6 h-6 border-2 border-accent border-t-transparent rounded-full" /></div>}>
      <EmailStudioContent />
    </Suspense>
  );
}
