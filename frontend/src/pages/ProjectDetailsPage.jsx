import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CheckCircle2,
  BookOpen,
  Layers,
  Target,
  Lightbulb,
  GitBranch,
  Play,
  ExternalLink,
  Flag,
} from 'lucide-react';
import { api } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { LoadingScreen, EmptyState } from '../components/ui/Feedback';
import { DIFFICULTY_STYLES, STATUS_LABELS, STATUS_STYLES } from '../lib/utils';

export function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.getProject(id);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message || 'Could not load project details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleOpenWorkspace = async () => {
    setStarting(true);
    try {
      await api.startProject(id);
      navigate(`/workspace/${id}`);
    } catch {
      navigate(`/workspace/${id}`);
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Project Details">
        <LoadingScreen label="Loading project blueprint..." />
      </AppShell>
    );
  }

  if (error || !data?.project) {
    return (
      <AppShell title="Project Details">
        <EmptyState
          icon={Layers}
          title="Project not found"
          description={error || 'This project could not be loaded.'}
          action={
            <Link to="/roadmaps">
              <Button>Back to Roadmaps</Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const { project, roadmap, milestones, resources, dependencies } = data;

  return (
    <AppShell
      title={project.title}
      subtitle={`${project.levelTitle} · Project #${project.orderIndex}`}
      actions={
        <div className="flex items-center gap-2">
          {roadmap && (
            <Link to={`/roadmaps/${roadmap._id}`}>
              <Button variant="outline" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" /> Roadmap
              </Button>
            </Link>
          )}
          <Button size="sm" onClick={handleOpenWorkspace} loading={starting}>
            <Play className="w-3.5 h-3.5" /> Open Workspace
          </Button>
        </div>
      }
    >
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Hero Project Dossier */}
        <Card className="p-6 sm:p-8 border-[#7A1C2E]/30 animate-fade-up">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{project.levelTitle}</Badge>
                <Badge className={DIFFICULTY_STYLES[project.difficulty]}>
                  {project.difficulty}
                </Badge>
                <Badge className={STATUS_STYLES[project.status]}>
                  {STATUS_LABELS[project.status]}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="w-3.5 h-3.5" /> {project.estimatedDurationLabel}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
                {project.title}
              </h2>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {project.overview || project.description}
              </p>

              {project.whyBuildThis && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-[#7A1C2E]/10 to-[#110E0E]/6 dark:from-[#94253B]/18 dark:to-[#F5EFE6]/5 border border-[#7A1C2E]/25 flex items-start gap-2.5">
                  <Lightbulb className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-[#2A2422] dark:text-[#E5D9C7] leading-relaxed">
                    <strong className="text-[#110E0E] dark:text-[#F5EFE6]">Why Build This: </strong>
                    {project.whyBuildThis}
                  </p>
                </div>
              )}
            </div>

            <div className="w-full lg:w-64 shrink-0 space-y-4 p-4 rounded-2xl bg-[#F2E9DC]/85 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
              <ProgressBar value={project.progressPercentage} showLabel />
              <div className="text-xs text-slate-500 dark:text-slate-400 flex justify-between">
                <span>Milestones</span>
                <span className="font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                  {project.completedMilestones} / {project.totalMilestones}
                </span>
              </div>
              <Button onClick={handleOpenWorkspace} loading={starting} className="w-full">
                {project.status === 'in_progress'
                  ? 'Resume Workspace'
                  : project.status === 'completed'
                  ? 'Review Workspace'
                  : 'Start Building Project'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>

        {/* Tech, Skills, Prerequisites, Dependencies */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card hover className="p-6 space-y-4">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
              <Layers className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Technologies & Skills Covered
            </h3>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Stack & Tools
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(project.technologies || []).map((t) => (
                  <Badge key={t} variant="primary">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Core Skills Practiced
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(project.skillsRequired || []).map((s) => (
                  <Badge key={s} variant="default">
                    {s}
                  </Badge>
                ))}
              </div>
            </div>
          </Card>

          <Card hover className="p-6 space-y-4">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
              <BookOpen className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Prerequisites & Dependencies
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {(project.prerequisites || []).map((pre, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                  <span>{pre}</span>
                </li>
              ))}
            </ul>
            {dependencies?.length > 0 && (
              <div className="pt-3 border-t border-[#E5D8C5] dark:border-[#2A2224]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
                  <GitBranch className="w-3.5 h-3.5" /> Prerequisite Projects
                </p>
                <div className="space-y-1.5">
                  {dependencies.map((dep) => (
                    <Link
                      key={dep._id}
                      to={`/projects/${dep._id}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] text-xs hover:border-[#7A1C2E]/50 transition-colors"
                    >
                      <span className="font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                        #{dep.orderIndex} {dep.title}
                      </span>
                      <Badge className={STATUS_STYLES[dep.status]}>
                        {STATUS_LABELS[dep.status]}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Learning Outcomes & Project Objectives */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card hover className="p-6">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-3">
              <Target className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> What You Will Learn
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {(project.learningOutcomes || []).map((o, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                  <span>{o}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card hover className="p-6 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-3">
                <Flag className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Key Project Objectives
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {(project.projectObjectives || []).map((obj, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#7A1C2E]/14 text-[#7A1C2E] dark:text-[#EE9EB0] text-[11px] font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            {project.expectedFinalOutcome && (
              <div className="p-3.5 rounded-xl bg-[#110E0E] text-[#F5EFE6] dark:bg-[#1E1719] border border-[#7A1C2E]/35 text-xs">
                <strong className="text-[#F0B4C0]">Expected Final Outcome: </strong>
                {project.expectedFinalOutcome}
              </div>
            )}
          </Card>
        </div>

        {/* Implementation Milestones Preview */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Step-by-Step Implementation Milestones ({milestones.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete these inside the Project Workspace with interactive tasks, Code Sandbox, and AI Mentor support
              </p>
            </div>
            <Button size="sm" onClick={handleOpenWorkspace} loading={starting}>
              Launch Workspace <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="space-y-2.5">
            {milestones.map((m) => (
              <div
                key={m._id}
                className="p-4 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] hover:border-[#7A1C2E]/40 transition-colors flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      m.status === 'completed'
                        ? 'bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E]'
                        : m.status === 'in_progress'
                        ? 'bg-[#7A1C2E] text-[#FBF8F3]'
                        : 'bg-[#E4D8C6] dark:bg-[#2A2224] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m.status === 'completed' ? '✓' : m.orderIndex}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                      {m.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {m.explanation}
                    </p>
                  </div>
                </div>
                <Badge variant={m.status === 'completed' ? 'success' : m.status === 'in_progress' ? 'primary' : 'default'}>
                  {m.tasks?.filter((t) => t.completed).length || 0}/{m.tasks?.length || 0} tasks
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Curated Resources Preview */}
        {resources?.length > 0 && (
          <Card className="p-6">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-3">
              Verified Official Learning Resources ({resources.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {resources.map((r) => (
                <a
                  key={r._id}
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3.5 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] hover:border-[#7A1C2E]/50 hover:-translate-y-0.5 flex items-center justify-between gap-3 transition-all duration-200"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6] truncate">
                      {r.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{r.provider}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0" />
                </a>
              ))}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
