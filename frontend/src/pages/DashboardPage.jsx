import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Trophy,
  Target,
  Layers,
  ArrowRight,
  Sparkles,
  Play,
  Map,
  Clock,
  CheckCircle2,
  Award,
  Plus,
} from 'lucide-react';
import { api } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { LoadingScreen, EmptyState } from '../components/ui/Feedback';
import { WeeklyActivityChart, SkillDistributionChart } from '../components/dashboard/DashboardCharts';
import { AdaptiveRecsCard } from '../components/dashboard/AdaptiveRecsCard';
import { WorkflowStepper } from '../components/ui/WorkflowStepper';
import { DIFFICULTY_STYLES, formatRelativeTime } from '../lib/utils';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [adaptive, setAdaptive] = useState(null);
  const [adaptiveRoadmapId, setAdaptiveRoadmapId] = useState(null);
  const [adaptiveLoading, setAdaptiveLoading] = useState(false);

  const fetchAdaptive = useCallback(async () => {
    setAdaptiveLoading(true);
    try {
      const res = await api.getAdaptiveRecommendations();
      setAdaptive(res.recommendation);
      setAdaptiveRoadmapId(res.activeRoadmapId || null);
    } catch {
      // non-blocking
    } finally {
      setAdaptiveLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.getDashboard();
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message || 'Could not load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    fetchAdaptive();
    return () => {
      active = false;
    };
  }, [fetchAdaptive]);

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <LoadingScreen label="Loading your building progress..." />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="Dashboard">
        <EmptyState
          icon={Target}
          title="Could not load dashboard"
          description={error || 'Something went wrong while loading your profile.'}
          action={<Button onClick={() => window.location.reload()}>Retry</Button>}
        />
      </AppShell>
    );
  }

  const {
    user,
    stats,
    workflowSteps,
    weakTopics = [],
    resumeTarget,
    roadmaps,
    weeklyActivity,
    skillDistribution,
    achievements,
    recentActivity,
  } = data;

  return (
    <AppShell
      title={`Welcome back, ${user.name.split(' ')[0]}`}
      subtitle="Mentora — Build This to Learn That · Track projects, assessments, study time & adaptive next steps"
      actions={
        <div className="flex items-center gap-2">
          <Link to="/assessments">
            <Button variant="outline" size="sm">
              Quizzes & Challenges
            </Button>
          </Link>
          <Link to="/onboarding">
            <Button size="sm">
              <Plus className="w-4 h-4" /> New Goal
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Live 8-Stage Mentora Workflow Stepper */}
        <WorkflowStepper steps={workflowSteps} />

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card hover className="p-4 animate-fade-up stagger-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Overall Mastery
              </span>
              <Target className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            </div>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              {stats.overallCompletion}%
            </p>
            <ProgressBar value={stats.overallCompletion} size="sm" className="mt-2.5" />
          </Card>

          <Card hover className="p-4 animate-fade-up stagger-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Projects & Milestones
              </span>
              <Trophy className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            </div>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              {stats.completedProjects}
              <span className="text-sm font-semibold text-slate-500">/{stats.totalProjects}</span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {stats.completedMilestones}/{stats.totalMilestones} milestones shipped
            </p>
          </Card>

          <Card hover className="p-4 animate-fade-up stagger-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Building Streak
              </span>
              <Flame className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            </div>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              {stats.streakDays} <span className="text-sm font-semibold text-slate-500">days</span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Best: {stats.longestStreak}d · {stats.xpPoints} XP
            </p>
          </Card>

          <Card hover className="p-4 animate-fade-up stagger-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Study Time & Quizzes
              </span>
              <Clock className="w-4 h-4 text-[#110E0E] dark:text-[#F5EFE6]" />
            </div>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              {Math.round((stats.totalStudyMinutes || 0) / 60 * 10) / 10}h
            </p>
            <p className="text-xs text-[#7A1C2E] dark:text-[#EE9EB0] font-medium mt-1">
              {stats.avgAssessmentScore !== null && stats.avgAssessmentScore !== undefined
                ? `Avg Quiz: ${stats.avgAssessmentScore}% · ${stats.skillsCount} skills`
                : `${stats.verifiedSkillsCount} verified skills`}
            </p>
          </Card>
        </div>

        {/* Weak Topics / Areas for Improvement Strip */}
        {weakTopics.length > 0 && (
          <Card className="p-4 border-[#7A1C2E]/25 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7A1C2E] dark:text-[#EE9EB0]">
                Areas for Improvement:
              </span>
              {weakTopics.map((topic) => (
                <Badge key={topic} variant="primary">
                  {topic}
                </Badge>
              ))}
            </div>
            <Link to="/assessments" className="text-xs font-bold text-[#7A1C2E] dark:text-[#EE9EB0] hover:underline">
              Practice & Retake Quiz →
            </Link>
          </Card>
        )}

        {/* Resume Spotlight OR Empty CTA */}
        {resumeTarget?.project ? (
          <Card className="p-6 bg-gradient-to-r from-[#7A1C2E]/12 via-[#FBF8F3] to-[#110E0E]/6 dark:from-[#94253B]/20 dark:via-[#141011] dark:to-[#1E1719] border-[#7A1C2E]/35 animate-fade-up stagger-2">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="danger">
                    <Play className="w-3 h-3" /> Resume Where You Left Off
                  </Badge>
                  <Badge className={DIFFICULTY_STYLES[resumeTarget.project.difficulty]}>
                    {resumeTarget.project.difficulty}
                  </Badge>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {resumeTarget.project.levelTitle}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
                  {resumeTarget.project.title}
                </h2>
                {resumeTarget.milestone && (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Next Milestone:{' '}
                    <strong className="text-[#110E0E] dark:text-[#F5EFE6]">
                      M{resumeTarget.milestone.orderIndex}. {resumeTarget.milestone.title}
                    </strong>
                  </p>
                )}
                <div className="max-w-md pt-1">
                  <ProgressBar value={resumeTarget.project.progressPercentage} showLabel />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link to={`/projects/${resumeTarget.project._id}`}>
                  <Button variant="outline">Project Details</Button>
                </Link>
                <Link to={`/workspace/${resumeTarget.project._id}`}>
                  <Button>
                    Continue Building <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={Sparkles}
            title="Generate Your First Project Roadmap"
            description="Tell us what you want to learn and what you already know. Our AI will analyze skill gaps and design a hands-on sequence of projects tailored to you."
            action={
              <Link to="/analyze">
                <Button>
                  <Sparkles className="w-4 h-4" /> Analyze Learning Goal
                </Button>
              </Link>
            }
          />
        )}

        {/* Adaptive Recommendations */}
        <AdaptiveRecsCard
          recommendation={adaptive}
          activeRoadmapId={adaptiveRoadmapId || roadmaps[0]?._id}
          loading={adaptiveLoading}
          onRefresh={fetchAdaptive}
          onAdapted={() => {
            api.getDashboard().then(setData).catch(() => {});
            fetchAdaptive();
          }}
        />

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <WeeklyActivityChart data={weeklyActivity} />
          <SkillDistributionChart data={skillDistribution} />
        </div>

        {/* Active Roadmaps + Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Active Roadmaps */}
          <Card className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                  <Map className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Active Learning Roadmaps
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between domains or inspect your full level progression
                </p>
              </div>
              <Link to="/roadmaps" className="text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] hover:underline">
                View all
              </Link>
            </div>

            {roadmaps.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No roadmaps created yet. Head to Goal Analyzer to create your first!
              </p>
            ) : (
              <div className="space-y-3">
                {roadmaps.map((rm) => (
                  <Link
                    key={rm._id}
                    to={`/roadmaps/${rm._id}`}
                    className="block p-4 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] hover:border-[#7A1C2E]/55 hover:-translate-y-0.5 hover:shadow-soft transition-all duration-200"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                          {rm.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {rm.completedProjects}/{rm.totalProjects} projects completed · {rm.currentLevel}
                        </p>
                      </div>
                      <Badge variant={rm.status === 'completed' ? 'success' : 'primary'}>
                        {rm.completionPercentage}%
                      </Badge>
                    </div>
                    <ProgressBar value={rm.completionPercentage} size="sm" />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Recent Activity */}
          <Card>
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-4">
              <Clock className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Recent Activity
            </h3>
            {recentActivity.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Your milestone completions and mentor sessions will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {recentActivity.slice(0, 6).map((act, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 text-xs pb-3 border-b last:border-0 border-[#E5D8C5] dark:border-[#2A2224]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[#2A2422] dark:text-[#E5D9C7] leading-snug">
                        {act.description}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatRelativeTime(act.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Achievements */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
              <Award className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Unlocked Achievements ({achievements.length})
            </h3>
          </div>
          {achievements.length === 0 ? (
            <p className="text-xs text-slate-500">
              Complete milestones, ship projects, and collaborate with the AI Mentor to unlock achievement badges!
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {achievements.map((ach) => (
                <div
                  key={ach._id}
                  className="p-3.5 rounded-xl bg-gradient-to-br from-[#7A1C2E]/10 via-[#FBF8F3] to-[#EBE0D0]/60 dark:from-[#94253B]/18 dark:via-[#191415] dark:to-[#110E0E] border border-[#7A1C2E]/25 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Trophy className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0" />
                    <span className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                      {ach.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ach.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
