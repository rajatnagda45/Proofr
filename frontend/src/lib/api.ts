import { Profile, Founder, EmailDraft, OutreachRecord, DashboardStats } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => 'Unknown error');
    throw new Error(`HTTP ${res.status}: ${errorText}`);
  }
  return res.json();
}

// Transform flat backend founder response to Founder type
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapFounder(f: any): Founder {
  // Handle both flat (discover) and nested (single founder) formats
  if (f.founder_id !== undefined) {
    return {
      id: f.founder_id,
      startup_id: f.startup_id,
      name: f.founder_name,
      role: f.founder_role,
      email: f.founder_email ?? null,
      email_status: f.founder_email_status ?? 'none',
      linkedin_url: f.founder_linkedin ?? null,
      background_summary: f.founder_background ?? '',
      previous_companies: f.founder_previous_companies ?? [],
      education_background: f.founder_education ?? '',
      interests: f.founder_interests ?? [],
      source_url: f.source_url ?? '',
      startup: {
        id: f.startup_id,
        name: f.startup_name ?? '',
        website: f.startup_website ?? '',
        description: f.startup_description ?? '',
        industry: f.startup_industry ?? '',
        hq_city: f.startup_hq_city ?? '',
        stage: f.startup_stage ?? '',
        tech_stack: f.startup_tech_stack ?? [],
        source_url: '',
        source_verified: true,
        founded_year: f.startup_founded_year ?? 0,
        employee_count_range: f.startup_employee_count ?? '',
      },
      match_score: f.match_score,
      match_reasons: f.match_reasons,
    };
  }
  // Already in Founder format (nested, from to_dict())
  return f as Founder;
}

export const api = {
  profile: {
    get: (): Promise<Profile> =>
      fetchJSON<Profile>(`${API_BASE}/api/profile`),
    create: (data: Partial<Profile>): Promise<Profile> =>
      fetchJSON<Profile>(`${API_BASE}/api/profile/create`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: number, data: Partial<Profile>): Promise<Profile> =>
      fetchJSON<Profile>(`${API_BASE}/api/profile/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    uploadResume: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return fetch(`${API_BASE}/api/profile/upload-resume`, {
        method: 'POST',
        body: formData,
      }).then(async (res) => {
        if (!res.ok) {
          const errorText = await res.text().catch(() => 'Unknown error');
          throw new Error(`HTTP ${res.status}: ${errorText}`);
        }
        return res.json();
      });
    },
  },
  discover: {
    founders: async (params?: {
      search?: string;
      industry?: string;
      stage?: string;
      limit?: number;
      offset?: number;
    }): Promise<{ results: Founder[]; total: number; has_profile: boolean }> => {
      const query = new URLSearchParams();
      if (params?.search) query.set('search', params.search);
      if (params?.industry) query.set('industry', params.industry);
      if (params?.stage) query.set('stage', params.stage);
      query.set('limit', String(params?.limit ?? 20));
      query.set('offset', String(params?.offset ?? 0));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJSON<any>(`${API_BASE}/api/discover/founders?${query}`);
      return {
        results: (data.results ?? []).map(mapFounder),
        total: data.total ?? 0,
        has_profile: data.has_profile ?? false,
      };
    },
    founder: async (id: number): Promise<Founder> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJSON<any>(`${API_BASE}/api/founders/${id}`);
      return mapFounder(data);
    },
  },
  email: {
    generate: (founderId: number, profileId: number): Promise<{ draft: EmailDraft; match_score: number; match_reasons: string[]; generation_method: string }> =>
      fetchJSON(`${API_BASE}/api/email/generate`, {
        method: 'POST',
        body: JSON.stringify({ founder_id: founderId, profile_id: profileId }),
      }),
    drafts: async (): Promise<EmailDraft[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJSON<any>(`${API_BASE}/api/email/drafts`);
      return data.drafts ?? [];
    },
    update: (id: number, data: { subject?: string; body?: string; status?: string }): Promise<EmailDraft> =>
      fetchJSON<EmailDraft>(`${API_BASE}/api/email/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    sendTest: (id: number, testEmail: string) =>
      fetchJSON(`${API_BASE}/api/email/${id}/send-test`, {
        method: 'POST',
        body: JSON.stringify({ test_email: testEmail }),
      }),
    generateFollowup: (draftId: number): Promise<{ draft: EmailDraft; type: string; message: string }> =>
      fetchJSON(`${API_BASE}/api/email/${draftId}/followup`, { method: 'POST' }),
  },
  outreach: {
    list: async (): Promise<OutreachRecord[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJSON<any>(`${API_BASE}/api/outreach`);
      return data.records ?? [];
    },
    create: (data: {
      profile_id: number;
      founder_id: number;
      email_draft_id?: number;
      status?: string;
      notes?: string;
    }): Promise<OutreachRecord> =>
      fetchJSON<OutreachRecord>(`${API_BASE}/api/outreach`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: number, data: { status?: string; notes?: string }): Promise<OutreachRecord> =>
      fetchJSON<OutreachRecord>(`${API_BASE}/api/outreach/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
  },
  dashboard: {
    stats: async (): Promise<DashboardStats> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJSON<any>(`${API_BASE}/api/dashboard/stats`);
      const summary = data.summary ?? {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recentDrafts: any[] = data.recent_drafts ?? [];
      return {
        total_startups: summary.total_startups ?? 0,
        total_founders: summary.total_founders ?? 0,
        emails_drafted: summary.total_drafts ?? 0,
        emails_sent: data.drafts_by_status?.sent_test ?? 0,
        outreach_records: summary.total_outreach ?? 0,
        profile_completeness: summary.profile_completeness ?? 0,
        recent_activity: recentDrafts.map((d) => ({
          type: 'email',
          description: `Email drafted for ${d.founder?.name ?? 'a founder'} at ${d.founder?.startup?.name ?? 'a startup'}`,
          time: d.created_at ?? '',
        })),
      };
    },
  },
  seed: () =>
    fetchJSON(`${API_BASE}/api/seed`, { method: 'POST' }),
};
