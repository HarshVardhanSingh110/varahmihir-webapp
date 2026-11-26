import React from 'react';
import { Outlet } from 'react-router-dom';
import { DemoBanner } from './DemoBanner';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { useLeague } from '../../context/LeagueContext';
import { OfflineBanner } from '../common/StateViews';

export function Layout() {
  const { connectionState } = useLeague();

  return (
    <div className="min-h-screen flex flex-col">
      {connectionState === 'offline' && <OfflineBanner />}
      <DemoBanner />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
