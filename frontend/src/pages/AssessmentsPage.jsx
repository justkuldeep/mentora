import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  Terminal,
  Compass,
  Award,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { LoadingScreen, EmptyState } from '../components/ui/Feedback';
import { cn, formatRelativeTime } from '../lib/utils';

export function AssessmentsPage() {
  const [data, setData] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [hist, dash] = await Promise.all([
          api.getAssessmentHistory(),
          api.getDashboard().catch(() => null),
        ]);
        if (!active) return;
        setData(hist);
        setDashboard(dash);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <AppShell title="Quizzes & Challenges">
        <LoadingScreen label="Loading your Mentora assessments & mastery scores..." />
      </AppShell>
    );
  }

  const stats = data?.stats || {
    totalAttempts: 0,
    avgScore: 0,
    passRate: 0,
    diagnosticsCount: 0,
    quizzesCount: 0,
    challengesCount: 0,
  };
  const attempts = data?.attempts || [];
  const revisionTopics = data?.revisionTopics || [];
  const filtered = attempts.filter((a) => filter === 'all' || a.type === filter);
  const activeProject = dashboard?.resumeTarget?.project || null;

  return (
    <AppShell
      title="Assessment & Challenge Engine"
      subtitle="Topic-wise quizzes, diagnostic evaluations, and sandbox coding challenges synced with Mentora Adaptive Learning"
      actions={
        <div className="flex items-center gap-2">
          <Link to="/onboarding">
            <Button variant="outline" size="sm">
              <Compass className="w-3.5 h-3.5" /> New Diagnostic
            </Button>
          </Link>
          {activeProject && (
            <Link to={`/workspace/${activeProject._id}`}>
              <Button size="sm">
                <Terminal className="w-3.5 h-3.5" /> Open Project Quiz
              </Button>
            </Link>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card hover className="p-4 animate-fade-up stagger-1">
            <span className="text-xs font-medium text-slate-500">Total Assessments</span>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
              {stats.totalAttempts}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {stats.diagnosticsCount} diag · {stats.quizzesCount} quiz · {stats.challengesCount} code
            </p>
          </Card>

          <Card hover className="p-4 animate-fade-up stagger-2">
            <span className="text-xs font-medium text-slate-500">Average Score</span>
            <p className="text-2xl font-extrabold text-[#7A1C2E] dark:text-[#EE9EB0] mt-1">
              {stats.avgScore}%
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Across quizzes & coding challenges</p>
          </Card>

          <Card hover className="p-4 animate-fade-up stagger-3">
            <span className="text-xs font-medium text-slate-500">Pass Rate</span>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
              {stats.passRate}%
            </p>
            <p className="text-[11px] text-slate-500 mt-1">60%+ mastery threshold</p>
          </Card>

          <Card hover className="p-4 animate-fade-up stagger-4">
            <span className="text-xs font-medium text-slate-500">Revision Queue</span>
            <p className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
              {revisionTopics.length}
            </p>
            <p className="text-[11px] text-[#7A1C2E] dark:text-[#EE9EB0] font-semibold mt-1">
              Topics flagged for review
            </p>
          </Card>
        </div>

        {/* Quick Launch Banner */}
        <Card className="p-5 bg-gradient-to-r from-[#7A1C2E]/10 via-[#FBF8F3] to-[#F2E9DC] dark:from-[#94253B]/18 dark:via-[#141011] dark:to-[#1B1517] border-[#7A1C2E]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#7A1C2E] dark:text-[#EE9EB0]">
                Closed-Loop Evaluation
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              Every quiz & sandbox challenge automatically updates your Mentora Adaptive Roadmap
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              High scores unlock harder builds; missed topics insert targeted concept refreshers automatically.
            </p>
          </div>
          {activeProject ? (
            <Link to={`/workspace/${activeProject._id}`} className="shrink-0">
              <Button>
                Practice on {activeProject.title.slice(0, 24)} <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          ) : (
            <Link to="/onboarding" className="shrink-0">
              <Button>
                Take Knowledge Diagnostic <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          )}
        </Card>

        {/* Revision Topics */}
        {revisionTopics.length > 0 && (
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
              Knowledge Gaps Detected for Revision
            </h3>
            <div className="flex flex-wrap gap-2">
              {revisionTopics.map((rt) => (
                <div
                  key={rt.topic}
                  className="px-3 py-1.5 rounded-xl bg-[#7A1C2E]/8 border border-[#7A1C2E]/25 text-xs font-semibold text-[#5E1423] dark:text-[#F0B4C0]"
                >
                  {rt.topic}{' '}
                  <span className="opacity-75">({rt.misses} missed check{rt.misses > 1 ? 's' : ''})</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* History Filter & List */}
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
              <ClipboardCheck className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
              Assessment & Challenge History
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'diagnostic', 'quiz', 'challenge'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilter(t)}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all',
                    filter === t
                      ? 'bg-[#7A1C2E] text-[#FBF8F3]'
                      : 'bg-[#EBE0D0]/80 dark:bg-[#1D1819] text-[#3A322D] dark:text-[#D6C8B4]'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No assessments in this category yet"
              description="Take a Knowledge Diagnostic in Onboarding or open any project workspace to run a Topic Quiz or Coding Challenge."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((att) => (
                <div
                  key={att._id}
                  className="p-4 rounded-xl bg-[#F5EFE6]/75 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="dark" className="capitalize">
                          {att.type}
                        </Badge>
                        {att.language && <Badge>{att.language.toUpperCase()}</Badge>}
                        <Badge variant={att.passed ? 'success' : 'danger'}>
                          {att.passed ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {att.score}% ({att.correctCount}/{att.totalCount})
                        </Badge>
                        <span className="text-[11px] text-slate-500">
                          {formatRelativeTime(att.createdAt)}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                        {att.title}
                      </h4>
                      {att.summaryFeedback && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {att.summaryFeedback}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-[#7A1C2E] dark:text-[#EE9EB0]">
                        +{att.xpAwarded || 0} XP
                      </span>
                      {att.projectId?._id && (
                        <div className="mt-1">
                          <Link
                            to={`/workspace/${att.projectId._id}`}
                            className="text-[11px] font-semibold text-[#110E0E] dark:text-[#F5EFE6] hover:text-[#7A1C2E] underline"
                          >
                            Open Workspace →
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>

                  {(att.strongTopics?.length > 0 || att.weakTopics?.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#E5D8C5] dark:border-[#261F21]">
                      {(att.strongTopics || []).map((st) => (
                        <Badge key={`s-${st}`} variant="success">
                          ✓ {st}
                        </Badge>
                      ))}
                      {(att.weakTopics || []).map((wt) => (
                        <Badge key={`w-${wt}`} variant="primary">
                          Review: {wt}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
