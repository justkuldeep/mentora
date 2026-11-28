import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Target,
  Layers,
  AlertCircle,
  ClipboardCheck,
  Award,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { SkillTagPicker } from '../components/ui/SkillTagPicker';
import { SAMPLE_GOALS, cn } from '../lib/utils';

const LEVELS = [
  {
    id: 'beginner',
    title: 'Beginner',
    desc: 'New to this domain or comfortable only with basic syntax and small scripts.',
  },
  {
    id: 'intermediate',
    title: 'Intermediate',
    desc: 'Built a few small apps already; ready for real architecture, APIs, and persistence.',
  },
  {
    id: 'advanced',
    title: 'Advanced',
    desc: 'Experienced builder pushing toward scalable, production-grade architectures.',
  },
];

const STYLES = [
  { id: 'hands_on', label: 'Build First', desc: 'Jump straight into code and learn concepts just-in-time.' },
  { id: 'balanced', label: 'Balanced', desc: 'Brief concept walkthrough before each implementation step.' },
  { id: 'concept_first', label: 'Concept First', desc: 'Review concept lessons & docs deeply before coding.' },
  { id: 'challenge_driven', label: 'Challenge Driven', desc: 'Minimal hand-holding; rely on Socratic AI hints.' },
];

export function OnboardingPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [learningGoal, setLearningGoal] = useState('');
  const [learningObjective, setLearningObjective] = useState(
    'Build portfolio-ready real-world applications and master practical concepts through projects'
  );
  const [existingKnowledge, setExistingKnowledge] = useState(['HTML', 'CSS', 'JavaScript']);
  const [currentLevel, setCurrentLevel] = useState('beginner');
  const [availableHoursPerDay, setAvailableHoursPerDay] = useState(2);
  const [learningStyle, setLearningStyle] = useState('hands_on');
  const [preferredPace, setPreferredPace] = useState('steady');

  // Module 2: Knowledge Assessment Diagnostic Quiz State
  const [diagnosticMode, setDiagnosticMode] = useState('quiz'); // 'quiz' | 'self'
  const [diagnosticQuiz, setDiagnosticQuiz] = useState(null);
  const [diagnosticAnswers, setDiagnosticAnswers] = useState({});
  const [diagnosticEval, setDiagnosticEval] = useState(null);
  const [loadingDiagnostic, setLoadingDiagnostic] = useState(false);
  const [submittingDiagnostic, setSubmittingDiagnostic] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLoadDiagnostic = async () => {
    if (!learningGoal.trim()) {
      setError('Enter your learning goal in Step 1 first.');
      setStep(1);
      return;
    }
    setError('');
    setLoadingDiagnostic(true);
    setDiagnosticEval(null);
    setDiagnosticAnswers({});
    try {
      const res = await api.generateDiagnostic({
        learningGoal: learningGoal.trim(),
        selfReportedSkills: existingKnowledge,
        selfReportedLevel: currentLevel,
      });
      setDiagnosticQuiz(res.diagnostic);
    } catch (err) {
      setError(err.message || 'Could not load knowledge diagnostic quiz.');
    } finally {
      setLoadingDiagnostic(false);
    }
  };

  const handleSubmitDiagnostic = async () => {
    if (!diagnosticQuiz) return;
    setSubmittingDiagnostic(true);
    setError('');
    try {
      const answersPayload = diagnosticQuiz.questions.map((q) => ({
        question_id: q.id,
        selected_index: diagnosticAnswers[q.id] !== undefined ? diagnosticAnswers[q.id] : -1,
      }));
      const res = await api.submitDiagnostic({
        learningGoal: learningGoal.trim(),
        selfReportedSkills: existingKnowledge,
        title: diagnosticQuiz.title,
        questions: diagnosticQuiz.questions,
        answers: answersPayload,
      });
      setDiagnosticEval(res.evaluation);
      if (res.evaluation?.assessed_level) {
        setCurrentLevel(res.evaluation.assessed_level);
      }
      if (res.evaluation?.verified_known_topics?.length) {
        setExistingKnowledge((prev) => [
          ...new Set([...prev, ...res.evaluation.verified_known_topics]),
        ]);
      }
    } catch (err) {
      setError(err.message || 'Could not evaluate diagnostic quiz.');
    } finally {
      setSubmittingDiagnostic(false);
    }
  };

  const handleGenerate = async () => {
    setError('');
    if (!learningGoal.trim()) {
      setError('Please enter what you want to learn.');
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitOnboarding({
        learningGoal: learningGoal.trim(),
        existingKnowledge,
        currentLevel,
        availableHoursPerDay: Number(availableHoursPerDay),
        learningObjective: learningObjective.trim() || 'Build real-world applications',
        learningStyle,
        preferredPace,
      });
      if (res.user) setUser(res.user);
      navigate(`/roadmaps/${res.roadmap._id}`);
    } catch (err) {
      setError(err.message || 'Failed to generate your personalized Mentora roadmap.');
    } finally {
      setSubmitting(false);
    }
  };

  const STEPS = [
    { num: 1, label: 'Learning Goal', icon: Target },
    { num: 2, label: 'Skills & Pace', icon: Layers },
    { num: 3, label: 'Knowledge Assessment', icon: ClipboardCheck },
    { num: 4, label: 'Generate Roadmap', icon: Sparkles },
  ];

  return (
    <AppShell
      title="Mentora — Goal & Knowledge Assessment"
      subtitle="Build something to learn something: calibrate your skills and generate a progressive project roadmap"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 4-Step Progress Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-fade-up">
          {STEPS.map(({ num, label, icon: Icon }) => {
            const active = step === num;
            const done = step > num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => num < step && setStep(num)}
                className={cn(
                  'p-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all duration-200',
                  active
                    ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] shadow-sm shadow-[#7A1C2E]/25'
                    : done
                    ? 'bg-[#110E0E] dark:bg-[#F5EFE6] text-[#F5EFE6] dark:text-[#110E0E] border-[#110E0E]'
                    : 'bg-[#FBF8F3] dark:bg-[#141011] text-slate-500 border-[#DFD2BE] dark:border-[#2C2426]'
                )}
              >
                <span className="w-7 h-7 rounded-xl bg-[#F5EFE6]/15 flex items-center justify-center shrink-0">
                  {done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider opacity-80 font-bold">
                    Step {num}
                  </div>
                  <div className="text-xs font-bold truncate">{label}</div>
                </div>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/35 text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] flex items-center gap-2 animate-scale-in">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: Learning Goal */}
        {step === 1 && (
          <Card className="p-6 sm:p-8 space-y-6 animate-fade-up">
            <div>
              <Badge variant="primary" className="mb-2">
                Step 1 of 4 · Goal Capture
              </Badge>
              <h2 className="text-2xl font-extrabold font-display text-[#110E0E] dark:text-[#F5EFE6]">
                What do you want to master by building?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Mentora turns your target goal into a structured sequence of hands-on projects rather than passive lectures.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Your Learning Goal
              </label>
              <input
                type="text"
                value={learningGoal}
                onChange={(e) => setLearningGoal(e.target.value)}
                placeholder="e.g. Full Stack Web Development, Applied AI & RAG Systems, Backend API Engineering..."
                className="w-full rounded-xl px-4 py-3 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
              />
              <div className="flex flex-wrap gap-2 pt-2">
                {SAMPLE_GOALS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setLearningGoal(g)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all',
                      learningGoal === g
                        ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423]'
                        : 'bg-[#F2E9DC] dark:bg-[#1B1517] border-[#DFD2BE] dark:border-[#2E2527] text-[#3A322D] dark:text-[#D6C8B4] hover:border-[#7A1C2E]/45'
                    )}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Desired Outcome / Target Project Vision
              </label>
              <textarea
                rows={2}
                value={learningObjective}
                onChange={(e) => setLearningObjective(e.target.value)}
                className="w-full rounded-xl px-4 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
              />
            </div>

            <div className="flex justify-end">
              <Button
                onClick={() => {
                  if (!learningGoal.trim()) {
                    setError('Please pick or enter a learning goal first.');
                    return;
                  }
                  setError('');
                  setStep(2);
                }}
              >
                Next: Existing Skills & Pace <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 2: Existing Skills & Daily Pace */}
        {step === 2 && (
          <Card className="p-6 sm:p-8 space-y-6 animate-fade-up">
            <div>
              <Badge variant="primary" className="mb-2">
                Step 2 of 4 · Prior Knowledge & Preferences
              </Badge>
              <h2 className="text-2xl font-extrabold font-display text-[#110E0E] dark:text-[#F5EFE6]">
                What topics do you already know?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Mentora records topics you already know so you never waste time re-learning fundamentals.
              </p>
            </div>

            <SkillTagPicker value={existingKnowledge} onChange={setExistingKnowledge} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E5D8C5] dark:border-[#261F21]">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                  Daily Study Commitment: <strong>{availableHoursPerDay} hrs/day</strong>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={availableHoursPerDay}
                  onChange={(e) => setAvailableHoursPerDay(Number(e.target.value))}
                  className="w-full accent-[#7A1C2E]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Preferred Pace
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['relaxed', 'steady', 'intensive'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPreferredPace(p)}
                      className={cn(
                        'py-2 rounded-xl text-xs font-bold capitalize border transition-all',
                        preferredPace === p
                          ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423]'
                          : 'bg-[#F5EFE6] dark:bg-[#191415] border-[#DDD0BC] dark:border-[#2E2527] text-[#110E0E] dark:text-[#F5EFE6]'
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Learning Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setLearningStyle(st.id)}
                    className={cn(
                      'p-3.5 rounded-xl border text-left transition-all',
                      learningStyle === st.id
                        ? 'bg-[#7A1C2E]/10 border-[#7A1C2E] text-[#110E0E] dark:text-[#F5EFE6]'
                        : 'bg-[#F5EFE6]/60 dark:bg-[#191415] border-[#DFD2BE] dark:border-[#2C2426]'
                    )}
                  >
                    <p className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">{st.label}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{st.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button
                onClick={() => {
                  setStep(3);
                  if (!diagnosticQuiz && diagnosticMode === 'quiz') {
                    handleLoadDiagnostic();
                  }
                }}
              >
                Next: Knowledge Assessment <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 3: Knowledge Assessment Engine (Module 2) */}
        {step === 3 && (
          <Card className="p-6 sm:p-8 space-y-6 animate-fade-up">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge variant="primary" className="mb-2">
                  Step 3 of 4 · Knowledge Assessment Engine
                </Badge>
                <h2 className="text-2xl font-extrabold font-display text-[#110E0E] dark:text-[#F5EFE6]">
                  Verify your starting level for {learningGoal}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Take Mentora's quick 5-question diagnostic to detect verified strengths & knowledge gaps, or self-select your level.
                </p>
              </div>

              <div className="inline-flex rounded-xl p-1 bg-[#EBE0D0] dark:bg-[#1A1416] border border-[#DDD0BC] dark:border-[#2E2527]">
                <button
                  type="button"
                  onClick={() => {
                    setDiagnosticMode('quiz');
                    if (!diagnosticQuiz) handleLoadDiagnostic();
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all',
                    diagnosticMode === 'quiz'
                      ? 'bg-[#7A1C2E] text-[#FBF8F3]'
                      : 'text-[#3A322D] dark:text-[#D6C8B4]'
                  )}
                >
                  AI Diagnostic Quiz
                </button>
                <button
                  type="button"
                  onClick={() => setDiagnosticMode('self')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all',
                    diagnosticMode === 'self'
                      ? 'bg-[#7A1C2E] text-[#FBF8F3]'
                      : 'text-[#3A322D] dark:text-[#D6C8B4]'
                  )}
                >
                  Self-Assessment
                </button>
              </div>
            </div>

            {diagnosticMode === 'quiz' ? (
              <div className="space-y-4">
                {loadingDiagnostic ? (
                  <div className="py-10 text-center text-sm text-slate-500 animate-pulse">
                    Generating 5 practical diagnostic questions for {learningGoal}...
                  </div>
                ) : diagnosticEval ? (
                  <div className="space-y-4 animate-scale-in">
                    <div className="p-5 rounded-2xl bg-[#110E0E] text-[#F5EFE6] border border-[#7A1C2E]/50 flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-1 max-w-xl">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-[#EE9EB0]" />
                          <span className="text-xs font-bold uppercase tracking-wider text-[#EE9EB0]">
                            Calibrated Starting Level: {diagnosticEval.assessed_level}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#EFE5D6]">
                          {diagnosticEval.summary_feedback}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-3xl font-extrabold font-display">
                          {diagnosticEval.score}%
                        </div>
                        <div className="text-[11px] text-[#CBBBA3]">
                          {diagnosticEval.correct_count}/{diagnosticEval.total_questions} Correct
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#F5EFE6]/80 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
                        <p className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#110E0E] dark:text-[#F5EFE6]" /> Verified Known Topics
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {(diagnosticEval.verified_known_topics || []).map((t) => (
                            <Badge key={t} variant="success">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#F5EFE6]/80 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
                        <p className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2 flex items-center gap-1.5">
                          <XCircle className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Detected Knowledge Gaps
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {(diagnosticEval.knowledge_gaps || []).length === 0 ? (
                            <span className="text-xs text-slate-500">No major gaps detected!</span>
                          ) : (
                            diagnosticEval.knowledge_gaps.map((g) => (
                              <Badge key={g} variant="primary">
                                {g}
                              </Badge>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : diagnosticQuiz ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {diagnosticQuiz.instructions}
                    </p>
                    {diagnosticQuiz.questions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="dark">Q{idx + 1}</Badge>
                          <Badge variant="primary">{q.topic_tag}</Badge>
                          <Badge className="capitalize">{q.difficulty}</Badge>
                        </div>
                        <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                          {q.question}
                        </p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {q.options.map((opt, optIdx) => {
                            const selected = diagnosticAnswers[q.id] === optIdx;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() =>
                                  setDiagnosticAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                }
                                className={cn(
                                  'text-left p-2.5 rounded-xl border text-xs transition-all',
                                  selected
                                    ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] font-semibold'
                                    : 'bg-[#FBF8F3] dark:bg-[#141011] border-[#DFD2BE] dark:border-[#2C2426] text-[#110E0E] dark:text-[#F5EFE6] hover:border-[#7A1C2E]/45'
                                )}
                              >
                                <span className="font-mono font-bold mr-2">
                                  {String.fromCharCode(65 + optIdx)}.
                                </span>
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end">
                      <Button
                        onClick={handleSubmitDiagnostic}
                        loading={submittingDiagnostic}
                        disabled={Object.keys(diagnosticAnswers).length === 0}
                      >
                        Evaluate My Knowledge
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button onClick={handleLoadDiagnostic} loading={loadingDiagnostic}>
                    <Sparkles className="w-4 h-4" /> Start 5-Question Diagnostic Quiz
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setCurrentLevel(lvl.id)}
                    className={cn(
                      'p-4 rounded-2xl border text-left transition-all',
                      currentLevel === lvl.id
                        ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] shadow-sm'
                        : 'bg-[#F5EFE6]/70 dark:bg-[#191415] border-[#DFD2BE] dark:border-[#2C2426] text-[#110E0E] dark:text-[#F5EFE6]'
                    )}
                  >
                    <p className="text-sm font-bold">{lvl.title}</p>
                    <p
                      className={cn(
                        'text-xs mt-1',
                        currentLevel === lvl.id ? 'text-[#F5EFE6]/85' : 'text-slate-500'
                      )}
                    >
                      {lvl.desc}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[#E5D8C5] dark:border-[#261F21]">
              <Button variant="ghost" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button onClick={() => setStep(4)}>
                Continue to Roadmap Summary <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 4: Final Summary & Generate */}
        {step === 4 && (
          <Card className="p-6 sm:p-8 space-y-6 animate-fade-up">
            <div>
              <Badge variant="primary" className="mb-2">
                Step 4 of 4 · Ready to Launch
              </Badge>
              <h2 className="text-2xl font-extrabold font-display text-[#110E0E] dark:text-[#F5EFE6]">
                Generate your personalized Mentora roadmap
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Mentora's LangGraph AI pipeline will analyze skill gaps, recommend progressive projects, build concept lessons, and attach curated YouTube & docs resources.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F5EFE6]/80 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
                <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">
                  Learning Goal
                </p>
                <p className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] mt-1">
                  {learningGoal}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F5EFE6]/80 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
                <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">
                  Calibrated Level & Pace
                </p>
                <p className="text-sm font-bold text-[#7A1C2E] dark:text-[#EE9EB0] mt-1 capitalize">
                  {currentLevel} · {availableHoursPerDay}h/day · {preferredPace}
                  {diagnosticEval ? ` (Diagnostic ${diagnosticEval.score}%)` : ''}
                </p>
              </div>
              <div className="sm:col-span-2 p-4 rounded-xl bg-[#F5EFE6]/80 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426]">
                <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-2">
                  Known Skills Recorded ({existingKnowledge.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {existingKnowledge.length > 0 ? (
                    existingKnowledge.map((s) => (
                      <Badge key={s} variant="dark">
                        {s}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">Starting fresh from zero!</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" onClick={() => setStep(3)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button size="lg" onClick={handleGenerate} loading={submitting}>
                <Sparkles className="w-4 h-4" /> Generate My Mentora Roadmap
              </Button>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
