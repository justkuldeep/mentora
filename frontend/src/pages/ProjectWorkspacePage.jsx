import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  BookOpen,
  Lightbulb,
  Target,
  Layers,
  Save,
  Trophy,
  Sparkles,
  FileText,
  ChevronRight,
  CheckSquare,
  Square,
  Eye,
  EyeOff,
  Terminal,
  ClipboardCheck,
  Clock,
  GraduationCap,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { LoadingScreen, EmptyState } from '../components/ui/Feedback';
import { AIMentorPanel } from '../components/workspace/AIMentorPanel';
import { CodeSandbox } from '../components/workspace/CodeSandbox';
import { ResourceList } from '../components/workspace/ResourceList';
import { ConceptLearningTab } from '../components/workspace/ConceptLearningTab';
import { QuizChallengeTab } from '../components/workspace/QuizChallengeTab';
import { DIFFICULTY_STYLES, cn } from '../lib/utils';

const WORKSPACE_TABS = [
  { id: 'concepts', label: 'Concepts', icon: GraduationCap },
  { id: 'milestones', label: 'Milestones', icon: CheckSquare },
  { id: 'sandbox', label: 'Code Sandbox', icon: Terminal },
  { id: 'assessments', label: 'Quiz & Challenge', icon: ClipboardCheck },
  { id: 'resources', label: 'Resources', icon: BookOpen },
  { id: 'overview', label: 'Overview & Feedback', icon: Target },
];

export function ProjectWorkspacePage() {
  const { id } = useParams();
  const { systemStatus } = useAuth();

  const [project, setProject] = useState(null);
  const [roadmap, setRoadmap] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [resources, setResources] = useState([]);
  const [recentAssessments, setRecentAssessments] = useState([]);
  const [nextProject, setNextProject] = useState(null);

  const [activeTab, setActiveTab] = useState('concepts');
  const [activeMilestoneId, setActiveMilestoneId] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [showCodeHint, setShowCodeHint] = useState(false);
  const [sandboxExpanded, setSandboxExpanded] = useState(false);
  const [mentorRefreshSignal, setMentorRefreshSignal] = useState(0);
  const [feedbackRating, setFeedbackRating] = useState(null);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [loggingTime, setLoggingTime] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        // Ensure project is started when entering workspace
        await api.startProject(id).catch(() => {});
        const res = await api.getProject(id);
        if (!active) return;
        setProject(res.project);
        setRoadmap(res.roadmap);
        setMilestones(res.milestones || []);
        setResources(res.resources || []);
        setRecentAssessments(res.recentAssessments || []);
        setNextProject(res.nextProject || null);
        setFeedbackRating(res.project?.learnerFeedback?.rating || null);
        setFeedbackNote(res.project?.learnerFeedback?.note || '');

        const list = res.milestones || [];
        const focus =
          list.find((m) => m.status === 'in_progress') ||
          list.find((m) => m.status === 'not_started') ||
          list[0];
        if (focus) {
          setActiveMilestoneId(focus._id);
          setNotesDraft(focus.userNotes || '');
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load project workspace.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const activeMilestone =
    milestones.find((m) => m._id === activeMilestoneId) || milestones[0] || null;

  const selectMilestone = (m) => {
    setActiveMilestoneId(m._id);
    setNotesDraft(m.userNotes || '');
    setShowCodeHint(false);
    setActiveTab('milestones');
  };

  const handleToggleTask = async (milestoneId, taskId, nextCompleted) => {
    try {
      const res = await api.toggleTask(project._id, milestoneId, taskId, nextCompleted);
      setMilestones(res.milestones);
      setProject(res.project);
      if (res.newlyAwarded?.length) {
        showToast(`Achievement Unlocked: ${res.newlyAwarded.map((a) => a.title).join(', ')}!`);
      }
    } catch (err) {
      showToast(err.message || 'Could not update task');
    }
  };

  const handleUpdateMilestoneStatus = async (milestoneId, nextStatus) => {
    setSaving(true);
    try {
      const res = await api.updateMilestone(project._id, milestoneId, {
        status: nextStatus,
        userNotes: notesDraft,
      });
      setMilestones(res.milestones);
      setProject(res.project);

      if (res.newlyAwarded?.length) {
        showToast(`Achievement Unlocked: ${res.newlyAwarded.map((a) => a.title).join(', ')}!`);
      } else if (nextStatus === 'completed') {
        showToast('Milestone completed! Progress updated.');
        const currentIdx = res.milestones.findIndex((m) => m._id === milestoneId);
        if (currentIdx >= 0 && currentIdx < res.milestones.length - 1) {
          const nextM = res.milestones[currentIdx + 1];
          setActiveMilestoneId(nextM._id);
          setNotesDraft(nextM.userNotes || '');
          setShowCodeHint(false);
        }
      }
    } catch (err) {
      showToast(err.message || 'Could not update milestone.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!activeMilestone) return;
    setSaving(true);
    try {
      const res = await api.updateMilestone(project._id, activeMilestone._id, {
        userNotes: notesDraft,
      });
      setMilestones(res.milestones);
      showToast('Engineering notes saved.');
    } catch (err) {
      showToast(err.message || 'Could not save notes.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBookmark = async (resourceId, bookmarked) => {
    try {
      const res = await api.toggleResourceBookmark(project._id, resourceId, bookmarked);
      setResources((prev) => prev.map((r) => (r._id === resourceId ? res.resource : r)));
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <AppShell title="Project Workspace">
        <LoadingScreen label="Booting your project learning workspace..." />
      </AppShell>
    );
  }

  if (error || !project) {
    return (
      <AppShell title="Project Workspace">
        <EmptyState
          icon={Layers}
          title="Workspace unavailable"
          description={error || 'This project could not be found.'}
          action={
            <Link to="/roadmaps">
              <Button>Back to Roadmaps</Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const completedCount = milestones.filter((m) => m.status === 'completed').length;

  return (
    <AppShell
      title={project.title}
      subtitle={`${project.levelTitle} · ${completedCount}/${milestones.length} Milestones Completed`}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeTab === 'sandbox' ? 'secondary' : 'primary'}
            onClick={() => {
              if (activeTab === 'sandbox') {
                setActiveTab('milestones');
                setSandboxExpanded(false);
              } else {
                setActiveTab('sandbox');
              }
            }}
          >
            <Terminal className="w-3.5 h-3.5" />
            {activeTab === 'sandbox' ? 'View Milestones' : 'Open Sandbox'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={loggingTime}
            onClick={async () => {
              setLoggingTime(true);
              try {
                const res = await api.logStudyTime(project._id, 15);
                setProject((prev) => ({ ...prev, studyMinutes: res.studyMinutes }));
                showToast(`Logged 15m study session (${res.studyMinutes}m total on this project)!`);
              } catch {
                showToast('Could not log study session.');
              } finally {
                setLoggingTime(false);
              }
            }}
          >
            <Clock className="w-3.5 h-3.5" /> +15m Study ({project.studyMinutes || 0}m)
          </Button>
          <Link to={`/projects/${project._id}`}>
            <Button variant="outline" size="sm">
              <FileText className="w-3.5 h-3.5" /> Brief
            </Button>
          </Link>
          {roadmap && (
            <Link to={`/roadmaps/${roadmap._id}`}>
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" /> Roadmap
              </Button>
            </Link>
          )}
        </div>
      }
    >
      {/* Toast Notification */}
      {toast && (
        <div className="animate-scale-in fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-[#110E0E] dark:bg-[#F5EFE6] text-[#F5EFE6] dark:text-[#110E0E] text-xs font-semibold shadow-xl flex items-center gap-2 border border-[#7A1C2E]/60">
          <Sparkles className="w-4 h-4 text-[#E59AA9] dark:text-[#7A1C2E]" />
          {toast}
        </div>
      )}

      {/* Top Project Progress Banner */}
      <Card className="p-4 sm:p-5 mb-6 border-[#7A1C2E]/25">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={DIFFICULTY_STYLES[project.difficulty]}>{project.difficulty}</Badge>
            {(project.technologies || []).slice(0, 5).map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>

          <div className="w-full md:w-80">
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-slate-500">
                {project.status === 'completed' ? 'Project Completed!' : 'Project Progress'}
              </span>
              <span className="text-[#7A1C2E] dark:text-[#EE9EB0]">{project.progressPercentage}%</span>
            </div>
            <ProgressBar value={project.progressPercentage} size="md" />
          </div>
        </div>

        {project.status === 'completed' && nextProject && (
          <div className="mt-4 pt-4 border-t border-[#E5D8C5] dark:border-[#2A2224] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#7A1C2E] dark:text-[#EE9EB0]">
              <Trophy className="w-4.5 h-4.5" />
              Project Complete! Your next build is unlocked: <strong>{nextProject.title}</strong>
            </div>
            <Link to={`/projects/${nextProject._id}`}>
              <Button size="sm">
                Next Project <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        )}
      </Card>

      {/* Main Split Grid: Learning Workspace (7/12 or 12/12 when IDE expanded) + Contextual AI Mentor (5/12) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Milestones + Code Sandbox + Overview + Prerequisites + Resources */}
        <div className={cn('space-y-5', sandboxExpanded && activeTab === 'sandbox' ? 'xl:col-span-12' : 'xl:col-span-7')}>
          {/* Tab Navigation */}
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#FBF8F3]/90 dark:bg-[#141011]/90 border border-[#DFD2BE] dark:border-[#2C2426]">
            {WORKSPACE_TABS.map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  setActiveTab(tabId);
                  if (tabId !== 'sandbox') setSandboxExpanded(false);
                }}
                className={cn(
                  'flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200',
                  activeTab === tabId
                    ? 'gradient-btn'
                    : 'text-[#4A403A] dark:text-[#CFC0AA] hover:bg-[#EBE0D0]/80 dark:hover:bg-[#1F191B]'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
                {tabId === 'resources' && (
                  <span className="opacity-75">({resources.length})</span>
                )}
              </button>
            ))}
          </div>

          {activeTab === 'concepts' && (
            <ConceptLearningTab
              project={project}
              onProjectUpdated={(updated) => setProject(updated)}
              onOpenSandbox={() => setActiveTab('sandbox')}
              onAskMentorConcept={async (promptText) => {
                try {
                  await api.sendMentorMessage({
                    projectId: project._id,
                    message: promptText,
                    mode: 'concept',
                    activeMilestoneId: activeMilestone?._id || null,
                    hintFirst: true,
                  });
                  setMentorRefreshSignal((n) => n + 1);
                  showToast('Mentora AI Assistant answered in the right panel!');
                } catch {
                  showToast('Could not reach Mentora AI Assistant.');
                }
              }}
            />
          )}

          {activeTab === 'assessments' && (
            <QuizChallengeTab
              project={project}
              initialAttempts={recentAssessments}
              onAssessmentCompleted={(res) => {
                if (res.attempt) setRecentAssessments((prev) => [res.attempt, ...prev]);
                showToast('Assessment recorded & synced with Mentora Adaptive Engine!');
              }}
            />
          )}

          {activeTab === 'sandbox' && (
            <CodeSandbox
              project={project}
              activeMilestone={activeMilestone}
              expanded={sandboxExpanded}
              onToggleExpand={() => setSandboxExpanded((prev) => !prev)}
              onMentorSynced={() => setMentorRefreshSignal((n) => n + 1)}
              onToast={showToast}
            />
          )}

          {activeTab === 'milestones' && (
            <div className="space-y-5 animate-fade-in">
              {/* Milestone Selector Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {milestones.map((m) => {
                  const isActive = activeMilestone?._id === m._id;
                  const isDone = m.status === 'completed';
                  return (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => selectMilestone(m)}
                      className={cn(
                        'shrink-0 px-3.5 py-2.5 rounded-xl border text-left transition-all duration-200 flex items-center gap-2 max-w-[240px]',
                        isActive
                          ? 'bg-[#7A1C2E]/12 border-[#7A1C2E] text-[#110E0E] dark:text-[#F5EFE6]'
                          : 'bg-[#FBF8F3] dark:bg-[#161213] border-[#DFD2BE] dark:border-[#2C2426] text-[#4A403A] dark:text-[#D4C5B0] hover:border-[#7A1C2E]/45'
                      )}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#110E0E] dark:text-[#F5EFE6] shrink-0" />
                      ) : (
                        <Circle
                          className={cn(
                            'w-4 h-4 shrink-0',
                            m.status === 'in_progress' ? 'text-[#7A1C2E] dark:text-[#EE9EB0]' : 'text-slate-400'
                          )}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase text-slate-500">
                          Step {m.orderIndex}
                        </p>
                        <p className="text-xs font-semibold truncate">{m.title}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Milestone Detail Card */}
              {activeMilestone && (
                <Card className="p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="primary">Milestone {activeMilestone.orderIndex}</Badge>
                        <Badge
                          variant={
                            activeMilestone.status === 'completed'
                              ? 'success'
                              : activeMilestone.status === 'in_progress'
                              ? 'primary'
                              : 'default'
                          }
                        >
                          {activeMilestone.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
                        {activeMilestone.title}
                      </h2>
                    </div>

                    {activeMilestone.status === 'completed' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        loading={saving}
                        onClick={() => handleUpdateMilestoneStatus(activeMilestone._id, 'in_progress')}
                      >
                        Reopen Step
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        loading={saving}
                        onClick={() => handleUpdateMilestoneStatus(activeMilestone._id, 'completed')}
                      >
                        <CheckCircle2 className="w-4 h-4" /> Mark Complete
                      </Button>
                    )}
                  </div>

                  {/* Explanation */}
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeMilestone.explanation}
                  </p>

                  {/* Learning Objectives */}
                  {activeMilestone.learningObjectives?.length > 0 && (
                    <div className="p-4 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426]">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Learning Objectives
                      </p>
                      <ul className="space-y-1.5 text-xs text-[#2A2422] dark:text-[#E5D9C7]">
                        {activeMilestone.learningObjectives.map((obj, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <ChevronRight className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Interactive Checkable Tasks */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Implementation Tasks
                      </p>
                      <span className="text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0]">
                        {activeMilestone.tasks.filter((t) => t.completed).length}/
                        {activeMilestone.tasks.length} checked
                      </span>
                    </div>
                    <div className="space-y-2">
                      {activeMilestone.tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() =>
                            handleToggleTask(activeMilestone._id, task.id, !task.completed)
                          }
                          className={cn(
                            'w-full text-left p-3.5 rounded-xl border transition-all duration-200 flex items-start gap-3',
                            task.completed
                              ? 'bg-[#EBE0D0]/65 dark:bg-[#1D1819] border-[#D4C3A8] dark:border-[#2E2726] text-slate-500 dark:text-slate-400'
                              : 'bg-[#FBF8F3] dark:bg-[#161213] border-[#DFD2BE] dark:border-[#2C2426] text-[#110E0E] dark:text-[#F5EFE6] hover:border-[#7A1C2E]/50 hover:translate-x-0.5'
                          )}
                        >
                          {task.completed ? (
                            <CheckSquare className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4.5 h-4.5 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <span className={cn('text-xs sm:text-sm', task.completed && 'line-through')}>
                            {task.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional Engineering Hint (Reveal on Demand) */}
                  {activeMilestone.codeHint && (
                    <div className="rounded-xl border border-[#7A1C2E]/25 bg-[#7A1C2E]/8 dark:bg-[#94253B]/15 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#7A1C2E] dark:text-[#EE9EB0] flex items-center gap-1.5">
                          <Lightbulb className="w-4 h-4" /> Engineering Nudge / Hint
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowCodeHint((v) => !v)}
                          className="text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] hover:underline inline-flex items-center gap-1"
                        >
                          {showCodeHint ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hide Hint
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Reveal Hint
                            </>
                          )}
                        </button>
                      </div>
                      {showCodeHint && (
                        <p className="animate-fade-up mt-2.5 text-xs text-[#3B111A] dark:text-[#F5DCE1] leading-relaxed">
                          {activeMilestone.codeHint}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Expected Outcome */}
                  {activeMilestone.expectedOutcome && (
                    <div className="p-4 rounded-xl bg-[#110E0E] text-[#F5EFE6] dark:bg-[#1E1719] border border-[#7A1C2E]/35 text-xs leading-relaxed">
                      <strong className="uppercase tracking-wider text-[11px] text-[#F0B4C0] block mb-1">
                        Expected Outcome
                      </strong>
                      {activeMilestone.expectedOutcome}
                    </div>
                  )}

                  {/* Personal Engineering Notes */}
                  <div className="pt-2 border-t border-[#E5D8C5] dark:border-[#2A2224] space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#2A2422] dark:text-[#DFD3C0]">
                        Your Build Notes & Takeaways
                      </label>
                      <Button variant="ghost" size="sm" onClick={handleSaveNotes} loading={saving}>
                        <Save className="w-3.5 h-3.5" /> Save Notes
                      </Button>
                    </div>
                    <textarea
                      rows={3}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Jot down architecture decisions, repo links, bugs you solved, or questions to revisit..."
                      className="w-full rounded-xl px-3.5 py-2.5 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                    />
                  </div>
                </Card>
              )}
            </div>
          )}

          {activeTab === 'overview' && (
            <Card className="p-6 space-y-5 animate-fade-in">
              <div>
                <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2">
                  Project Overview
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {project.overview || project.description}
                </p>
              </div>
              {project.whyBuildThis && (
                <div className="p-4 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/25 text-sm text-[#2A2422] dark:text-[#E5D9C7]">
                  <strong className="text-[#7A1C2E] dark:text-[#EE9EB0]">Why Build This: </strong>
                  {project.whyBuildThis}
                </div>
              )}
              <div>
                <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2">
                  What You Will Learn
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  {(project.learningOutcomes || []).map((o, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {project.expectedFinalOutcome && (
                <div className="p-4 rounded-xl bg-[#110E0E] text-[#F5EFE6] dark:bg-[#1E1719] border border-[#7A1C2E]/35 text-xs sm:text-sm">
                  <strong className="text-[#F0B4C0]">Expected Final Deliverable: </strong>
                  {project.expectedFinalOutcome}
                </div>
              )}

              {/* Prerequisites */}
              {project.prerequisites?.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Prerequisites
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {project.prerequisites.map((p, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] text-xs flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0" />
                        <span>{p}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Module 8: Learner Difficulty Feedback -> Feeds Adaptive Learning Engine */}
              <div className="pt-4 border-t border-[#E5D8C5] dark:border-[#2A2224] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                      How does this project's difficulty feel?
                    </h4>
                    <p className="text-xs text-slate-500">
                      Your feedback directly calibrates Mentora's Adaptive Learning Engine for upcoming builds.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'too_easy', label: 'Too Easy — Push Me Harder' },
                    { id: 'just_right', label: 'Just Right' },
                    { id: 'too_hard', label: 'Too Hard — Add More Guidance' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFeedbackRating(opt.id)}
                      className={cn(
                        'px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all',
                        feedbackRating === opt.id
                          ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] shadow-sm'
                          : 'bg-[#F5EFE6] dark:bg-[#191415] border-[#DDD0BC] dark:border-[#2E2527] text-[#110E0E] dark:text-[#F5EFE6] hover:border-[#7A1C2E]/50'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Optional note: which concept felt tricky or already familiar?"
                  className="w-full rounded-xl px-3.5 py-2 text-xs bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
                />
                <Button
                  size="sm"
                  disabled={!feedbackRating}
                  loading={savingFeedback}
                  onClick={async () => {
                    if (!feedbackRating) return;
                    setSavingFeedback(true);
                    try {
                      const res = await api.submitProjectFeedback(project._id, {
                        rating: feedbackRating,
                        note: feedbackNote,
                      });
                      setProject(res.project);
                      showToast(res.message || 'Feedback saved to Mentora Adaptive Engine!');
                    } catch (err) {
                      showToast(err.message || 'Could not save feedback.');
                    } finally {
                      setSavingFeedback(false);
                    }
                  }}
                >
                  Save Feedback for Adaptive Engine
                </Button>
              </div>
            </Card>
          )}

          {activeTab === 'prerequisites' && (
            <Card className="p-6 space-y-4 animate-fade-in">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Before You Start
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Make sure you are comfortable with these fundamentals. If anything feels fuzzy, ask the AI Mentor on the right for a concise refresher!
              </p>
              <ul className="space-y-2.5 text-sm text-[#2A2422] dark:text-[#E5D9C7]">
                {(project.prerequisites || []).map((p, i) => (
                  <li
                    key={i}
                    className="p-3.5 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] flex items-center gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {activeTab === 'resources' && (
            <ResourceList
              projectId={project._id}
              resources={resources}
              onToggleBookmark={handleToggleBookmark}
            />
          )}
        </div>

        {/* RIGHT: Contextual AI Project Mentor (Docked) */}
        {!(sandboxExpanded && activeTab === 'sandbox') && (
          <div className="xl:col-span-5 xl:sticky xl:top-20">
            <AIMentorPanel
              project={project}
              activeMilestone={activeMilestone}
              completedCount={completedCount}
              systemStatus={systemStatus}
              refreshSignal={mentorRefreshSignal}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
