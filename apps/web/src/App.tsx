import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { Loading } from './components/ui';
import { useMe } from './lib/hooks';
import { AboutPage } from './pages/About';
import { DraftsPage } from './pages/Drafts';
import { CreaturePage, GalleryPage } from './pages/Gallery';
import { InvitationPage, JoinPage } from './pages/Invitation';
import { InviteSharePage } from './pages/InviteShare';
import { LabPage } from './pages/Lab';
import { LoginPage, VerifyPage } from './pages/Login';
import { NewMatchPage } from './pages/NewMatch';
import { OverviewPage } from './pages/Overview';
import { OwnStoryPage } from './pages/OwnStory';
import { PrivacyPage } from './pages/Privacy';
import { ImprintPage } from './pages/Imprint';
import { RevealPage } from './pages/Reveal';
import { RoundsPage } from './pages/Rounds';
import { SettingsPage } from './pages/Settings';
import { SharedPage } from './pages/Shared';
import { StartPage } from './pages/Start';
import { StoryPage } from './pages/Story';
import { UnsubscribePage } from './pages/Unsubscribe';
import { WritePage } from './pages/Write';

function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isLoading) return <Loading />;
  if (me.error) return <Loading error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  return <>{children}</>;
}

const auth = (el: ReactNode) => <RequireAuth>{el}</RequireAuth>;

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/impressum" element={<ImprintPage />} />
        <Route path="/unsubscribe" element={<UnsubscribePage />} />
        <Route path="/wesen" element={<GalleryPage />} />
        <Route path="/wesen/:kind" element={<CreaturePage />} />
        <Route path="/labor" element={auth(<LabPage />)} />
        <Route path="/auth/verify" element={<VerifyPage />} />
        <Route path="/new" element={auth(<NewMatchPage />)} />
        <Route path="/i/:code" element={<InvitationPage />} />
        <Route path="/i/:code/join" element={auth(<JoinPage />)} />
        <Route path="/m/:id" element={auth(<OverviewPage />)} />
        <Route path="/m/:id/invite" element={auth(<InviteSharePage />)} />
        <Route path="/m/:id/begin" element={auth(<OwnStoryPage />)} />
        <Route path="/m/:id/write/:rid" element={auth(<WritePage />)} />
        <Route path="/m/:id/drafts" element={auth(<DraftsPage />)} />
        <Route path="/m/:id/settings" element={auth(<SettingsPage />)} />
        <Route path="/m/:id/r/:roundId" element={auth(<RevealPage />)} />
        <Route path="/m/:id/runden" element={auth(<RoundsPage />)} />
        <Route path="/s/:id" element={auth(<StoryPage />)} />
        <Route path="/share/:token" element={<SharedPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
