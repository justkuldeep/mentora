import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  BarChart3,
  Users,
  FolderKanban,
  BookOpen,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Flag,
  ExternalLink,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { LoadingScreen, EmptyState } from '../components/ui/Feedback';
import { cn } from '../lib/utils';

const TABS = [
  { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'projects', label: 'Project Definitions', icon: FolderKanban },
  { id: 'resources', label: 'Curated Resources', icon: BookOpen },
  { id: 'ai-reviews', label: 'AI Content Review', icon: Sparkles },
];

export function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('analytics');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [projectsData, setProjectsData] = useState({ templates: [], liveProjects: [] });
  const [resourcesData, setResourcesData] = useState({ curated: [], recentProjectResources: [] });
  const [aiReviews, setAiReviews] = useState({ roadmaps: [], assessments: [], conversations: [] });

  // New Project Template form
  const [projForm, setProjForm] = useState({
    title: '',
    domain: 'Full Stack Web Development',
    difficulty: 'intermediate',
    estimatedHours: 14,
    description: '',
    whyBuildThis: '',
    technologies: 'React, Node.js, MongoDB',
  });
  // New Curated Resource form
  const [resForm, setResForm] = useState({
    title: '',
    url: '',
    resourceType: 'video',
    provider: 'YouTube · Curated',
    topicTags: 'JavaScript, React',
    difficulty: 'beginner',
    description: '',
    stepNumber: 1,
    stepTitle: 'Core Foundations',
  });

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [a, u, p, r, ai] = await Promise.all([
        api.adminGetAnalytics(),
        api.adminGetUsers(),
        api.adminGetProjects(),
        api.adminGetResources(),
        api.adminGetAiReviews(),
      ]);
      setAnalytics(a);
      setUsers(u.users || []);
      setProjectsData(p);
      setResourcesData(r);
      setAiReviews(ai);
    } catch (err) {
      notify(err.message || 'Could not load Admin Studio.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return (
      <AppShell title="Mentora Admin Studio">
        <EmptyState
          icon={ShieldCheck}
          title="Admin Access Required"
          description="Sign in with the Mentora Instant Demo account or an Admin role account to manage users, project blueprints, curated resources, and AI content reviews."
        />
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell title="Mentora Admin Studio">
        <LoadingScreen label="Loading platform analytics and content management tools..." />
      </AppShell>
    );
  }

  const kpis = analytics?.kpis || {};

  return (
    <AppShell
      title="Mentora Admin & Content Management Studio"
      subtitle="Manage users, project definitions, curated learning resources, AI reviews & platform analytics"
    >
      <div className="space-y-6">
        {toast && (
          <div className="p-3 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/35 text-xs font-semibold text-[#5E1423] dark:text-[#F0B4C0] animate-scale-in">
            {toast}
          </div>
        )}

        {/* Tab Bar */}
        <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#FBF8F3] dark:bg-[#141011] border border-[#DFD2BE] dark:border-[#2C2426]">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                'flex-1 min-w-[130px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all',
                tab === id
                  ? 'gradient-btn'
                  : 'text-[#4A403A] dark:text-[#CFC0AA] hover:bg-[#EBE0D0]/80 dark:hover:bg-[#1E181A]'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* 1. ANALYTICS TAB */}
        {tab === 'analytics' && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4">
                <span className="text-xs text-slate-500">Registered Learners</span>
                <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
                  {kpis.totalUsers || 0}
                </p>
                <p className="text-[11px] text-slate-500">{kpis.adminCount || 0} admin(s)</p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500">Roadmaps & Projects</span>
                <p className="text-2xl font-extrabold text-[#7A1C2E] dark:text-[#EE9EB0] mt-1">
                  {kpis.totalProjects || 0}
                </p>
                <p className="text-[11px] text-slate-500">
                  {kpis.totalRoadmaps || 0} roadmaps · {kpis.projectCompletionRate || 0}% done
                </p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500">Assessments Taken</span>
                <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
                  {kpis.totalAssessments || 0}
                </p>
                <p className="text-[11px] text-slate-500">
                  Avg {kpis.avgAssessmentScore || 0}% · {kpis.assessmentPassRate || 0}% pass
                </p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500">AI & Sandbox Usage</span>
                <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
                  {(kpis.totalConversations || 0) + (kpis.totalSandboxes || 0)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {kpis.totalConversations || 0} mentor · {kpis.totalSandboxes || 0} sandboxes
                </p>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-5">
                <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-4">
                  Platform Module Activity
                </h3>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics?.moduleUsage || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DFD2BE" opacity={0.4} />
                      <XAxis dataKey="module" tick={{ fontSize: 11, fill: '#6B5D54' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B5D54' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#7A1C2E" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-4">
                  Top Practiced Skills Across Platform
                </h3>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics?.topSkills || []} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#DFD2BE" opacity={0.4} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#6B5D54' }} />
                      <YAxis dataKey="skill" type="category" width={100} tick={{ fontSize: 11, fill: '#6B5D54' }} />
                      <Tooltip />
                      <Bar dataKey="learners" fill="#110E0E" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* 2. USERS TAB */}
        {tab === 'users' && (
          <Card className="p-5 space-y-4 animate-fade-in">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
              Platform Users ({users.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5D8C5] dark:border-[#2A2224] text-slate-500">
                    <th className="py-2.5 pr-4">Learner</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Level</th>
                    <th className="py-2.5 pr-4">Roadmaps / Done</th>
                    <th className="py-2.5 pr-4">XP & Streak</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE5D6] dark:divide-[#241D1F]">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="py-3 pr-4">
                        <div className="font-bold text-[#110E0E] dark:text-[#F5EFE6]">{u.name}</div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={u.role === 'admin' ? 'primary' : 'default'}>{u.role}</Badge>
                      </td>
                      <td className="py-3 pr-4 capitalize">{u.currentLevel}</td>
                      <td className="py-3 pr-4">
                        {u.roadmapsCount} roadmaps · {u.completedProjectsCount} projects · {u.assessmentsCount} quizzes
                      </td>
                      <td className="py-3 pr-4 font-semibold">
                        {u.xpPoints} XP · {u.streakDays}d
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const nextRole = u.role === 'admin' ? 'learner' : 'admin';
                            await api.adminUpdateUserRole(u._id, nextRole);
                            setUsers((prev) =>
                              prev.map((item) =>
                                item._id === u._id ? { ...item, role: nextRole } : item
                              )
                            );
                            notify(`Updated ${u.name} role to ${nextRole}.`);
                          }}
                        >
                          Set {u.role === 'admin' ? 'Learner' : 'Admin'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* 3. PROJECT DEFINITIONS TAB */}
        {tab === 'projects' && (
          <div className="space-y-6 animate-fade-in">
            <Card className="p-5 space-y-4">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#7A1C2E]" /> Add Curated Project Definition
              </h3>
              <form
                className="grid grid-cols-1 md:grid-cols-2 gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await api.adminCreateProject({
                    ...projForm,
                    estimatedHours: Number(projForm.estimatedHours),
                    technologies: projForm.technologies.split(',').map((s) => s.trim()).filter(Boolean),
                    skillsRequired: projForm.technologies.split(',').map((s) => s.trim()).filter(Boolean),
                  });
                  setProjectsData((prev) => ({
                    ...prev,
                    templates: [res.template, ...(prev.templates || [])],
                  }));
                  setProjForm({
                    title: '',
                    domain: 'Full Stack Web Development',
                    difficulty: 'intermediate',
                    estimatedHours: 14,
                    description: '',
                    whyBuildThis: '',
                    technologies: 'React, Node.js, MongoDB',
                  });
                  notify('Project definition added to Mentora catalog!');
                }}
              >
                <input
                  required
                  placeholder="Project title"
                  value={projForm.title}
                  onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                  className="rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <input
                  required
                  placeholder="Domain (e.g. Full Stack Web Development)"
                  value={projForm.domain}
                  onChange={(e) => setProjForm({ ...projForm, domain: e.target.value })}
                  className="rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <div className="flex gap-2">
                  <select
                    value={projForm.difficulty}
                    onChange={(e) => setProjForm({ ...projForm, difficulty: e.target.value })}
                    className="flex-1 rounded-xl px-3 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="expert">Expert</option>
                  </select>
                  <input
                    type="number"
                    min={2}
                    max={200}
                    value={projForm.estimatedHours}
                    onChange={(e) => setProjForm({ ...projForm, estimatedHours: e.target.value })}
                    className="w-28 rounded-xl px-3 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                    placeholder="Hours"
                  />
                </div>
                <input
                  placeholder="Technologies (comma separated)"
                  value={projForm.technologies}
                  onChange={(e) => setProjForm({ ...projForm, technologies: e.target.value })}
                  className="rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Project description & objectives..."
                  value={projForm.description}
                  onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
                  className="md:col-span-2 rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <div className="md:col-span-2 flex justify-end">
                  <Button type="submit" size="sm">
                    <Plus className="w-3.5 h-3.5" /> Save Project Definition
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Curated Project Definitions ({projectsData.templates?.length || 0})
              </h3>
              <div className="space-y-3">
                {(projectsData.templates || []).map((tpl) => (
                  <div
                    key={tpl._id}
                    className="p-4 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="dark">{tpl.domain}</Badge>
                        <Badge variant="primary" className="capitalize">{tpl.difficulty}</Badge>
                        <Badge>{tpl.estimatedHours}h</Badge>
                      </div>
                      <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">{tpl.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tpl.description}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await api.adminDeleteProject(tpl._id);
                        setProjectsData((prev) => ({
                          ...prev,
                          templates: prev.templates.filter((x) => x._id !== tpl._id),
                        }));
                        notify('Project definition removed.');
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* 4. CURATED RESOURCES TAB */}
        {tab === 'resources' && (
          <div className="space-y-6 animate-fade-in">
            <Card className="p-5 space-y-4">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#7A1C2E]" /> Add Curated YouTube Video / Documentation / Tutorial
              </h3>
              <form
                className="grid grid-cols-1 md:grid-cols-2 gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await api.adminCreateResource({
                    ...resForm,
                    stepNumber: Number(resForm.stepNumber),
                    topicTags: resForm.topicTags.split(',').map((s) => s.trim()).filter(Boolean),
                  });
                  setResourcesData((prev) => ({
                    ...prev,
                    curated: [res.resource, ...(prev.curated || [])],
                  }));
                  setResForm({
                    title: '',
                    url: '',
                    resourceType: 'video',
                    provider: 'YouTube · Curated',
                    topicTags: 'JavaScript, React',
                    difficulty: 'beginner',
                    description: '',
                    stepNumber: 1,
                    stepTitle: 'Core Foundations',
                  });
                  notify('Curated resource added — will flow automatically into matching roadmaps!');
                }}
              >
                <input
                  required
                  placeholder="Resource title"
                  value={resForm.title}
                  onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
                  className="rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <input
                  required
                  type="url"
                  placeholder="https://..."
                  value={resForm.url}
                  onChange={(e) => setResForm({ ...resForm, url: e.target.value })}
                  className="rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <div className="flex gap-2">
                  <select
                    value={resForm.resourceType}
                    onChange={(e) => setResForm({ ...resForm, resourceType: e.target.value })}
                    className="flex-1 rounded-xl px-3 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                  >
                    <option value="video">YouTube / Video</option>
                    <option value="documentation">Documentation</option>
                    <option value="official_guide">Official Guide</option>
                    <option value="tutorial">Tutorial</option>
                    <option value="article">Article</option>
                  </select>
                  <select
                    value={resForm.difficulty}
                    onChange={(e) => setResForm({ ...resForm, difficulty: e.target.value })}
                    className="flex-1 rounded-xl px-3 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <input
                  placeholder="Topic tags (comma separated)"
                  value={resForm.topicTags}
                  onChange={(e) => setResForm({ ...resForm, topicTags: e.target.value })}
                  className="rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <textarea
                  rows={2}
                  placeholder="Short description..."
                  value={resForm.description}
                  onChange={(e) => setResForm({ ...resForm, description: e.target.value })}
                  className="md:col-span-2 rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B]"
                />
                <div className="md:col-span-2 flex justify-end">
                  <Button type="submit" size="sm">
                    <Plus className="w-3.5 h-3.5" /> Add Curated Resource
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Global Curated Catalog ({resourcesData.curated?.length || 0})
              </h3>
              <div className="space-y-2.5">
                {(resourcesData.curated || []).map((r) => (
                  <div
                    key={r._id}
                    className="p-4 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary" className="capitalize">{r.resourceType}</Badge>
                        <Badge>{r.provider}</Badge>
                        <Badge variant="dark">Step {r.stepNumber || 1}</Badge>
                      </div>
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] hover:text-[#7A1C2E] inline-flex items-center gap-1"
                      >
                        {r.title} <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{r.description}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await api.adminDeleteResource(r._id);
                        setResourcesData((prev) => ({
                          ...prev,
                          curated: prev.curated.filter((x) => x._id !== r._id),
                        }));
                        notify('Curated resource deleted.');
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* 5. AI CONTENT REVIEW TAB */}
        {tab === 'ai-reviews' && (
          <div className="space-y-6 animate-fade-in">
            <Card className="p-5 space-y-3">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Review AI-Generated Roadmaps ({aiReviews.roadmaps?.length || 0})
              </h3>
              <div className="space-y-2.5">
                {(aiReviews.roadmaps || []).map((rm) => (
                  <div
                    key={rm._id}
                    className="p-3.5 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge variant={rm.reviewStatus === 'flagged' ? 'danger' : 'success'}>
                          {rm.reviewStatus || 'approved'}
                        </Badge>
                        <Badge variant="dark">{rm.targetDomain}</Badge>
                        <span className="text-[11px] text-slate-500">
                          Learner: {rm.userId?.name || 'User'}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                        {rm.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await api.adminReviewAiItem('roadmap', rm._id, {
                            reviewStatus: 'approved',
                          });
                          setAiReviews((prev) => ({
                            ...prev,
                            roadmaps: prev.roadmaps.map((x) =>
                              x._id === rm._id ? { ...x, reviewStatus: 'approved' } : x
                            ),
                          }));
                          notify('AI Roadmap approved.');
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await api.adminReviewAiItem('roadmap', rm._id, {
                            reviewStatus: 'flagged',
                            reviewerNote: 'Flagged for curriculum review',
                          });
                          setAiReviews((prev) => ({
                            ...prev,
                            roadmaps: prev.roadmaps.map((x) =>
                              x._id === rm._id ? { ...x, reviewStatus: 'flagged' } : x
                            ),
                          }));
                          notify('AI Roadmap flagged for review.');
                        }}
                      >
                        <Flag className="w-3.5 h-3.5" /> Flag
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Recent AI Mentor Sessions ({aiReviews.conversations?.length || 0})
              </h3>
              <div className="space-y-2">
                {(aiReviews.conversations || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No mentor transcripts recorded yet.</p>
                ) : (
                  aiReviews.conversations.map((c) => (
                    <div
                      key={c._id}
                      className="p-3 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                          {c.projectTitle} · {c.userId?.name || 'Learner'}
                        </span>
                        <Badge>{c.messageCount} msgs</Badge>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 truncate">
                        {c.lastMessagePreview}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
