import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { LeagueProvider } from './context/LeagueContext';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';
import { LiveScoresPage } from './pages/LiveScoresPage';
import { HousesPage } from './pages/HousesPage';
import { HouseDetailPage } from './pages/HouseDetailPage';
import { SportPage } from './pages/SportPage';
import { FixturesPage } from './pages/FixturesPage';
import { StandingsPage } from './pages/StandingsPage';
import { PlayersPage } from './pages/PlayersPage';
import { PlayerDetailPage } from './pages/PlayerDetailPage';
import { MatchDetailPage } from './pages/MatchDetailPage';
import { TvModePage } from './pages/TvModePage';
import { LoginPage } from './pages/LoginPage';
import { ScorerConsolePage } from './pages/ScorerConsolePage';
import { ScorerMatchPage } from './pages/ScorerMatchPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { PersonalMatchesPage } from './pages/PersonalMatchesPage';
import { PersonalMatchDetailPage } from './pages/PersonalMatchDetailPage';
import { PersonalMatchScorerPage } from './pages/PersonalMatchScorerPage';

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <LeagueProvider>
          <Routes>
            {/* Dedicated Login Screen */}
            <Route path="/login" element={<LoginPage />} />

            {/* Fullscreen Live Scoreboard Display (Score Updates Only, no video) */}
            <Route path="/scoreboard" element={<TvModePage />} />
            <Route path="/scoreboard/personal/:personalMatchId" element={<TvModePage />} />
            <Route path="/scoreboard/:matchId" element={<TvModePage />} />
            <Route path="/tv" element={<Navigate to="/scoreboard" replace />} />
            <Route path="/tv/:matchId" element={<TvModePage />} />

            {/* Main Varamihir Sports App Shell */}
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/live" element={<LiveScoresPage />} />
              <Route path="/personal" element={<PersonalMatchesPage />} />
              <Route path="/regular" element={<Navigate to="/personal" replace />} />
              <Route path="/personal/:id" element={<PersonalMatchDetailPage />} />
              <Route path="/personal/:id/score" element={<PersonalMatchScorerPage />} />
              <Route path="/houses" element={<HousesPage />} />
              <Route path="/houses/:id" element={<HouseDetailPage />} />
              <Route path="/sports/:slug" element={<SportPage />} />
              <Route path="/fixtures" element={<FixturesPage />} />
              <Route path="/standings" element={<StandingsPage />} />
              <Route path="/players" element={<PlayersPage />} />
              <Route path="/players/:id" element={<PlayerDetailPage />} />
              <Route path="/match/:id" element={<MatchDetailPage />} />
              <Route path="/scorer" element={<ScorerConsolePage />} />
              <Route path="/scorer/:matchId" element={<ScorerMatchPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          </LeagueProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
