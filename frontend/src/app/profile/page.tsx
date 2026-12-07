'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import {
  Upload,
  FileText,
  User,
  Briefcase,
  GraduationCap,
  Code,
  Star,
  Tag,
  Edit3,
  Check,
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Profile } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { TopBar } from '@/components/layout/TopBar';

function AvatarInitials({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  return (
    <div className="w-16 h-16 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-xl font-semibold text-accent">
      {initials}
    </div>
  );
}

function SkillTag({
  skill,
  onRemove,
  editing,
}: {
  skill: string;
  onRemove?: () => void;
  editing: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-accent/8 text-accent border border-accent/15">
      {skill}
      {editing && onRemove && (
        <button
          onClick={onRemove}
          className="hover:text-error transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </span>
  );
}

function AddTagInput({
  onAdd,
  placeholder,
}: {
  onAdd: (value: string) => void;
  placeholder: string;
}) {
  const [value, setValue] = useState('');
  return (
    <div className="inline-flex items-center gap-1">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && value.trim()) {
            onAdd(value.trim());
            setValue('');
          }
        }}
        className="text-xs px-2 py-1 rounded-md border border-dashed border-border bg-transparent text-text-primary placeholder:text-[#444] focus:outline-none focus:border-accent/50 w-28"
      />
      <button
        onClick={() => {
          if (value.trim()) {
            onAdd(value.trim());
            setValue('');
          }
        }}
        className="text-text-secondary hover:text-accent transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [editData, setEditData] = useState<Partial<Profile>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.profile.get();
      setProfile(data);
      setEditData(data);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleFile = async (file: File) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'doc'].includes(ext || '')) {
      setError('Only PDF and DOCX files are supported');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const response: any = await api.profile.uploadResume(file);
      const extracted = response.extracted_data ?? response;

      // Build profile data from extracted fields
      const profileData = {
        name: extracted.name || '',
        email: extracted.email || '',
        headline: extracted.headline || extracted.name || '',
        summary: extracted.summary || '',
        skills: extracted.skills || [],
        education: extracted.education || [],
        experience: extracted.experience || [],
        projects: extracted.projects || [],
        interests: extracted.interests || [],
        achievements: extracted.achievements || [],
      };

      // Create or update profile
      let savedProfile;
      if (profile?.id) {
        savedProfile = await api.profile.update(profile.id, profileData);
      } else {
        savedProfile = await api.profile.create(profileData);
      }
      setProfile(savedProfile);
      setEditData(savedProfile);
      setEditing(true);
      setSuccess('Resume parsed! Review and save your profile.');
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      setError('Failed to parse resume. Please try again or build profile manually.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await api.profile.update(profile.id, editData);
      setProfile(updated);
      setEditData(updated);
      setEditing(false);
      setSuccess('Profile saved successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError('Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateManual = async () => {
    setSaving(true);
    try {
      const data = await api.profile.create({
        name: 'Your Name',
        email: 'your@email.com',
        headline: 'Your Headline',
        summary: '',
        skills: [],
        education: [],
        experience: [],
        projects: [],
        interests: [],
        achievements: [],
      });
      setProfile(data);
      setEditData(data);
      setEditing(true);
    } catch {
      setError('Failed to create profile. Make sure the backend is running.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <TopBar title="My Profile" subtitle="Your professional profile" />
        <div className="p-6 max-w-3xl mx-auto space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-surface border border-border rounded-lg p-5 animate-pulse">
              <div className="h-4 bg-surface-elevated rounded w-32 mb-3" />
              <div className="h-3 bg-surface-elevated rounded w-full mb-2" />
              <div className="h-3 bg-surface-elevated rounded w-3/4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Empty state
  if (!profile) {
    return (
      <div className="min-h-screen">
        <TopBar title="My Profile" subtitle="Upload your resume to get started" />
        <div className="p-6 max-w-2xl mx-auto">
          {error && (
            <div className="flex items-center gap-2 bg-error/5 border border-error/20 rounded-lg p-3 mb-4">
              <AlertCircle className="w-4 h-4 text-error" />
              <p className="text-sm text-error">{error}</p>
            </div>
          )}

          {/* Upload zone */}
          <div
            className={`mt-8 rounded-xl border-2 border-dashed p-12 text-center transition-all duration-200 cursor-pointer ${
              dragOver
                ? 'border-accent bg-accent/5'
                : 'border-border hover:border-[#3a3a3a] hover:bg-surface'
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.docx,.doc"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
                <p className="text-sm text-text-secondary">Parsing your resume with AI...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-surface-elevated border border-border flex items-center justify-center">
                  <FileText className="w-6 h-6 text-text-secondary" />
                </div>
                <div>
                  <p className="text-base font-semibold text-text-primary">Upload your resume</p>
                  <p className="text-sm text-text-secondary mt-1">
                    Drag & drop your PDF or DOCX file here
                  </p>
                  <p className="text-xs text-[#555] mt-1">or click to browse</p>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs text-[#444] px-2 py-0.5 bg-surface-elevated rounded border border-border">PDF</span>
                  <span className="text-xs text-[#444] px-2 py-0.5 bg-surface-elevated rounded border border-border">DOCX</span>
                  <span className="text-xs text-[#444] px-2 py-0.5 bg-surface-elevated rounded border border-border">DOC</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 mt-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-text-secondary">or</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <div className="mt-4 text-center">
            <Button
              variant="secondary"
              onClick={handleCreateManual}
              loading={saving}
            >
              <User className="w-4 h-4" />
              Build profile manually
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Profile filled state
  const completeness = profile.profile_completeness ?? 0;

  return (
    <div className="min-h-screen">
      <TopBar
        title="My Profile"
        subtitle={`${completeness}% complete`}
        actions={
          editing ? (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setEditData(profile); }}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" loading={saving} onClick={handleSave}>
                <Check className="w-3.5 h-3.5" />
                Save changes
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profile
            </Button>
          )
        }
      />

      <div className="p-6 max-w-3xl mx-auto space-y-4">
        {/* Toast */}
        {success && (
          <div className="flex items-center gap-2 bg-success/5 border border-success/20 rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 text-success" />
            <p className="text-sm text-success">{success}</p>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 bg-error/5 border border-error/20 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 text-error" />
            <p className="text-sm text-error">{error}</p>
          </div>
        )}

        {/* Header */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <div className="flex items-start gap-4">
            <AvatarInitials name={profile.name || 'U'} />
            <div className="flex-1 min-w-0">
              {editing ? (
                <div className="space-y-2">
                  <input
                    value={editData.name ?? ''}
                    onChange={(e) => setEditData((d) => ({ ...d, name: e.target.value }))}
                    className="text-xl font-semibold text-text-primary bg-surface-elevated border border-border rounded-md px-3 py-1.5 w-full focus:outline-none focus:border-accent/50"
                  />
                  <input
                    value={editData.email ?? ''}
                    onChange={(e) => setEditData((d) => ({ ...d, email: e.target.value }))}
                    placeholder="Email"
                    className="text-sm text-text-secondary bg-surface-elevated border border-border rounded-md px-3 py-1.5 w-full focus:outline-none focus:border-accent/50"
                  />
                  <input
                    value={editData.headline ?? ''}
                    onChange={(e) => setEditData((d) => ({ ...d, headline: e.target.value }))}
                    placeholder="Headline"
                    className="text-sm text-text-secondary bg-surface-elevated border border-border rounded-md px-3 py-1.5 w-full focus:outline-none focus:border-accent/50"
                  />
                </div>
              ) : (
                <>
                  <h2 className="text-xl font-semibold text-text-primary">{profile.name}</h2>
                  <p className="text-sm text-text-secondary mt-0.5">{profile.email}</p>
                  {profile.headline && (
                    <p className="text-sm text-text-primary mt-1">{profile.headline}</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Completeness bar */}
          <div className="mt-4">
            <div className="flex justify-between text-xs text-text-secondary mb-1.5">
              <span>Profile completeness</span>
              <span>{completeness}%</span>
            </div>
            <div className="h-1.5 bg-surface-elevated rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  completeness >= 70 ? 'bg-success' : completeness >= 40 ? 'bg-warning' : 'bg-error'
                }`}
                style={{ width: `${completeness}%` }}
              />
            </div>
          </div>

          {/* Summary */}
          {editing ? (
            <textarea
              value={editData.summary ?? ''}
              onChange={(e) => setEditData((d) => ({ ...d, summary: e.target.value }))}
              placeholder="Professional summary..."
              rows={3}
              className="mt-3 w-full text-sm text-text-secondary bg-surface-elevated border border-border rounded-md px-3 py-2 focus:outline-none focus:border-accent/50 resize-none"
            />
          ) : profile.summary ? (
            <p className="mt-3 text-sm text-text-secondary leading-relaxed">{profile.summary}</p>
          ) : null}
        </div>

        {/* Skills */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
            <Code className="w-4 h-4 text-accent" />
            Skills
          </h3>
          <div className="flex flex-wrap gap-2">
            {(editing ? editData.skills : profile.skills)?.map((skill, i) => (
              <SkillTag
                key={i}
                skill={skill}
                editing={editing}
                onRemove={() =>
                  setEditData((d) => ({
                    ...d,
                    skills: d.skills?.filter((_, idx) => idx !== i),
                  }))
                }
              />
            ))}
            {editing && (
              <AddTagInput
                placeholder="Add skill..."
                onAdd={(v) =>
                  setEditData((d) => ({
                    ...d,
                    skills: [...(d.skills || []), v],
                  }))
                }
              />
            )}
            {!editing && (!profile.skills || profile.skills.length === 0) && (
              <p className="text-xs text-text-secondary">No skills added yet</p>
            )}
          </div>
        </div>

        {/* Experience */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-accent" />
            Experience
          </h3>
          <div className="space-y-3">
            {(editing ? editData.experience : profile.experience)?.map((exp, i) => (
              <div key={i} className="border-l-2 border-border pl-3">
                {editing ? (
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        value={exp.role}
                        onChange={(e) => {
                          const arr = [...(editData.experience || [])];
                          arr[i] = { ...arr[i], role: e.target.value };
                          setEditData((d) => ({ ...d, experience: arr }));
                        }}
                        placeholder="Role"
                        className="flex-1 text-sm text-text-primary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50"
                      />
                      <input
                        value={exp.company}
                        onChange={(e) => {
                          const arr = [...(editData.experience || [])];
                          arr[i] = { ...arr[i], company: e.target.value };
                          setEditData((d) => ({ ...d, experience: arr }));
                        }}
                        placeholder="Company"
                        className="flex-1 text-sm text-text-secondary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50"
                      />
                      <button
                        onClick={() =>
                          setEditData((d) => ({
                            ...d,
                            experience: d.experience?.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-text-secondary hover:text-error transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      value={exp.duration}
                      onChange={(e) => {
                        const arr = [...(editData.experience || [])];
                        arr[i] = { ...arr[i], duration: e.target.value };
                        setEditData((d) => ({ ...d, experience: arr }));
                      }}
                      placeholder="Duration"
                      className="text-xs text-text-secondary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50 w-full"
                    />
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-medium text-text-primary">{exp.role}</p>
                    <p className="text-sm text-text-secondary">{exp.company}</p>
                    {exp.duration && (
                      <p className="text-xs text-[#555] mt-0.5">{exp.duration}</p>
                    )}
                    {exp.description && (
                      <p className="text-xs text-text-secondary mt-1 leading-relaxed">{exp.description}</p>
                    )}
                  </>
                )}
              </div>
            ))}
            {editing && (
              <button
                onClick={() =>
                  setEditData((d) => ({
                    ...d,
                    experience: [
                      ...(d.experience || []),
                      { role: '', company: '', duration: '', description: '' },
                    ],
                  }))
                }
                className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-accent transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add experience
              </button>
            )}
            {!editing && (!profile.experience || profile.experience.length === 0) && (
              <p className="text-xs text-text-secondary">No experience added yet</p>
            )}
          </div>
        </div>

        {/* Education */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-accent" />
            Education
          </h3>
          <div className="space-y-3">
            {(editing ? editData.education : profile.education)?.map((edu, i) => (
              <div key={i} className="border-l-2 border-border pl-3">
                {editing ? (
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        value={edu.institution}
                        onChange={(e) => {
                          const arr = [...(editData.education || [])];
                          arr[i] = { ...arr[i], institution: e.target.value };
                          setEditData((d) => ({ ...d, education: arr }));
                        }}
                        placeholder="Institution"
                        className="flex-1 text-sm text-text-primary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50"
                      />
                      <button
                        onClick={() =>
                          setEditData((d) => ({
                            ...d,
                            education: d.education?.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-text-secondary hover:text-error transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={edu.degree}
                        onChange={(e) => {
                          const arr = [...(editData.education || [])];
                          arr[i] = { ...arr[i], degree: e.target.value };
                          setEditData((d) => ({ ...d, education: arr }));
                        }}
                        placeholder="Degree"
                        className="flex-1 text-sm text-text-secondary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50"
                      />
                      <input
                        value={edu.year}
                        onChange={(e) => {
                          const arr = [...(editData.education || [])];
                          arr[i] = { ...arr[i], year: e.target.value };
                          setEditData((d) => ({ ...d, education: arr }));
                        }}
                        placeholder="Year"
                        className="w-20 text-sm text-text-secondary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-medium text-text-primary">{edu.institution}</p>
                    <p className="text-sm text-text-secondary">{edu.degree}</p>
                    {edu.year && <p className="text-xs text-[#555] mt-0.5">{edu.year}</p>}
                  </>
                )}
              </div>
            ))}
            {editing && (
              <button
                onClick={() =>
                  setEditData((d) => ({
                    ...d,
                    education: [
                      ...(d.education || []),
                      { institution: '', degree: '', year: '' },
                    ],
                  }))
                }
                className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-accent transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add education
              </button>
            )}
            {!editing && (!profile.education || profile.education.length === 0) && (
              <p className="text-xs text-text-secondary">No education added yet</p>
            )}
          </div>
        </div>

        {/* Projects */}
        {(profile.projects?.length > 0 || editing) && (
          <div className="bg-surface border border-border rounded-lg p-5">
            <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
              <Star className="w-4 h-4 text-accent" />
              Projects
            </h3>
            <div className="space-y-3">
              {(editing ? editData.projects : profile.projects)?.map((proj, i) => (
                <div key={i} className="border-l-2 border-border pl-3">
                  {editing ? (
                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <input
                          value={proj.name}
                          onChange={(e) => {
                            const arr = [...(editData.projects || [])];
                            arr[i] = { ...arr[i], name: e.target.value };
                            setEditData((d) => ({ ...d, projects: arr }));
                          }}
                          placeholder="Project name"
                          className="flex-1 text-sm text-text-primary bg-surface-elevated border border-border rounded px-2 py-1 focus:outline-none focus:border-accent/50"
                        />
                        <button
                          onClick={() =>
                            setEditData((d) => ({
                              ...d,
                              projects: d.projects?.filter((_, idx) => idx !== i),
                            }))
                          }
                          className="text-text-secondary hover:text-error transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-text-primary">{proj.name}</p>
                      {proj.description && (
                        <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{proj.description}</p>
                      )}
                      {proj.tech?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {proj.tech.map((t, j) => (
                            <span key={j} className="text-2xs px-1.5 py-0.5 bg-surface-elevated border border-border rounded text-text-secondary">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
              {editing && (
                <button
                  onClick={() =>
                    setEditData((d) => ({
                      ...d,
                      projects: [
                        ...(d.projects || []),
                        { name: '', description: '', tech: [] },
                      ],
                    }))
                  }
                  className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-accent transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add project
                </button>
              )}
            </div>
          </div>
        )}

        {/* Interests */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
            <Tag className="w-4 h-4 text-accent" />
            Interests
          </h3>
          <div className="flex flex-wrap gap-2">
            {(editing ? editData.interests : profile.interests)?.map((interest, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-surface-elevated text-text-secondary border border-border"
              >
                {interest}
                {editing && (
                  <button
                    onClick={() =>
                      setEditData((d) => ({
                        ...d,
                        interests: d.interests?.filter((_, idx) => idx !== i),
                      }))
                    }
                    className="hover:text-error transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
            {editing && (
              <AddTagInput
                placeholder="Add interest..."
                onAdd={(v) =>
                  setEditData((d) => ({
                    ...d,
                    interests: [...(d.interests || []), v],
                  }))
                }
              />
            )}
            {!editing && (!profile.interests || profile.interests.length === 0) && (
              <p className="text-xs text-text-secondary">No interests added yet</p>
            )}
          </div>
        </div>

        {/* Re-upload resume */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-2">Re-upload Resume</h3>
          <p className="text-xs text-text-secondary mb-3">
            Upload a new resume to re-extract your profile data.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            loading={uploading}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Resume
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.docx,.doc"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </div>
      </div>
    </div>
  );
}
