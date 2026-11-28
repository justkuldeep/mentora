import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Map as MapIcon,
  Plus,
  CheckCircle2,
  Lock,
  Play,
  Clock,
  ArrowRight,
  GitBranch,
  Trash2,
  Sparkles,
  Layers,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { api } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { LoadingScreen, EmptyState } from '../components/ui/Feedback';
import { AIModeBadge } from '../components/ui/AIModeBadge';
import { DIFFICULTY_STYLES, STATUS_LABELS, STATUS_STYLES, cn } from '../lib/utils';

export function RoadmapPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [roadmaps, setRoadmaps] = useState([]);
  const [selected, setSelected] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleting, setDeleting] = useState(false);
  const [showAdjust, setShowAdjust] = useState(false);
  const [adjLevel, setAdjLevel] = useState('beginner');
  const [adjHours, setAdjHours] = useState(2);
  const [adjStyle, setAdjStyle] = useState('hands_on');
  const [regenerating, setRegenerating] = useState(false);
  const [statusToast, setStatusToast] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const listRes = await api.getRoadmaps();
        const list = listRes.roadmaps || [];
        if (!active) return;
        setRoadmaps(list);

        const targetId = id || list[0]?._id;
        if (targetId) {
          const detail = await api.getRoadmap(targetId);
          if (!active) return;
          setSelected(detail.roadmap);
          setProjects(detail.projects || []);
          setAdjLevel(detail.roadmap?.currentLevel || 'beginner');
        } else {
          setSelected(null);
          setProjects([]);
        }
      } catch {
        if (active) {
          setSelected(null);
          setProjects([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async (rmId) => {
    if (!window.confirm('Delete this roadmap and all its project progress?')) return;
    setDeleting(true);
    try {
      await api.deleteRoadmap(rmId);
      const remaining = roadmaps.filter((r) => r._id !== rmId);
      setRoadmaps(remaining);
      if (remaining[0]) {
        navigate(`/roadmaps/${remaining[0]._id}`);
      } else {
        setSelected(null);
        setProjects([]);
        navigate('/roadmaps');
      }
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Project Roadmaps">
        <LoadingScreen label="Loading your progressive project roadmap..." />
      </AppShell>
    );
  }

  if (!selected) {
    return (
      <AppShell title="Project Roadmaps">
        <EmptyState
          icon={MapIcon}
          title="No Project Roadmaps Yet"
          description="Analyze your learning goal and existing skills to generate a personalized level-by-level project roadmap."
          action={
            <Link to="/analyze">
              <Button>
                <Sparkles className="w-4 h-4" /> Create Your First Roadmap
              </Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const projectById = new Map(projects.map((p) => [p._id, p]));
  const filteredProjects = projects.filter(
    (p) => statusFilter === 'all' || p.status === statusFilter
  );

  // Group projects by level
  const levels = (selected.levels || []).map((lvl) => ({
    ...lvl,
    projects: filteredProjects.filter((p) => p.levelNumber === lvl.levelNumber),
  }));

  return (
    <AppShell
      title="Personalized Project Roadmap"
      subtitle="Build progressively from foundations to production-grade engineering"
      actions={
        <Link to="/analyze">
          <Button size="sm">
            <Plus className="w-4 h-4" /> New Roadmap
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Roadmap Switcher Pills */}
        {roadmaps.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {roadmaps.map((rm) => (
              <Link
                key={rm._id}
                to={`/roadmaps/${rm._id}`}
                className={cn(
                  'px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 inline-flex items-center gap-2',
                  rm._id === selected._id
                    ? 'gradient-btn border-transparent'
                    : 'bg-[#FBF8F3] dark:bg-[#161213] border-[#DFD2BE] dark:border-[#2C2426] text-[#3A322D] dark:text-[#D6C8B4] hover:border-[#7A1C2E]/50'
                )}
              >
                <span>{rm.targetDomain}</span>
                <span className="opacity-80">{rm.completionPercentage}%</span>
              </Link>
            ))}
          </div>
        )}

        {/* Roadmap Header Summary */}
        <Card className="p-6 border-[#7A1C2E]/25">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{selected.targetDomain}</Badge>
                <Badge variant="default" className="capitalize">
                  {selected.currentLevel} track
                </Badge>
                <AIModeBadge aiMeta={selected.aiMeta} compact />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
                {selected.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {selected.summary}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0 min-w-[200px]">
              <div className="w-full">
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-500">
                    {selected.completedProjects}/{selected.totalProjects} Projects Done
                  </span>
                  <span className="text-[#7A1C2E] dark:text-[#EE9EB0]">{selected.completionPercentage}%</span>
                </div>
                <ProgressBar value={selected.completionPercentage} size="md" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAdjust((v) => !v)}
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Adjust / Regenerate
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={deleting}
                  onClick={() => handleDelete(selected._id)}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </Button>
              </div>
            </div>
          </div>

          {statusToast && (
            <div className="mt-4 p-3 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/30 text-xs font-semibold text-[#5E1423] dark:text-[#F0B4C0]">
              {statusToast}
            </div>
          )}

          {/* Module 3: Adjust / Regenerate Roadmap Drawer */}
          {showAdjust && (
            <div className="mt-4 pt-4 border-t border-[#E5D8C5] dark:border-[#2A2224] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end animate-scale-in">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Target Difficulty
                </label>
                <select
                  value={adjLevel}
                  onChange={(e) => setAdjLevel(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs font-semibold bg-[#F5EFE6] dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Hours / Day
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={adjHours}
                  onChange={(e) => setAdjHours(Number(e.target.value))}
                  className="w-full rounded-xl px-3 py-2 text-xs font-semibold bg-[#F5EFE6] dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Learning Style
                </label>
                <select
                  value={adjStyle}
                  onChange={(e) => setAdjStyle(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs font-semibold bg-[#F5EFE6] dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
                >
                  <option value="hands_on">Hands-On</option>
                  <option value="balanced">Balanced</option>
                  <option value="concept_first">Concept First</option>
                  <option value="challenge_driven">Challenge Driven</option>
                </select>
              </div>
              <Button
                size="sm"
                loading={regenerating}
                onClick={async () => {
                  setRegenerating(true);
                  setStatusToast('');
                  try {
                    const res = await api.regenerateRoadmap(selected._id, {
                      currentLevel: adjLevel,
                      availableHoursPerDay: adjHours,
                      learningStyle: adjStyle,
                    });
                    setShowAdjust(false);
                    setStatusToast('Generated an updated Mentora roadmap tuned to your new level & pace!');
                    navigate(`/roadmaps/${res.roadmap._id}`);
                  } catch (err) {
                    setStatusToast(err.message || 'Could not regenerate roadmap.');
                  } finally {
                    setRegenerating(false);
                  }
                }}
              >
                <Sparkles className="w-3.5 h-3.5" /> Regenerate Path
              </Button>
            </div>
          )}

          {/* Module 8: Adaptive Learning History Log */}
          {selected.adaptationHistory?.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[#E5D8C5] dark:border-[#2A2224] space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A1C2E] dark:text-[#EE9EB0] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" /> Applied Adaptive Adjustments ({selected.adaptationHistory.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {selected.adaptationHistory.slice(0, 3).map((item, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-1.5 rounded-xl bg-[#F2E9DC] dark:bg-[#1A1416] border border-[#DFD2BE] dark:border-[#2E2527] text-xs"
                  >
                    <span className="font-bold text-[#110E0E] dark:text-[#F5EFE6]">{item.title}</span>
                    <span className="text-slate-500 ml-1.5">({item.difficultyDelta})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter pills */}
          <div className="mt-5 pt-4 border-t border-[#E5D8C5] dark:border-[#2A2224] flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">Filter status:</span>
            {['all', 'available', 'in_progress', 'completed', 'locked'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200',
                  statusFilter === st
                    ? 'bg-[#7A1C2E] text-[#FBF8F3] shadow-sm'
                    : 'bg-[#EBE0D0]/80 dark:bg-[#1D1819] text-[#3A322D] dark:text-[#D6C8B4] hover:bg-[#DFD2BE] dark:hover:bg-[#2A2224]'
                )}
              >
                {st === 'all' ? `All (${projects.length})` : STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </Card>

        {/* Visual Progressive Level Timeline */}
        <div className="space-y-8">
          {levels.map((lvl) => {
            if (lvl.projects.length === 0) return null;
            return (
              <section key={lvl.levelNumber} className="relative pl-6 sm:pl-8 border-l-2 border-[#7A1C2E]/35 animate-fade-up">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#7A1C2E] to-[#110E0E] text-[#F5EFE6] font-display font-bold text-xs flex items-center justify-center absolute -left-[15px] top-0 shadow-md shadow-[#7A1C2E]/30">
                  {lvl.levelNumber}
                </div>

                <div className="mb-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#7A1C2E] dark:text-[#EE9EB0]">
                    {lvl.name}
                  </p>
                  <h3 className="text-lg font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                    {lvl.theme}
                  </h3>
                  {lvl.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lvl.description}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {lvl.projects.map((proj) => {
                    const deps = (proj.dependsOnProjectIds || [])
                      .map((dId) => projectById.get(dId))
                      .filter(Boolean);
                    const isLocked = proj.status === 'locked';
                    const isCompleted = proj.status === 'completed';

                    return (
                      <Card
                        key={proj._id}
                        hover
                        className={cn(
                          'flex flex-col justify-between gap-4 p-5',
                          proj.status === 'in_progress' && 'border-[#7A1C2E]/55 shadow-glow',
                          isCompleted && 'border-[#110E0E]/45 dark:border-[#F5EFE6]/35'
                        )}
                      >
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-500">
                              PROJECT #{proj.orderIndex}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Badge className={DIFFICULTY_STYLES[proj.difficulty]}>
                                {proj.difficulty}
                              </Badge>
                              <Badge className={STATUS_STYLES[proj.status]}>
                                {isCompleted && <CheckCircle2 className="w-3 h-3" />}
                                {isLocked && <Lock className="w-3 h-3" />}
                                {proj.status === 'in_progress' && <Play className="w-3 h-3" />}
                                {STATUS_LABELS[proj.status]}
                              </Badge>
                            </div>
                          </div>

                          <div>
                            <Link
                              to={`/projects/${proj._id}`}
                              className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] transition-colors"
                            >
                              {proj.title}
                            </Link>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                              {proj.description}
                            </p>
                          </div>

                          {/* Technologies */}
                          <div className="flex flex-wrap gap-1.5">
                            {(proj.technologies || []).slice(0, 5).map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#EBE0D0]/85 dark:bg-[#221B1D] text-[#3A322D] dark:text-[#DFD3C0]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>

                          {/* Dependency Indicator */}
                          {deps.length > 0 && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <GitBranch className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0" />
                              <span>
                                Builds on:{' '}
                                <strong className="text-[#110E0E] dark:text-[#F5EFE6]">
                                  {deps.map((d) => d.title).join(', ')}
                                </strong>
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-[#E5D8C5] dark:border-[#2A2224] space-y-3">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {proj.estimatedDurationLabel}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Layers className="w-3.5 h-3.5" /> {proj.completedMilestones}/{proj.totalMilestones} milestones
                            </span>
                          </div>

                          {proj.progressPercentage > 0 && (
                            <ProgressBar value={proj.progressPercentage} size="sm" />
                          )}

                          <div className="flex items-center gap-2 pt-1">
                            <Link to={`/projects/${proj._id}`} className="flex-1">
                              <Button variant="outline" size="sm" className="w-full">
                                Details
                              </Button>
                            </Link>
                            <Link to={`/workspace/${proj._id}`} className="flex-1">
                              <Button
                                variant={isLocked ? 'secondary' : 'primary'}
                                size="sm"
                                className="w-full"
                              >
                                {isCompleted
                                  ? 'Review Build'
                                  : proj.status === 'in_progress'
                                  ? 'Resume'
                                  : isLocked
                                  ? 'Unlock & Build'
                                  : 'Start Workspace'}
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
