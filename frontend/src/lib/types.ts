export interface Profile {
  id: number;
  name: string;
  email: string;
  headline: string;
  summary: string;
  skills: string[];
  education: { institution: string; degree: string; year: string }[];
  experience: { company: string; role: string; duration: string; description: string }[];
  projects: { name: string; description: string; tech: string[] }[];
  interests: string[];
  achievements: string[];
  raw_text: string;
  profile_completeness: number;
  created_at: string;
  updated_at: string;
}

export interface Startup {
  id: number;
  name: string;
  website: string;
  description: string;
  industry: string;
  hq_city: string;
  stage: string;
  tech_stack: string[];
  source_url: string;
  source_verified: boolean;
  founded_year: number;
  employee_count_range: string;
}

export interface Founder {
  id: number;
  startup_id: number;
  name: string;
  role: string;
  email: string | null;
  email_status: 'none' | 'discovered' | 'domain_valid' | 'verified';
  linkedin_url: string | null;
  background_summary: string;
  previous_companies: string[];
  education_background: string;
  interests: string[];
  source_url: string;
  startup: Startup;
  match_score?: number;
  match_reasons?: string[];
}

export interface EmailDraft {
  id: number;
  profile_id: number;
  founder_id: number;
  subject: string;
  body: string;
  match_context: Record<string, unknown>;
  status: 'draft' | 'sent_test' | 'reviewed';
  test_sent_to: string | null;
  test_sent_at: string | null;
  created_at: string;
  updated_at: string;
  founder?: Founder;
}

export interface OutreachRecord {
  id: number;
  profile_id: number;
  founder_id: number;
  email_draft_id: number | null;
  status: 'discovered' | 'drafted' | 'sent_test' | 'followed_up' | 'replied' | 'interested' | 'not_interested' | 'archived';
  notes: string;
  created_at: string;
  updated_at: string;
  founder?: Founder;
  email_draft?: EmailDraft;
}

export interface DashboardStats {
  total_startups: number;
  total_founders: number;
  emails_drafted: number;
  emails_sent: number;
  outreach_records: number;
  profile_completeness: number;
  recent_activity: { type: string; description: string; time: string }[];
}
