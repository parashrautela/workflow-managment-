import { toast } from '@/components/ui/toaster';
import { BirthdayOverlay } from '@/features/birthday/BirthdayOverlay';
import { CalendarDays } from 'lucide-react';
import { MeetingsView } from '@/features/meetings/Meetings';
import { ProjectConversations } from '@/features/collaboration/ProjectConversations';
import { needsQueryAttention } from '@/features/queries/lib/queryStatus';
import { WorkQueue } from '@/features/operations/WorkQueue';
import { GoogleDrive } from '@/features/drive/GoogleDrive';
import React, { useEffect, useRef, useState } from 'react';
import {
  useNavigation,
  navigate,
  goBack,
  founderSections,
  founderSectionLabel,
} from '@/lib/navigation';
import { founderPageTitle, useDocumentTitle } from '@/lib/pageTitle';
import { IkshaBrand, WorkspaceAccess } from '@/features/auth/WorkspaceAccess';
import { syncSignedInFlag } from '../lib/signedInFlag';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FolderKanban,
  HardDrive,
  Inbox,
  LogOut,
  Menu,
  MessageSquare,
  MessagesSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Users,
  UserPlus,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FieldError } from '@/components/ui/field-error';
import { SidebarGroup, SidebarGroupLabel, SidebarItem } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { EmployeeDialog, EmployeeManager } from '@/features/people/EmployeeManager';
import { FounderAssistant } from '@/features/assistant/FounderAssistant';
import { MobileToday } from '@/features/today/MobileToday';
import { DecisionInbox } from '@/features/queries/DecisionInbox';
import { TelegramGroups } from '@/features/telegram/TelegramGroups';
import { ProjectDetailView } from '@/features/projects/ProjectDetailView';
import { ProjectDirectoryView } from '@/features/projects/ProjectDirectoryView';
import { Empty } from '@/components/ui/empty';

const api = async (url, options = {}) => {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Request failed.');
    error.status = response.status;
    if (response.status === 401 && !url.endsWith('/login')) {
      window.dispatchEvent(new CustomEvent('studio-iksha:unauthorized', { detail: { url } }));
    }
    throw error;
  }
  return data;
};
const post = (url, data = {}) => api(url, { method: 'POST', body: JSON.stringify(data) });
const patch = (url, data = {}) => api(url, { method: 'PATCH', body: JSON.stringify(data) });
const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'P';
const phaseOptions = [
  'Design',
  'Planning',
  'Procurement',
  'Site execution',
  'Finishing',
  'Handover',
];
const statusOptions = ['Setup', 'On track', 'At risk', 'On hold', 'Completed'];

function Brand({ compact = false }) {
  return <IkshaBrand compact={compact} />;
}

function InitialAvatar({ name, className = '' }) {
  return (
    <Avatar className={className}>
      <AvatarFallback className="bg-accent font-semibold text-accent-foreground">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

function Field({ label, children }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export default function FounderApp() {
  const [authState, setAuthState] = useState('checking');
  const [founderProfile, setFounderProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [trashedProjects, setTrashedProjects] = useState([]);
  const [decisionRequests, setDecisionRequests] = useState([]);
  const navigationState = useNavigation();
  const currentTab = navigationState.section;
  const selectedProjectId = navigationState.projectId;
  const viewMode = selectedProjectId ? 'detail' : 'directory';
  const [workPerson, setWorkPerson] = useState('founder');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberDialogLabel, setMemberDialogLabel] = useState('Add employee');
  const [factsOpen, setFactsOpen] = useState(false);
  const [clientNameError, setClientNameError] = useState('');
  const [trashConfirmOpen, setTrashConfirmOpen] = useState(false);
  const [completeConfirmOpen, setCompleteConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const authRef = useRef(authState);
  authRef.current = authState;

  // Lets the landing page on setx.in send signed-in people straight here.
  useEffect(() => { syncSignedInFlag(authState, 'founder'); }, [authState]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;
  useDocumentTitle(
    founderPageTitle({
      authState,
      section: currentTab,
      projectId: selectedProjectId,
      projectName: selectedProject?.name,
      projectTab: navigationState.projectTab,
    }),
  );
  const filteredProjects = projects.filter((project) =>
    `${project.name} ${project.clientName} ${project.location || ''}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase()),
  );

  // Unread badge counts (Actionable 9) - only for open projects
  const openProjectIds = new Set(
    projects
      .filter((p) => !['Completed', 'Abandoned'].includes(p.status))
      .map((p) => p.id),
  );
  const pendingDecisionsCount = decisionRequests.filter(
    (req) => needsQueryAttention(req) && (!req.projectId || openProjectIds.has(req.projectId)),
  ).length;
  const pendingGroupsCount = projects.filter((p) => p.telegramSetupPending).length;

  const showNotice = (message, error = false) => toast(message, { error });

  const loadProjects = async () => {
    try {
      const data = await api('/api/founder/projects');
      setProjects(data.projects || []);
      setAuthState('signed-in');
      api('/api/founder/profile')
        .then((res) => {
          if (res?.founder) setFounderProfile(res.founder);
        })
        .catch(() => {});
    } catch (error) {
      if (error.status === 401) setAuthState('signed-out');
      else {
        setAuthState((current) => (current === 'checking' ? 'load-failed' : current));
        showNotice('Could not refresh projects. Please retry.', true);
      }
    }
  };

  const loadDecisionRequests = async () => {
    try {
      const data = await api('/api/founder/decision-requests');
      setDecisionRequests(data.requests || []);
    } catch {
      // Preserve the last loaded queries during temporary connection failures.
    }
  };

  const loadEmployees = async () => {
    try {
      const data = await api('/api/founder/employees');
      setEmployees(data.employees || []);
    } catch {
      setEmployees([]);
    }
  };

  const loadTrash = async () => {
    try {
      const data = await api('/api/founder/trash');
      setTrashedProjects(data.projects || []);
    } catch {
      setTrashedProjects([]);
    }
  };

  useEffect(() => {
    loadProjects();
    loadDecisionRequests();

    const handleUnauthorized = () => {
      // Only someone who was signed in can have an expired session. A first visit gets two parallel 401s
      // on load; neither should say "expired". Flip the ref now so parallel 401s toast at most once.
      const wasSignedIn = authRef.current === 'signed-in';
      authRef.current = 'signed-out';
      setAuthState('signed-out');
      if (wasSignedIn) showNotice('Session expired. Please sign in again.', true);
    };
    window.addEventListener('studio-iksha:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('studio-iksha:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    if (authState !== 'signed-in') return;
    const refreshData = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const [projData, decData] = await Promise.allSettled([
          api('/api/founder/projects'),
          api('/api/founder/decision-requests'),
        ]);
        if (projData.status === 'fulfilled') setProjects(projData.value.projects || []);
        if (decData.status === 'fulfilled') setDecisionRequests(decData.value.requests || []);
      } catch {
        /* Preserve current screen during momentary network refresh failure */
      }
    };
    const timer = setInterval(refreshData, 6000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshData();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authState]);

  useEffect(() => {
    const isLogin = authState === 'signed-out';
    document.documentElement.classList.toggle('founder-login', isLogin);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = '#f7f7ff';
    return () => document.documentElement.classList.remove('founder-login');
  }, [authState]);

  const openTab = (tab) => {
    navigate({ section: tab });
    setSidebarOpen(false);
  };

  const initializedMobileLandingRef = useRef(false);
  useEffect(() => {
    if (authState !== 'signed-in' || initializedMobileLandingRef.current) return;
    initializedMobileLandingRef.current = true;
    const isPhoneOrTablet = window.matchMedia?.('(max-width: 1023px)').matches;
    const params = new URLSearchParams(window.location.search);
    if (
      isPhoneOrTablet &&
      !params.get('section') &&
      !params.get('project') &&
      !params.get('task') &&
      !params.get('query') &&
      !params.get('conversation')
    ) {
      navigate({ section: 'today' }, { replace: true });
    }
  }, [authState]);

  useEffect(() => {
    if (authState !== 'signed-in') return;
    if (currentTab === 'employees') loadEmployees();
    if (currentTab === 'trash') loadTrash();
    if (currentTab === 'decisions') loadDecisionRequests();
    setSidebarOpen(false);
  }, [currentTab, authState]);

  const handleSelectProjectFromDir = (projectId) => {
    const isMobile = window.matchMedia?.('(max-width: 1023px)').matches;
    navigate({
      section: 'projects',
      projectId,
      ...(isMobile ? { projectTab: 'tasks' } : {}),
    });
    setSidebarOpen(false);
  };

  const handleLogout = async () => {
    await post('/api/founder/logout');
    setAuthState('signed-out');
  };

  const completeProject = async () => {
    if (!selectedProject || busy) return;
    setBusy(true);
    try {
      const result = await post(`/api/founder/projects/${selectedProject.id}/complete`);
      setCompleteConfirmOpen(false);
      await loadProjects();
      showNotice(
        result.announcementStatus === 'Failed'
          ? 'Project completed, but its Telegram group could not be found. No group message was sent.'
          : result.announcementStatus === 'Unknown'
            ? 'Project completed. Telegram delivery is unconfirmed; check the group.'
            : 'Project marked complete.',
      );
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      setBusy(false);
    }
  };

  const moveToTrash = async () => {
    if (!selectedProject || busy) return;
    setBusy(true);
    try {
      const result = await post(`/api/founder/projects/${selectedProject.id}/trash`);
      setTrashConfirmOpen(false);
      navigate({ section: 'projects' }, { replace: true });
      await loadProjects();
      showNotice(
        result.announcementStatus === 'Failed'
          ? 'Project moved to trash, but its Telegram group could not be found. No group message was sent.'
          : result.announcementStatus === 'Unknown'
            ? 'Project moved to trash. Telegram delivery is unconfirmed; check the group.'
            : 'Project moved to trash. You can restore it later.',
      );
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      setBusy(false);
    }
  };

  const restoreProject = async (id, reopen = false) => {
    try {
      await post(`/api/founder/trash/${id}/restore`, { reopen });
      await Promise.all([loadProjects(), loadTrash()]);
      showNotice(reopen ? 'Project restored and reopened.' : 'Project restored.');
    } catch (error) {
      showNotice(error.message, true);
    }
  };

  const saveForm = async (event, url, method, after, success) => {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await (method === 'PATCH' ? patch : post)(
        url,
        Object.fromEntries(new FormData(event.currentTarget)),
      );
      await loadProjects();
      if (data.project?.id) {
        navigate({ section: 'projects', projectId: data.project.id });
      }
      after();
      showNotice(success);
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      setBusy(false);
    }
  };

  if (authState === 'checking') {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <div className="w-full max-w-sm space-y-6">
          <Brand />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </main>
    );
  }

  if (authState === 'load-failed') {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <div className="w-full max-w-sm space-y-6">
          <Brand />
          <Empty
            title="Could not connect to the workspace"
            description="Check your connection, then try again."
            action={
              <Button
                onClick={() => {
                  setAuthState('checking');
                  loadProjects();
                }}
              >
                Try again
              </Button>
            }
          />
        </div>
      </main>
    );
  }

  if (authState === 'signed-out') {
    return <WorkspaceAccess />;
  }

  const sectionIcons = {
    today: Sun,
    actions: CheckCircle2,
    decisions: Inbox,
    meetings: CalendarDays,
    chats: MessagesSquare,
    assistant: Sparkles,
    projects: FolderKanban,
    groups: Send,
    employees: Users,
    drive: HardDrive,
    trash: Trash2,
  };
  const sectionBadges = { decisions: pendingDecisionsCount };
  const needsSetup = (project) =>
    project.status !== 'Completed' && (project.telegramSetupPending || project.status === 'Setup');
  const ongoingProjects = filteredProjects.filter(
    (project) => !['Completed', 'Abandoned'].includes(project.status) && !needsSetup(project),
  );
  const setupProjects = filteredProjects.filter(needsSetup);
  const abandonedProjects = filteredProjects.filter(
    (project) => project.status === 'Abandoned',
  );
  const renderSectionItem = (section) => (
    <SidebarItem
      key={section.id}
      icon={sectionIcons[section.id]}
      badge={sectionBadges[section.id]}
      active={currentTab === section.id && !(section.id === 'projects' && viewMode === 'detail')}
      onClick={() => openTab(section.id)}
    >
      {section.label}
    </SidebarItem>
  );
  const renderProjectItem = (project) => {
    const isSelected =
      project.id === selectedProjectId && currentTab === 'projects' && viewMode === 'detail';
    return (
      <SidebarItem
        key={project.id}
        active={isSelected}
        title={`${project.name}${project.clientName ? ` · ${project.clientName}` : ''}`}
        dot={
          project.status === 'At risk' || needsSetup(project)
            ? 'bg-warning-fill'
            : 'bg-success-fill'
        }
        onClick={() => handleSelectProjectFromDir(project.id)}
      >
        {project.name}
      </SidebarItem>
    );
  };

  const navigation = (
    <div className="iksha-navigation flex h-full min-h-0 flex-col">
      <Brand compact />
      <div className="iksha-nav-scroll -mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1 py-1">
        <nav aria-label="Workspace" className="grid gap-3">
          <SidebarGroup>
            {founderSections
              .filter((s) => s.group === 'main' && !s.mobileOnly)
              .map(renderSectionItem)}
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            {founderSections.filter((s) => s.group === 'workspace').map(renderSectionItem)}
          </SidebarGroup>
        </nav>

        <Separator />

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
            className="pl-8"
          />
        </div>

        <div className="space-y-3">
          <SidebarGroup>
            <SidebarGroupLabel count={ongoingProjects.length}>Ongoing projects</SidebarGroupLabel>
            {ongoingProjects.map(renderProjectItem)}
          </SidebarGroup>
          {setupProjects.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel count={setupProjects.length}>Needs setup</SidebarGroupLabel>
              {setupProjects.map(renderProjectItem)}
            </SidebarGroup>
          )}
          {abandonedProjects.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel count={abandonedProjects.length}>Abandoned</SidebarGroupLabel>
              {abandonedProjects.map(renderProjectItem)}
            </SidebarGroup>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-3">
        <InitialAvatar name={founderProfile?.name || 'Project founder'} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{founderProfile?.name || 'Project founder'}</p>
          <p className="text-xs text-muted-foreground">{founderProfile?.email || 'Workspace founder'}</p>
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="Sign out" onClick={handleLogout}>
          <LogOut />
        </Button>
      </div>
    </div>
  );

  // Mobile overflow drawer: secondary shortcuts + desktop-oriented admin tools (no project tree clutter).
  const mobileNavigation = (
    <div className="iksha-navigation flex h-full min-h-0 flex-col">
      <Brand compact />
      <div className="iksha-nav-scroll -mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 py-1">
        <nav aria-label="Workspace overflow" className="grid gap-4">
          <SidebarGroup>
            <SidebarGroupLabel>More</SidebarGroupLabel>
            {founderSections
              .filter((s) => ['actions', 'meetings', 'assistant'].includes(s.id))
              .map(renderSectionItem)}
          </SidebarGroup>
          <Separator />
          <SidebarGroup>
            <SidebarGroupLabel>Admin &amp; workspace</SidebarGroupLabel>
            {founderSections
              .filter((s) => ['employees', 'groups', 'drive', 'trash'].includes(s.id))
              .map(renderSectionItem)}
          </SidebarGroup>
        </nav>
      </div>

      <div className="flex items-center gap-3 border-t pt-3">
        <InitialAvatar name={founderProfile?.name || 'Project founder'} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{founderProfile?.name || 'Project founder'}</p>
          <p className="truncate text-xs text-muted-foreground">
            {founderProfile?.email || 'Workspace founder'}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Sign out" onClick={handleLogout}>
          <LogOut />
        </Button>
      </div>
    </div>
  );

  const isFullHeightTab = currentTab === 'assistant' || currentTab === 'chats';

  return (
    <div
      className={`iksha-workspace app-glow min-h-dvh bg-background ${isFullHeightTab ? '' : 'iksha-mobile-shell'}`}
    >
      <BirthdayOverlay />
      {/* Desktop Sidebar Navigation */}
      <aside className="iksha-sidebar fixed inset-y-0 left-0 hidden w-64 px-3 py-3 lg:block">
        {navigation}
      </aside>

      {/* Mobile Drawer Navigation */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-[min(88vw,19rem)] gap-0 px-3 py-3">
          <SheetHeader className="sr-only">
            <SheetTitle>Workspace navigation</SheetTitle>
            <SheetDescription>Overflow views and workspace administration</SheetDescription>
          </SheetHeader>
          {mobileNavigation}
        </SheetContent>
      </Sheet>

      {/* On desktop the page is a white sheet floating on the canvas; this band keeps the gap above it clear while scrolling. */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-30 hidden h-2 bg-background lg:block"
      />
      <div className="lg:py-2 lg:pr-2 lg:pl-64">
        <div className="iksha-sheet lg:min-h-[calc(100dvh-1rem)] lg:rounded-xl lg:bg-card">
          {/* Sticky App Header */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-card/95 px-4 backdrop-blur sm:px-8 lg:top-2 lg:rounded-t-xl lg:border-transparent">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu />
              </Button>
              <nav aria-label="Breadcrumb" className="min-w-0 text-sm">
                {currentTab === 'projects' && viewMode === 'detail' ? (
                  <ol className="flex min-w-0 items-center gap-2">
                    <li className="shrink-0">
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => openTab('projects')}
                      >
                        Projects
                      </button>
                    </li>
                    <li aria-hidden="true" className="shrink-0 text-muted-foreground">
                      /
                    </li>
                    <li
                      className="min-w-0 truncate font-semibold"
                      aria-current="page"
                      title={selectedProject?.name}
                    >
                      {selectedProject?.name || 'Project not found'}
                    </li>
                  </ol>
                ) : (
                  <strong className="block truncate lg:sr-only" aria-current="page">
                    {founderSectionLabel(currentTab)}
                  </strong>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <InitialAvatar name={founderProfile?.name || 'Project founder'} />
            </div>
          </header>

          {/* Main Content Area */}
          <main
            className={
              isFullHeightTab
                ? 'iksha-mobile-fullheight'
                : 'mx-auto w-full max-w-6xl space-y-6 px-4 py-5 sm:px-8 sm:py-8'
            }
          >
            {currentTab === 'today' ? (
              <MobileToday
                projects={projects}
                decisionRequests={decisionRequests}
                founderProfile={founderProfile}
                onOpenActions={(personId = 'founder') => {
                  setWorkPerson(personId);
                  openTab('actions');
                }}
                onOpenMeetings={() => openTab('meetings')}
                onOpenQueries={(queryId = '') =>
                  queryId ? navigate({ section: 'decisions', queryId }) : openTab('decisions')
                }
                onOpenChat={(projectId = '') =>
                  projectId
                    ? navigate({ section: 'chats', conversationId: projectId })
                    : openTab('chats')
                }
                onOpenProject={(projectId) => handleSelectProjectFromDir(projectId)}
                onOpenAssistant={() => openTab('assistant')}
              />
            ) : currentTab === 'assistant' ? (
              <FounderAssistant />
            ) : currentTab === 'meetings' ? (
              <MeetingsView />
            ) : currentTab === 'chats' ? (
              <ProjectConversations projects={projects} />
            ) : currentTab === 'actions' ? (
              <WorkQueue
                projects={projects}
                initialPersonId={workPerson}
                onChanged={() => {
                  loadProjects();
                  loadEmployees();
                }}
              />
            ) : currentTab === 'groups' ? (
              <TelegramGroups projects={projects} onProjectsChanged={loadProjects} />
            ) : currentTab === 'decisions' ? (
              <DecisionInbox
                projects={projects}
                onProjectsChanged={() => {
                  loadProjects();
                  loadDecisionRequests();
                }}
              />
            ) : currentTab === 'employees' ? (
              <EmployeeManager
                onViewWork={(employee) => {
                  setWorkPerson(employee.id);
                  openTab('actions');
                }}
                employees={employees}
                projects={projects}
                onAdd={() => {
                  setMemberDialogLabel('Add employee');
                  setMemberOpen(true);
                }}
                onUpdated={loadEmployees}
              />
            ) : currentTab === 'trash' ? (
              <div className="space-y-6">
                <div>
                  <h1>Trash</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Projects here are hidden from employees. Restore them whenever you need to.
                  </p>
                </div>
                {trashedProjects.length ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {trashedProjects.map((proj) => (
                      <Card key={proj.id}>
                        <CardContent className="flex items-center gap-3">
                          <FolderKanban className="size-5 shrink-0 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{proj.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {proj.clientName}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => restoreProject(proj.id, false)}
                            >
                              Restore
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => restoreProject(proj.id, true)}
                            >
                              Restore & Reopen
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Empty
                    icon={Trash2}
                    title="Trash is empty"
                    description="Projects you move to trash stay here until you restore them."
                  />
                )}
              </div>
            ) : currentTab === 'drive' ? (
              <GoogleDrive />
            ) : currentTab === 'projects' && viewMode === 'directory' ? (
              /* Actionable 21: Obvious All Projects Directory Screen */
              <ProjectDirectoryView
                projects={projects}
                decisionRequests={decisionRequests}
                onSelectProject={handleSelectProjectFromDir}
                onOpenGroups={() => openTab('groups')}
              />
            ) : currentTab === 'projects' && viewMode === 'detail' && selectedProject ? (
              /* Actionables 1, 3, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20: Detailed Project Workspace */
              <ProjectDetailView
                key={selectedProject.id}
                project={selectedProject}
                allProjects={projects}
                employees={employees}
                decisionRequests={decisionRequests}
                onBack={() => goBack({ section: 'projects' })}
                onProjectUpdated={loadProjects}
                onQueriesUpdated={loadDecisionRequests}
                onOpenTrashModal={() => setTrashConfirmOpen(true)}
                onOpenCompleteModal={() => setCompleteConfirmOpen(true)}
                onOpenFactsModal={() => setFactsOpen(true)}
                onOpenMemberModal={() => {
                  setMemberDialogLabel('Add team member');
                  setMemberOpen(true);
                }}
              />
            ) : (
              <div className="space-y-4">
                <h1>Project not found</h1>
                <Empty
                  kind="no-results"
                  icon={FolderKanban}
                  title="No project at this link"
                  description="This link may be out of date, or the project may have moved to trash."
                  action={
                    <Button size="sm" onClick={() => openTab('projects')}>
                      View all projects
                    </Button>
                  }
                />
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Sticky Navigation Footer: fixed 4 core destinations */}
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 items-center border-t bg-card/95 px-2 pt-2 backdrop-blur lg:hidden"
        aria-label="Mobile navigation"
      >
        {['today', 'decisions', 'chats', 'projects'].map((id) => {
          const Icon = sectionIcons[id];
          const section = founderSections.find((item) => item.id === id);
          const label = section?.phone || section?.label || id;
          const active = currentTab === id;
          return (
            <Button
              key={id}
              variant="ghost"
              className={`relative h-12 min-h-12 w-full flex-col gap-1 px-1 text-xs ${
                active ? 'text-primary font-semibold' : 'text-muted-foreground'
              }`}
              aria-current={active ? 'page' : undefined}
              onClick={() => openTab(id)}
            >
              <span className="relative inline-flex">
                <Icon className="size-4" aria-hidden="true" />
                {id === 'decisions' && pendingDecisionsCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-warning-fill absolute -top-0.5 -right-1"
                  />
                )}
              </span>
              <span>{label}</span>
              {id === 'decisions' && pendingDecisionsCount > 0 && (
                <span className="sr-only">{pendingDecisionsCount} pending</span>
              )}
            </Button>
          );
        })}
      </nav>

      {/* Add Employee Modal */}
      <EmployeeDialog
        open={memberOpen}
        onOpenChange={setMemberOpen}
        label={memberDialogLabel}
        projects={projects}
        employees={employees}
        defaultProjectId={selectedProject?.id}
        onUpdated={() => Promise.all([loadProjects(), loadEmployees()])}
      />

      <Dialog
        open={completeConfirmOpen}
        onOpenChange={(open) => {
          if (!busy) setCompleteConfirmOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete {selectedProject?.name}?</DialogTitle>
            <DialogDescription>
              The project will be marked completed and unfinished work will be closed.{' '}
              {selectedProject?.telegramGroupChatId
                ? 'Its Telegram group will receive: This project is now completed.'
                : 'No Telegram group is linked.'}{' '}
              History stays available.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setCompleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={completeProject}>
              {busy ? 'Completing…' : 'Complete project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Move to Trash Modal */}
      <Dialog
        open={trashConfirmOpen}
        onOpenChange={(open) => {
          if (!busy) setTrashConfirmOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedProject?.status === 'Completed' ? 'Move to trash' : 'Abandon project'}:{' '}
              {selectedProject?.name}?
            </DialogTitle>
            <DialogDescription>
              {selectedProject?.status === 'Completed'
                ? 'The completed project will move to recoverable trash.'
                : 'The project will be marked abandoned, its unfinished work will be closed, and its linked Telegram group will be notified.'}{' '}
              You can restore its history from Trash later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setTrashConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={busy} onClick={moveToTrash}>
              {busy
                ? 'Closing…'
                : selectedProject?.status === 'Completed'
                  ? 'Move to trash'
                  : 'Abandon & move to trash'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Project Facts Modal */}
      <Dialog
        open={factsOpen}
        onOpenChange={(open) => {
          setFactsOpen(open);
          if (!open) setClientNameError('');
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Project details</DialogTitle>
            <DialogDescription>
              Set the client, location and spaces for this project.
            </DialogDescription>
          </DialogHeader>
          {selectedProject && (
            <form
              key={selectedProject.id}
              noValidate
              onSubmit={(e) => {
                const formData = new FormData(e.currentTarget);
                const clientName = formData.get('clientName')?.trim();
                if (!clientName) {
                  e.preventDefault();
                  setClientNameError('Enter a client name.');
                  return;
                }
                setClientNameError('');
                saveForm(
                  e,
                  `/api/founder/projects/${selectedProject.id}`,
                  'PATCH',
                  () => setFactsOpen(false),
                  'Project details updated.',
                );
              }}
              className="space-y-4"
            >
              <Field label="Client name">
                <Input
                  name="clientName"
                  defaultValue={selectedProject.clientName}
                  aria-invalid={Boolean(clientNameError)}
                  onChange={() => {
                    if (clientNameError) setClientNameError('');
                  }}
                />
                <FieldError>{clientNameError}</FieldError>
              </Field>
              <Field label="Location / city">
                <datalist id="iksha-cities">
                  {[
                    ...new Set([
                      'Bangalore',
                      'Nellore',
                      'Coimbatore',
                      ...projects.map((project) => project.location).filter(Boolean),
                    ]),
                  ].map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
                <Input
                  list="iksha-cities"
                  name="location"
                  maxLength={200}
                  defaultValue={selectedProject.location}
                  placeholder="Bangalore, Nellore, Coimbatore…"
                />
              </Field>
              <Field label="Spaces, one per line">
                <Textarea
                  name="spacesText"
                  maxLength={6100}
                  defaultValue={(selectedProject.spaces || []).join('\n')}
                  className="min-h-28"
                  placeholder={'Living room\nKitchen\nBedroom 1'}
                />
              </Field>
              <DialogFooter>
                <Button
                  type="button"
                  variant="destructive-outline"
                  className="mr-auto"
                  onClick={() => {
                    setFactsOpen(false);
                    setTrashConfirmOpen(true);
                  }}
                >
                  <Trash2 /> Move to trash
                </Button>
                <Button type="button" variant="outline" onClick={() => setFactsOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Save changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
