'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Filter,
  Search,
  Edit3,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  ChevronDown,
  ArrowRight,
  StickyNote,
  ExternalLink,
  CornerDownRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { OutreachRecord, Founder } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { TopBar } from '@/components/layout/TopBar';

type OutreachStatus = OutreachRecord['status'];

const STATUS_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'discovered', label: 'Discovered' },
  { key: 'drafted', label: 'Drafted' },
  { key: 'sent_test', label: 'Sent Test' },
  { key: 'replied', label: 'Replied' },
  { key: 'interested', label: 'Interested' },
];

const STATUS_OPTIONS: OutreachStatus[] = [
  'discovered',
  'drafted',
  'sent_test',
  'followed_up',
  'replied',
  'interested',
  'not_interested',
  'archived',
];

function StatusDropdown({
  current,
  onChange,
}: {
  current: OutreachStatus;
  onChange: (s: OutreachStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 hover:opacity-80 transition-opacity"
      >
        <StatusBadge status={current} />
        <ChevronDown className="w-3 h-3 text-text-secondary" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-20 bg-surface-elevated border border-border rounded-lg shadow-xl min-w-40 overflow-hidden animate-slide-up">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s}
                className={`w-full flex items-center px-3 py-2 hover:bg-surface transition-colors ${
                  s === current ? 'bg-accent/5' : ''
                }`}
                onClick={() => {
                  onChange(s);
                  setOpen(false);
                }}
              >
                <StatusBadge status={s} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function FounderAvatar({ name }: { name: string }) {
  const colors = ['bg-blue-500/20 text-blue-400', 'bg-accent/20 text-accent', 'bg-green-500/20 text-green-400', 'bg-orange-500/20 text-orange-400', 'bg-pink-500/20 text-pink-400'];
  const index = name.charCodeAt(0) % colors.length;
  const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  return (
    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${colors[index]}`}>
      {initials}
    </div>
  );
}

function AddFounderModal({
  founders,
  onAdd,
  onClose,
}: {
  founders: Founder[];
  onAdd: (founderId: number) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const filtered = founders.filter(
    (f) =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.startup?.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 bg-surface-elevated border border-border rounded-xl w-full max-w-md mx-4 shadow-2xl animate-slide-up overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-text-primary">Add to Outreach</h3>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3 border-b border-border">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search founders..."
              className="w-full pl-8 pr-3 py-1.5 bg-surface border border-border rounded text-sm text-text-primary placeholder:text-[#444] focus:outline-none focus:border-accent/40"
              autoFocus
            />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto">
          {filtered.slice(0, 15).map((f) => (
            <button
              key={f.id}
              onClick={async () => {
                setLoading(true);
                await onAdd(f.id);
                setLoading(false);
                onClose();
              }}
              disabled={loading}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-surface transition-colors border-b border-border/50 last:border-0"
            >
              <FounderAvatar name={f.name} />
              <div className="flex-1 text-left">
                <p className="text-sm text-text-primary font-medium">{f.name}</p>
                <p className="text-xs text-text-secondary">{f.role} · {f.startup?.name}</p>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-text-secondary" />
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="p-4 text-center text-sm text-text-secondary">No founders found</p>
          )}
        </div>
      </div>
    </div>
  );
}

function FollowUpButton({ draftId }: { draftId: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleFollowUp = async () => {
    setLoading(true);
    try {
      const result = await api.email.generateFollowup(draftId);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newDraftId = (result as any).draft?.id;
      if (newDraftId) {
        router.push(`/email-studio?draft_id=${newDraftId}`);
      }
    } catch {
      // fallback: open email studio
      router.push(`/email-studio`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleFollowUp}
      disabled={loading}
      className="flex items-center gap-1 text-2xs text-text-secondary hover:text-accent transition-colors"
    >
      <CornerDownRight className="w-2.5 h-2.5" />
      {loading ? 'Generating...' : 'Follow-up →'}
    </button>
  );
}

export default function OutreachPage() {
  const [records, setRecords] = useState<OutreachRecord[]>([]);
  const [founders, setFounders] = useState<Founder[]>([]);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingNotes, setEditingNotes] = useState<{ id: number; value: string } | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [outreachData, foundersData, profileData] = await Promise.allSettled([
        api.outreach.list(),
        api.discover.founders({ limit: 100 }),
        api.profile.get(),
      ]);
      if (outreachData.status === 'fulfilled') setRecords(outreachData.value);
      if (foundersData.status === 'fulfilled') setFounders(foundersData.value.results);
      if (profileData.status === 'fulfilled') setProfileId(profileData.value.id);
    } catch {
      setError('Failed to load outreach data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStatusChange = async (id: number, status: OutreachStatus) => {
    try {
      const updated = await api.outreach.update(id, { status });
      setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, ...updated } : r)));
    } catch {
      setError('Failed to update status.');
    }
  };

  const handleSaveNotes = async () => {
    if (!editingNotes) return;
    setSavingNotes(true);
    try {
      await api.outreach.update(editingNotes.id, { notes: editingNotes.value });
      setRecords((prev) =>
        prev.map((r) => (r.id === editingNotes.id ? { ...r, notes: editingNotes.value } : r))
      );
      setEditingNotes(null);
      setSuccess('Notes saved!');
      setTimeout(() => setSuccess(null), 2000);
    } catch {
      setError('Failed to save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddOutreach = async (founderId: number) => {
    try {
      const record = await api.outreach.create({ profile_id: profileId ?? 1, founder_id: founderId, status: 'discovered' });
      await fetchData();
      setSuccess('Added to outreach!');
      setTimeout(() => setSuccess(null), 2000);
    } catch {
      setError('Failed to add to outreach.');
    }
  };

  const filteredRecords = records.filter((r) => {
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    const matchSearch =
      !search ||
      r.founder?.name?.toLowerCase().includes(search.toLowerCase()) ||
      r.founder?.startup?.name?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  // Status counts
  const statusCounts = STATUS_TABS.reduce(
    (acc, tab) => ({
      ...acc,
      [tab.key]: tab.key === 'all' ? records.length : records.filter((r) => r.status === tab.key).length,
    }),
    {} as Record<string, number>
  );

  return (
    <div className="min-h-screen">
      <TopBar
        title="Outreach CRM"
        subtitle={`${records.length} tracked contacts`}
        actions={
          <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="w-3.5 h-3.5" />
            Add Founder
          </Button>
        }
      />

      <div className="p-6 space-y-4">
        {/* Pipeline stages mini-bar */}
        {!loading && records.length > 0 && (
          <div className="bg-surface border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-3.5 h-3.5 text-text-secondary" />
              <span className="text-xs font-semibold text-text-primary">Pipeline</span>
            </div>
            <div className="flex gap-2 flex-wrap">
              {[
                { label: 'Discovered', key: 'discovered', color: 'bg-blue-500/20 text-blue-400 border-blue-500/20' },
                { label: 'Drafted', key: 'drafted', color: 'bg-warning/20 text-warning border-warning/20' },
                { label: 'Sent Test', key: 'sent_test', color: 'bg-accent/20 text-accent border-accent/20' },
                { label: 'Followed Up', key: 'followed_up', color: 'bg-purple-500/20 text-purple-400 border-purple-500/20' },
                { label: 'Replied', key: 'replied', color: 'bg-success/20 text-success border-success/20' },
                { label: 'Interested', key: 'interested', color: 'bg-green-400/20 text-green-400 border-green-400/20' },
              ].map(({ label, key, color }) => {
                const count = records.filter((r) => r.status === key).length;
                if (count === 0) return null;
                return (
                  <button
                    key={key}
                    onClick={() => setStatusFilter(key)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-all ${color} ${statusFilter === key ? 'ring-1 ring-current' : 'opacity-70 hover:opacity-100'}`}
                  >
                    {label}
                    <span className="font-bold">{count}</span>
                  </button>
                );
              })}
              <div className="ml-auto flex items-center gap-1 text-xs text-text-secondary">
                <span className="font-semibold text-text-primary">{records.length}</span>
                <span>total</span>
              </div>
            </div>
          </div>
        )}

        {/* Toasts */}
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

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by founder name or company..."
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

        {/* Status tabs */}
        <div className="flex gap-1 overflow-x-auto">
          {STATUS_TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === key
                  ? 'bg-accent/10 text-accent border border-accent/20'
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'
              }`}
            >
              {label}
              {statusCounts[key] > 0 && (
                <span
                  className={`text-2xs px-1.5 py-0.5 rounded-full font-medium ${
                    statusFilter === key ? 'bg-accent/20 text-accent' : 'bg-surface-elevated text-text-secondary'
                  }`}
                >
                  {statusCounts[key]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Table */}
        {loading ? (
          <div className="bg-surface border border-border rounded-lg overflow-hidden">
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 bg-surface-elevated rounded animate-pulse" />
              ))}
            </div>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-xl bg-surface-elevated border border-border flex items-center justify-center mb-3">
              <Activity className="w-6 h-6 text-[#333]" />
            </div>
            <p className="text-base font-semibold text-text-primary mb-1">No outreach tracked yet</p>
            <p className="text-sm text-text-secondary mb-4">
              {records.length === 0
                ? 'Start by discovering founders and generating emails'
                : 'No records match your current filters'}
            </p>
            {records.length === 0 && (
              <div className="flex gap-2">
                <Link href="/discover">
                  <Button variant="outline" size="sm">Discover Founders</Button>
                </Link>
                <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Manually
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-surface border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                <thead>
                  <tr className="border-b border-border">
                    {['Founder', 'Company', 'Status', 'Draft', 'Notes', 'Last Updated', 'Actions'].map(
                      (h) => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-xs font-medium text-text-secondary"
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr
                      key={record.id}
                      className="border-b border-border/50 last:border-0 hover:bg-surface-elevated/30 transition-colors"
                    >
                      {/* Founder */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <FounderAvatar name={record.founder?.name || `F${record.founder_id}`} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-text-primary truncate max-w-[140px]">
                              {record.founder?.name || `Founder #${record.founder_id}`}
                            </p>
                            <p className="text-xs text-text-secondary truncate">
                              {record.founder?.role}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Company */}
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-sm text-text-primary">{record.founder?.startup?.name || '—'}</p>
                          {record.founder?.startup?.industry && (
                            <Badge variant="default" className="mt-0.5">
                              {record.founder.startup.industry}
                            </Badge>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <StatusDropdown
                          current={record.status}
                          onChange={(s) => handleStatusChange(record.id, s)}
                        />
                      </td>

                      {/* Draft */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          {record.email_draft_id ? (
                            <Link href={`/email-studio?draft_id=${record.email_draft_id}`}>
                              <span className="text-xs text-accent hover:underline flex items-center gap-1">
                                View Draft
                                <ExternalLink className="w-2.5 h-2.5" />
                              </span>
                            </Link>
                          ) : (
                            <Link href={`/email-studio?founder_id=${record.founder_id}`}>
                              <span className="text-xs text-text-secondary hover:text-accent transition-colors">
                                Generate →
                              </span>
                            </Link>
                          )}
                          {record.email_draft_id && (record.status === 'sent_test' || record.status === 'drafted' || record.status === 'followed_up') && (
                            <FollowUpButton draftId={record.email_draft_id} />
                          )}
                        </div>
                      </td>

                      {/* Notes */}
                      <td className="px-4 py-3 max-w-[200px]">
                        {editingNotes?.id === record.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              value={editingNotes.value}
                              onChange={(e) =>
                                setEditingNotes({ ...editingNotes, value: e.target.value })
                              }
                              autoFocus
                              className="flex-1 text-xs px-2 py-1 bg-surface-elevated border border-accent/40 rounded focus:outline-none text-text-primary"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveNotes();
                                if (e.key === 'Escape') setEditingNotes(null);
                              }}
                            />
                            <button
                              onClick={handleSaveNotes}
                              disabled={savingNotes}
                              className="text-success hover:opacity-80"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingNotes(null)}
                              className="text-text-secondary hover:text-error"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 group">
                            <p className="text-xs text-text-secondary truncate">
                              {record.notes || (
                                <span className="text-[#444] italic">Add note...</span>
                              )}
                            </p>
                            <button
                              onClick={() =>
                                setEditingNotes({ id: record.id, value: record.notes || '' })
                              }
                              className="opacity-0 group-hover:opacity-100 text-text-secondary hover:text-accent transition-all"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Last Updated */}
                      <td className="px-4 py-3">
                        <span className="text-xs text-text-secondary">
                          {new Date(record.updated_at).toLocaleDateString()}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Link href={`/founders/${record.founder_id}`}>
                            <button className="text-text-secondary hover:text-accent transition-colors p-1 rounded hover:bg-accent/10">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-2 border-t border-border">
              <p className="text-xs text-text-secondary">
                Showing {filteredRecords.length} of {records.length} records
              </p>
            </div>
          </div>
        )}
      </div>

      {showAddModal && (
        <AddFounderModal
          founders={founders}
          onAdd={handleAddOutreach}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
}
