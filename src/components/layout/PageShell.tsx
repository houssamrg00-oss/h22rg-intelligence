import React from 'react';
import {Footer} from '@/src/components/layout/Footer';
import {Header} from '@/src/components/layout/Header';
import {MastheadBar} from '@/src/components/layout/MastheadBar';
import {SkipLink} from '@/src/components/ui/SkipLink';

interface PageShellProps {
  children: React.ReactNode;
}

export function PageShell({children}: PageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SkipLink />
      <Header />
      <MastheadBar />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
