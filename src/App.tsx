import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  Briefcase,
  Compass,
  FileText,
  Film,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { AgentDrawer } from './components/AgentDrawer.tsx';
import { AnimatedBackground } from './components/AnimatedBackground.tsx';
import { AppVideoModal } from './components/AppVideoModal.tsx';
import { DiscoverSection } from './components/DiscoverSection.tsx';
import { IdentitySection } from './components/IdentitySection.tsx';
import { LearnSection } from './components/LearnSection.tsx';
import { MeridianLogo } from './components/MeridianLogo.tsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.tsx';
import { OpportunitiesSection } from './components/OpportunitiesSection.tsx';
import { OverviewSection } from './components/OverviewSection.tsx';
import { RoadmapSection } from './components/RoadmapSection.tsx';
import { ShowcaseSection } from './components/ShowcaseSection.tsx';
import { useAuth } from './context/AuthContext.tsx';
import {
  getLocalNotificationPrefs,
  requestBrowserNotificationPermission,
  saveLocalNotificationPrefs,
  sendBrowserNotification,
} from './lib/notifications.ts';
import {
  CareerPath,
  DailyChallengeItem,
  LearningResource,
  NavSection,
  Opportunity,
  WorkspaceData,
} from './types.ts';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'roadmap', label: 'Roadmap', icon: Map },
  { id: 'learn', label: 'Learn & Upskill', icon: GraduationCap },
  { id: 'showcase', label: 'Build & Showcase', icon: FolderGit2 },
  { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
  { id: 'identity', label: 'Identity & Resume', icon: FileText },
];

export default function App() {
  const {
    firebaseUser,
    authLoading,
    signingIn,
    authError,
    clearAuthError,
    signInWithGoogle,
    logout,
    apiFetch,
  } = useAuth();

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [opportunitiesTab, setOpportunitiesTab] = useState<'discover' | 'pipeline' | 'jd'>('discover');
  const [roadmapPrefillRole, setRoadmapPrefillRole] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  const [localNotifPrefs, setLocalNotifPrefs] = useState(() => getLocalNotificationPrefs());
  const [guestChallenge, setGuestChallenge] = useState<DailyChallengeItem | null>(null);
  const [toastNotification, setToastNotification] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const [catalog, setCatalog] = useState<{
    careers: CareerPath[];
    resources: LearningResource[];
    opportunities: Opportunity[];
  }>({ careers: [], resources: [], opportunities: [] });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch('/api/catalog');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load catalog.');
      setCatalog({
        careers: data.careers || [],
        resources: data.resources || [],
        opportunities: data.opportunities || [],
      });
    } catch (err: unknown) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadGuestChallenge = useCallback(async () => {
    try {
      const res = await fetch('/api/challenges/public-today');
      const data = await res.json();
      if (res.ok && data.challenge) {
        setGuestChallenge(data.challenge);
      }
    } catch {
      // non-blocking
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!firebaseUser) {
      setWorkspace(null);
      return;
    }
    setWorkspaceError(null);
    try {
      const data = await apiFetch<WorkspaceData>('/api/workspace');
      setWorkspace(data);
    } catch (err: unknown) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load student workspace.'
      );
    }
  }, [firebaseUser, apiFetch]);

  useEffect(() => {
    loadCatalog();
    loadGuestChallenge();
  }, [loadCatalog, loadGuestChallenge]);

  useEffect(() => {
    if (!authLoading) {
      refreshWorkspace();
    }
  }, [authLoading, refreshWorkspace]);

  const activeDailyChallenge = firebaseUser
    ? workspace?.dailyChallenge || guestChallenge
    : guestChallenge;
  const effectiveNotifEnabled = firebaseUser
    ? Boolean(workspace?.profile?.notificationsEnabled ?? localNotifPrefs.enabled)
    : localNotifPrefs.enabled;
  const effectiveReminderTime = firebaseUser
    ? workspace?.profile?.dailyChallengeReminderTime || localNotifPrefs.reminderTime
    : localNotifPrefs.reminderTime;
  const unreadAlertsCount = firebaseUser
    ? (workspace?.alerts || []).filter((a) => !a.isRead).length
    : activeDailyChallenge && activeDailyChallenge.status !== 'completed'
      ? 1
      : 0;

  const showToast = useCallback((title: string, message: string) => {
    setToastNotification({ title, message });
  }, []);

  useEffect(() => {
    if (!toastNotification) return;
    const timer = window.setTimeout(() => setToastNotification(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toastNotification]);

  // Deliver daily challenge notification once per day when enabled or at scheduled reminder time
  useEffect(() => {
    if (!effectiveNotifEnabled || !activeDailyChallenge) return;

    const checkAndNotify = () => {
      const todayStr = new Date().toISOString().slice(0, 10);
      const prefs = getLocalNotificationPrefs();
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const shouldFireInitialDaily = prefs.lastNotifiedDate !== todayStr;
      const shouldFireScheduled =
        currentHHMM === effectiveReminderTime && prefs.lastNotifiedDate !== todayStr;

      if ((shouldFireInitialDaily || shouldFireScheduled) && activeDailyChallenge.status === 'pending') {
        const updated = saveLocalNotificationPrefs({ lastNotifiedDate: todayStr });
        setLocalNotifPrefs(updated);
        sendBrowserNotification(
          `Daily Challenge: ${activeDailyChallenge.title}`,
          activeDailyChallenge.prompt,
          {
            tag: `daily-challenge-${todayStr}`,
            onClick: () => setNotificationsOpen(true),
          }
        );
        showToast(
          `Today's Challenge · ${activeDailyChallenge.category}`,
          activeDailyChallenge.title
        );
      }
    };

    checkAndNotify();
    const intervalId = window.setInterval(checkAndNotify, 30_000);
    return () => window.clearInterval(intervalId);
  }, [effectiveNotifEnabled, effectiveReminderTime, activeDailyChallenge, showToast]);

  const handleEnableNotifications = useCallback(
    async (timeOverride?: string) => {
      const perm = await requestBrowserNotificationPermission();
      const nextTime = timeOverride || effectiveReminderTime || '09:00';
      const todayStr = new Date().toISOString().slice(0, 10);

      const savedLocal = saveLocalNotificationPrefs({
        enabled: true,
        reminderTime: nextTime,
        lastNotifiedDate: todayStr,
      });
      setLocalNotifPrefs(savedLocal);

      if (firebaseUser) {
        await apiFetch('/api/notifications/preferences', {
          method: 'PATCH',
          body: JSON.stringify({
            notificationsEnabled: true,
            dailyChallengeReminderTime: nextTime,
          }),
        });
        await refreshWorkspace();
      }

      const challengeTitle = activeDailyChallenge?.title || 'Your Daily Career Challenge';
      const challengeBody =
        activeDailyChallenge?.prompt ||
        'Daily challenges and roadmap reminders are now active.';

      if (perm === 'granted') {
        sendBrowserNotification(`Notifications Active · ${challengeTitle}`, challengeBody, {
          tag: `daily-challenge-${todayStr}`,
          onClick: () => setNotificationsOpen(true),
        });
      }

      showToast(
        'Daily Challenge Notifications Active',
        `Scheduled daily at ${nextTime}. Today: ${challengeTitle}`
      );
    },
    [firebaseUser, effectiveReminderTime, activeDailyChallenge, apiFetch, refreshWorkspace, showToast]
  );

  const handleDisableNotifications = useCallback(async () => {
    const savedLocal = saveLocalNotificationPrefs({ enabled: false });
    setLocalNotifPrefs(savedLocal);

    if (firebaseUser) {
      await apiFetch('/api/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ notificationsEnabled: false }),
      });
      await refreshWorkspace();
    }
    showToast('Notifications Paused', 'You can re-enable daily challenge reminders anytime.');
  }, [firebaseUser, apiFetch, refreshWorkspace, showToast]);

  const handleChangeReminderTime = useCallback(
    async (time: string) => {
      const savedLocal = saveLocalNotificationPrefs({ reminderTime: time });
      setLocalNotifPrefs(savedLocal);

      if (firebaseUser) {
        await apiFetch('/api/notifications/preferences', {
          method: 'PATCH',
          body: JSON.stringify({
            notificationsEnabled: effectiveNotifEnabled,
            dailyChallengeReminderTime: time,
          }),
        });
        await refreshWorkspace();
      }
      showToast('Reminder Time Updated', `Daily challenges will remind at ${time}.`);
    },
    [firebaseUser, effectiveNotifEnabled, apiFetch, refreshWorkspace, showToast]
  );

  const handleSendTestNotification = useCallback(() => {
    const title = activeDailyChallenge
      ? `Daily Challenge: ${activeDailyChallenge.title}`
      : 'Meridian Daily Challenge Ready';
    const body =
      activeDailyChallenge?.prompt ||
      'Complete today’s 20-minute career challenge to keep your streak alive.';

    sendBrowserNotification(title, body, {
      tag: 'meridian-test-notification',
      onClick: () => setNotificationsOpen(true),
    });
    showToast(title, body);
  }, [activeDailyChallenge, showToast]);

  const handleCompleteChallenge = useCallback(
    async (challengeId: number, reflectionNote: string) => {
      if (!firebaseUser) {
        setGuestChallenge((prev) =>
          prev
            ? {
                ...prev,
                status: 'completed',
                reflectionNote,
                completedAt: new Date().toISOString(),
              }
            : null
        );
        showToast(
          'Challenge Completed',
          'Great momentum! Sign in with Google anytime to persist your daily streaks.'
        );
        return;
      }

      const res = await apiFetch<{ challengeStreak: number }>(
        `/api/challenges/${challengeId}/complete`,
        {
          method: 'POST',
          body: JSON.stringify({ reflectionNote }),
        }
      );
      await refreshWorkspace();
      showToast(
        `Challenge Completed · ${res.challengeStreak}-Day Streak`,
        'Progress and streak saved to your Career OS profile.'
      );
    },
    [firebaseUser, apiFetch, refreshWorkspace, showToast]
  );

  const handleRefreshChallenge = useCallback(async () => {
    if (!firebaseUser) return;
    await apiFetch('/api/challenges/refresh', { method: 'POST' });
    await refreshWorkspace();
  }, [firebaseUser, apiFetch, refreshWorkspace]);

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];

  const handleSelectNav = (
    id: NavSection,
    oppTab?: 'discover' | 'pipeline' | 'jd'
  ) => {
    setActiveSection(id);
    if (oppTab) {
      setOpportunitiesTab(oppTab);
    }
    setMobileNavOpen(false);
  };

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100">
      <AnimatedBackground />

      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200/80 bg-white/82 backdrop-blur-md transition-transform duration-200 lg:translate-x-0 dark:border-slate-800/80 dark:bg-slate-900/78 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleSelectNav('overview')}
            className="whitespace-nowrap focus:outline-none"
            aria-label="Meridian Career OS Home"
          >
            <MeridianLogo size="md" showText subtitle="Career OS" />
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-200 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span>{darkMode ? 'Light Appearance' : 'Dark Appearance'}</span>
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {firebaseUser ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {workspace?.profile?.name || firebaseUser.displayName || 'Student'}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {firebaseUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={signInWithGoogle}
              className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="relative z-10 flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar Contract: Contextual Breadcrumb Left — Primary Action Right */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/78 px-4 sm:px-6 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/72">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-900"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 text-sm">
              <span className="hidden text-slate-400 whitespace-nowrap sm:inline dark:text-slate-500">
                Career OS
              </span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-700">/</span>
              <span className="truncate font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                {activeNavItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label="Open Daily Challenges and Notifications"
              title="Daily Challenges & Notifications"
            >
              <Bell className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden md:inline">Alerts</span>
              {unreadAlertsCount > 0 && (
                <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] leading-none font-semibold text-white tabular-nums">
                  {unreadAlertsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setVideoModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Film className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">Platform Video</span>
              <span className="sm:hidden">Video</span>
            </button>
            <button
              type="button"
              onClick={() => setAgentOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 sm:gap-2 sm:px-4"
            >
              <Bot className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask AI Agent</span>
              <span className="sm:hidden">AI Agent</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-8">
          {(catalogError || workspaceError || authError) && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <span>{catalogError || workspaceError || authError}</span>
              <div className="flex items-center gap-3">
                {authError && (
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="font-medium underline"
                  >
                    Dismiss
                  </button>
                )}
                {(catalogError || workspaceError) && (
                  <button
                    type="button"
                    onClick={() => {
                      loadCatalog();
                      refreshWorkspace();
                    }}
                    className="font-medium underline"
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          )}

          {catalogLoading ? (
            <div className="space-y-4">
              <div className="h-24 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900" />
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="h-44 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
                <div className="h-44 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewSection
                  workspace={workspace}
                  catalogCareers={catalog.careers}
                  catalogOpportunities={catalog.opportunities}
                  dailyChallenge={activeDailyChallenge}
                  notificationsEnabled={effectiveNotifEnabled}
                  onNavigate={handleSelectNav}
                  onOpenAgent={() => setAgentOpen(true)}
                  onOpenVideo={() => setVideoModalOpen(true)}
                  onOpenNotifications={() => setNotificationsOpen(true)}
                  onEnableNotifications={() => handleEnableNotifications()}
                  onCompleteChallenge={handleCompleteChallenge}
                  onRefreshWorkspace={refreshWorkspace}
                />
              )}

              {activeSection === 'discover' && (
                <DiscoverSection
                  careers={catalog.careers}
                  profile={workspace?.profile || null}
                  onRefreshWorkspace={refreshWorkspace}
                  onNavigate={handleSelectNav}
                  onOpenRoadmapForCareer={(roleTitle) => {
                    setRoadmapPrefillRole(roleTitle);
                    handleSelectNav('roadmap');
                  }}
                />
              )}

              {activeSection === 'roadmap' && (
                <RoadmapSection
                  profile={workspace?.profile || null}
                  roadmap={workspace?.roadmap || null}
                  milestones={workspace?.milestones || []}
                  savedRoadmaps={workspace?.roadmaps || []}
                  prefillCareer={roadmapPrefillRole}
                  onClearPrefill={() => setRoadmapPrefillRole(null)}
                  onRefreshWorkspace={refreshWorkspace}
                />
              )}

              {activeSection === 'learn' && (
                <LearnSection
                  resources={catalog.resources}
                  savedResources={workspace?.savedResources || []}
                  mentorBookings={workspace?.mentorBookings || []}
                  profile={workspace?.profile || null}
                  onRefreshWorkspace={refreshWorkspace}
                />
              )}

              {activeSection === 'showcase' && (
                <ShowcaseSection
                  profile={workspace?.profile || null}
                  projects={workspace?.projects || []}
                  onRefreshWorkspace={refreshWorkspace}
                />
              )}

              {activeSection === 'opportunities' && (
                <OpportunitiesSection
                  opportunities={catalog.opportunities}
                  applications={workspace?.applications || []}
                  profile={workspace?.profile || null}
                  initialTab={opportunitiesTab}
                  onRefreshWorkspace={refreshWorkspace}
                />
              )}

              {activeSection === 'identity' && (
                <IdentitySection
                  profile={workspace?.profile || null}
                  documents={workspace?.documents || []}
                  onRefreshWorkspace={refreshWorkspace}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AgentDrawer
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        messages={workspace?.agentMessages || []}
        onRefreshWorkspace={refreshWorkspace}
        onNavigate={setActiveSection}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        profile={workspace?.profile || null}
        alerts={workspace?.alerts || []}
        dailyChallenge={activeDailyChallenge}
        notificationsEnabled={effectiveNotifEnabled}
        reminderTime={effectiveReminderTime}
        onEnableNotifications={handleEnableNotifications}
        onDisableNotifications={handleDisableNotifications}
        onChangeReminderTime={handleChangeReminderTime}
        onSendTestNotification={handleSendTestNotification}
        onCompleteChallenge={handleCompleteChallenge}
        onRefreshChallenge={handleRefreshChallenge}
        onRefreshWorkspace={refreshWorkspace}
      />

      <AppVideoModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
      />

      {toastNotification && (
        <div
          role="status"
          className="fixed right-5 bottom-5 z-50 flex w-full max-w-sm items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Bell className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {toastNotification.title}
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {toastNotification.message}
              </p>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(true);
                  setToastNotification(null);
                }}
                className="pt-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Open Daily Challenge
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
