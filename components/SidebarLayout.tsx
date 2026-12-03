'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Layers, PlusCircle } from 'lucide-react';

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="w-60 shrink-0 bg-white border-r border-slate-200 flex flex-col">
        <div className="h-16 px-6 flex items-center border-b border-slate-100">
          <Link href="/" className="text-xl font-bold tracking-tight text-blue-600">
            roister
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link
            href="/"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              pathname === '/' || pathname.startsWith('/campaigns/')
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            Campaigns
          </Link>

          <Link
            href="/campaigns/new"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              pathname === '/campaigns/new'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            Create Campaign
          </Link>
        </nav>

        <div className="p-4 border-t border-slate-100 text-xs text-slate-400">
          Lead Qualification Pipeline
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-6 md:p-8">{children}</main>
    </div>
  );
}

