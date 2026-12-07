import { OutreachRecord, Founder } from '@/lib/types';

type OutreachStatus = OutreachRecord['status'];
type EmailStatus = Founder['email_status'];

interface StatusBadgeProps {
  status: OutreachStatus;
}

interface EmailStatusBadgeProps {
  status: EmailStatus;
}

const outreachConfig: Record<OutreachStatus, { label: string; className: string }> = {
  discovered: { label: 'Discovered', className: 'bg-[#1f1f1f] text-[#888] border border-[#2a2a2a]' },
  drafted: { label: 'Drafted', className: 'bg-blue-500/10 text-blue-400 border border-blue-500/20' },
  sent_test: { label: 'Sent Test', className: 'bg-accent/10 text-accent border border-accent/20' },
  followed_up: { label: 'Followed Up', className: 'bg-orange-500/10 text-orange-400 border border-orange-500/20' },
  replied: { label: 'Replied', className: 'bg-warning/10 text-warning border border-warning/20' },
  interested: { label: 'Interested', className: 'bg-success/10 text-success border border-success/20' },
  not_interested: { label: 'Not Interested', className: 'bg-error/10 text-error border border-error/20' },
  archived: { label: 'Archived', className: 'bg-[#1a1a1a] text-[#555] border border-[#222]' },
};

const emailStatusConfig: Record<EmailStatus, { label: string; className: string }> = {
  none: { label: 'No Email', className: 'bg-[#1f1f1f] text-[#666] border border-[#2a2a2a]' },
  discovered: { label: 'Unverified', className: 'bg-warning/10 text-warning border border-warning/20' },
  domain_valid: { label: 'Domain Valid', className: 'bg-blue-500/10 text-blue-400 border border-blue-500/20' },
  verified: { label: 'Verified', className: 'bg-success/10 text-success border border-success/20' },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = outreachConfig[status] || outreachConfig.discovered;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

export function EmailStatusBadge({ status }: EmailStatusBadgeProps) {
  const config = emailStatusConfig[status] || emailStatusConfig.none;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium ${config.className}`}>
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === 'verified'
            ? 'bg-success'
            : status === 'domain_valid'
            ? 'bg-blue-400'
            : status === 'discovered'
            ? 'bg-warning'
            : 'bg-[#444]'
        }`}
      />
      {config.label}
    </span>
  );
}
