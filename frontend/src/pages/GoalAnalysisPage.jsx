import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Compass,
  Clock,
  Target,
  ShieldAlert,
  History,
} from 'lucide-react';
import { api } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { SkillTagPicker } from '../components/ui/SkillTagPicker';
import { AIModeBadge } from '../components/ui/AIModeBadge';
import { SAMPLE_GOALS, cn, formatRelativeTime } from '../lib/utils';

const SEVERITY_BADGE = {
  critical: 'danger',
  important: 'warning',
  nice_to_have: 'primary',
};

export function GoalAnalysisPage() {
  const navigate = useNavigate();

  const [learningGoal, setLearningGoal] = useState('Full Stack Web Development');
  const [existingKnowledge, setExistingKnowledge] = useState(['HTML', 'CSS', 'JavaScript']);
  const [currentLevel, setCurrentLevel] = useState('beginner');
  const [availableHoursPerDay, setAvailableHoursPerDay] = useState(2);
  const [learningObjective, setLearningObjective] = useState(
    'Build real-world production projects and master practical engineering fundamentals'
  );
  const [learningStyle, setLearningStyle] = useState('hands_on');

  const [analyzing, setAnalyzing] = useState(false);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [error, setError] = useState('');
  const [currentGoal, setCurrentGoal] = useState(null);
  const [pastGoals, setPastGoals] = useState([]);

  useEffect(() => {
    api
      .getGoals()
      .then((res) => {
        const list = res.goals || [];
        setPastGoals(list);
        if (list.length > 0 && !currentGoal) {
          setCurrentGoal(list[0]);
        }
      })
      .catch(() => {});
  }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    if (!learningGoal.trim()) {
      setError('Please enter what you want to learn.');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await api.analyzeGoal({
        learningGoal: learningGoal.trim(),
        existingKnowledge,
        currentLevel,
        availableHoursPerDay: Number(availableHoursPerDay),
        learningObjective: learningObjective.trim() || 'Build practical real-world applications',
        learningStyle,
      });
      setCurrentGoal(res.goal);
      setPastGoals((prev) => [res.goal, ...prev]);
    } catch (err) {
      setError(err.message || 'Goal analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateRoadmap = async () => {
    if (!currentGoal) return;
    setGeneratingRoadmap(true);
    setError('');
    try {
      const res = await api.generateRoadmap({
        learningGoal: currentGoal.title,
        existingKnowledge: currentGoal.existingKnowledge || existingKnowledge,
        currentLevel: currentGoal.currentLevel || currentLevel,
        availableHoursPerDay: currentGoal.availableHoursPerDay || Number(availableHoursPerDay),
        learningObjective: currentGoal.targetObjective || learningObjective,
        learningStyle: currentGoal.learningStyle || learningStyle,
        goalId: currentGoal._id,
      });
      navigate(`/roadmaps/${res.roadmap._id}`);
    } catch (err) {
      setError(err.message || 'Could not generate roadmap from analysis.');
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const analysis = currentGoal?.aiAnalysis;

  return (
    <AppShell
      title="AI Learning Goal & Skill Gap Analyzer"
      subtitle="Convert your learning goal and existing skills into a structured build strategy"
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <Card className="xl:col-span-5 p-6 border-[#7A1C2E]/25">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            <h2 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
              Describe Your Learning Profile
            </h2>
          </div>

          {error && (
            <div className="animate-scale-in mb-4 p-3 rounded-xl bg-[#7A1C2E]/12 border border-[#7A1C2E]/35 text-xs text-[#7A1C2E] dark:text-[#F09EB0]">
              {error}
            </div>
          )}

          <form onSubmit={handleAnalyze} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                What do you want to learn? *
              </label>
              <input
                type="text"
                required
                value={learningGoal}
                onChange={(e) => setLearningGoal(e.target.value)}
                placeholder="e.g. Full Stack Web Development, AI & LLM Engineering..."
                className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {SAMPLE_GOALS.slice(0, 6).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setLearningGoal(g)}
                    className="text-[11px] px-2 py-0.5 rounded-lg bg-[#EBE0D0] dark:bg-[#1F191B] text-[#3A322D] dark:text-[#D6C8B4] hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] transition-colors"
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                Technologies & Skills You Already Know
              </label>
              <SkillTagPicker value={existingKnowledge} onChange={setExistingKnowledge} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                  Current Skill Level
                </label>
                <select
                  value={currentLevel}
                  onChange={(e) => setCurrentLevel(e.target.value)}
                  className="w-full rounded-xl px-3 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                  Available Time (hrs/day)
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={12}
                  step={0.5}
                  value={availableHoursPerDay}
                  onChange={(e) => setAvailableHoursPerDay(Number(e.target.value))}
                  className="w-full rounded-xl px-3 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                Learning Style
              </label>
              <select
                value={learningStyle}
                onChange={(e) => setLearningStyle(e.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
              >
                <option value="hands_on">Hands-On (Build First)</option>
                <option value="balanced">Balanced (Brief Concept + Build)</option>
                <option value="concept_first">Concept First (Docs Then Build)</option>
                <option value="challenge_driven">Challenge Driven (Minimal Hints)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                Learning Objective
              </label>
              <textarea
                rows={2}
                value={learningObjective}
                onChange={(e) => setLearningObjective(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
              />
            </div>

            <Button type="submit" loading={analyzing} className="w-full">
              <Sparkles className="w-4 h-4" />
              {analyzing ? 'Running LangGraph Skill Analysis...' : 'Analyze Goal & Skill Gaps'}
            </Button>
          </form>

          {/* Past analyses */}
          {pastGoals.length > 1 && (
            <div className="mt-6 pt-5 border-t border-[#E5D8C5] dark:border-[#2A2224]">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-2.5">
                <History className="w-3.5 h-3.5" /> Recent Analyses
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {pastGoals.slice(0, 5).map((g) => (
                  <button
                    key={g._id}
                    type="button"
                    onClick={() => setCurrentGoal(g)}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-xl text-xs border transition-all flex items-center justify-between gap-2',
                      currentGoal?._id === g._id
                        ? 'bg-[#7A1C2E]/12 border-[#7A1C2E]/40 text-[#110E0E] dark:text-[#F5EFE6] font-semibold'
                        : 'border-transparent hover:bg-[#EBE0D0]/70 dark:hover:bg-[#1F191B] text-[#4A403A] dark:text-[#D4C5B0]'
                    )}
                  >
                    <span className="truncate">{g.title}</span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {formatRelativeTime(g.createdAt)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Analysis Output */}
        <div className="xl:col-span-7 space-y-5">
          {!analysis ? (
            <Card className="p-10 text-center">
              <Compass className="w-10 h-10 text-[#7A1C2E] dark:text-[#EE9EB0] mx-auto mb-3 opacity-85" />
              <h3 className="text-lg font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Run Your First Skill-Gap Analysis
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">
                Fill in what you want to learn on the left. Our Goal Analyzer & Skill Gap Analyzer will identify missing prerequisites, calculate readiness, and craft a tailored project strategy.
              </p>
            </Card>
          ) : (
            <div className="space-y-5 animate-fade-up">
              {/* Header Strategy Card */}
              <Card className="p-6 border-[#7A1C2E]/30">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Badge variant="primary">{analysis.normalizedDomain}</Badge>
                      <Badge variant="default" className="capitalize">
                        Start Difficulty: {analysis.suitableDifficulty}
                      </Badge>
                      <AIModeBadge aiMeta={currentGoal.aiMeta} compact />
                    </div>
                    <h2 className="text-xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
                      {currentGoal.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F2E9DC] dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                        Readiness
                      </p>
                      <p className="text-xl font-extrabold gradient-text">
                        {analysis.readinessScore}%
                      </p>
                    </div>
                    <div className="h-8 w-px bg-[#DFD2BE] dark:bg-[#2F2628]" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                        Est. Timeline
                      </p>
                      <p className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                        ~{analysis.estimatedTotalWeeks} wks
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                  {analysis.goalSummary}
                </p>

                <div className="p-4 rounded-xl bg-gradient-to-r from-[#7A1C2E]/12 to-[#110E0E]/6 dark:from-[#94253B]/20 dark:to-[#F5EFE6]/5 border border-[#7A1C2E]/25 mb-5">
                  <p className="text-xs font-bold text-[#7A1C2E] dark:text-[#EE9EB0] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" /> Recommended Starting Point
                  </p>
                  <p className="text-sm text-[#110E0E] dark:text-[#F5EFE6] leading-relaxed">
                    {analysis.recommendedStartingPoint}
                  </p>
                </div>

                <Button
                  onClick={handleGenerateRoadmap}
                  loading={generatingRoadmap}
                  size="lg"
                  className="w-full"
                >
                  <Sparkles className="w-4.5 h-4.5" />
                  {generatingRoadmap
                    ? 'Building Personalized 5-Level Project Roadmap...'
                    : 'Generate Personalized Project Roadmap from This Analysis'}
                  <ArrowRight className="w-4.5 h-4.5" />
                </Button>
              </Card>

              {/* Strengths & Missing Prerequisites */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card hover className="p-5">
                  <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-[#110E0E] dark:text-[#F5EFE6]" /> Existing Strengths
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(analysis.existingStrengths || []).map((item) => (
                      <Badge key={item} variant="success">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </Card>

                <Card hover className="p-5">
                  <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Missing Prerequisites
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(analysis.missingPrerequisites || []).map((item) => (
                      <Badge key={item} variant="primary">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Prioritized Knowledge Gaps */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-4">
                  <ShieldAlert className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Identified Knowledge Gaps & How You&apos;ll Master Them
                </h3>
                <div className="space-y-3">
                  {(analysis.knowledgeGaps || []).map((gap, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] hover:border-[#7A1C2E]/40 transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                          {gap.topic}
                        </span>
                        <Badge variant={SEVERITY_BADGE[gap.severity] || 'primary'}>
                          {gap.severity.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{gap.reason}</p>
                      <p className="text-xs text-[#7A1C2E] dark:text-[#EE9EB0] font-medium">
                        Build Bridge: {gap.howProjectTeachesIt}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Strategy */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-3">
                  Personalized Build Strategy
                </h3>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  {(analysis.learningStrategy || []).map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#7A1C2E]/14 text-[#7A1C2E] dark:text-[#EE9EB0] font-bold text-[11px] flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="pt-0.5 leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
