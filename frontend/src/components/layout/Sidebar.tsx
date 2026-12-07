'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  User,
  Compass,
  Mail,
  Activity,
  Rocket,
  Building2,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/profile', label: 'My Profile', icon: User },
  { href: '/discover', label: 'Discover', icon: Compass },
  { href: '/email-studio', label: 'Email Studio', icon: Mail },
  { href: '/outreach', label: 'Outreach CRM', icon: Activity },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-surface border-r border-border flex flex-col z-50">
      {/* Logo */}
      <div className="px-4 py-4 border-b border-border">
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
            <Rocket className="w-3.5 h-3.5 text-accent" />
          </div>
          <span className="text-md font-semibold text-text-primary tracking-tight">
            Proofr
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-all duration-150 group relative ${
                isActive
                  ? 'text-accent bg-accent/8 font-medium'
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-accent rounded-r-full" />
              )}
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${
                  isActive ? 'text-accent' : 'text-text-secondary group-hover:text-text-primary'
                }`}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom info */}
      <div className="px-4 py-4 border-t border-border">
        <div className="flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-text-secondary flex-shrink-0" />
          <span className="text-xs text-text-secondary">India Startup Network</span>
          <span className="ml-auto text-2xs font-medium text-accent bg-accent/10 px-1.5 py-0.5 rounded">
            IN
          </span>
        </div>
      </div>
    </aside>
  );
}
