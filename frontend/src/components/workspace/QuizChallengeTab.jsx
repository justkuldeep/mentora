import React, { useState } from 'react';
import {
  ClipboardCheck,
  Terminal,
  Sparkles,
  CheckCircle2,
  XCircle,
  Play,
  Lightbulb,
  RotateCcw,
  Award,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

export function QuizChallengeTab({ project, initialAttempts = [], onAssessmentCompleted }) {
  const [mode, setMode] = useState('quiz'); // 'quiz' | 'challenge'
  const [attempts, setAttempts] = useState(initialAttempts);

  // Quiz state
  const [focusTopic, setFocusTopic] = useState(project?.technologies?.[0] || '');
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  // Challenge state
  const [challengeLang, setChallengeLang] = useState('javascript');
  const [challenge, setChallenge] = useState(null);
  const [challengeCode, setChallengeCode] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [challengeResult, setChallengeResult] = useState(null);
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [verifyingChallenge, setVerifyingChallenge] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGenerateQuiz = async () => {
    setLoadingQuiz(true);
    setErrorMsg('');
    setQuizResult(null);
    setAnswers({});
    try {
      const res = await api.generateTopicQuiz(project._id, {
        focusTopic: focusTopic || project.technologies?.[0] || project.title,
      });
      setQuiz(res.quiz);
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate quiz.');
    } finally {
      setLoadingQuiz(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quiz) return;
    setSubmittingQuiz(true);
    setErrorMsg('');
    try {
      const payloadAnswers = quiz.questions.map((q) => ({
        question_id: q.id,
        selected_index: answers[q.id] !== undefined ? answers[q.id] : -1,
      }));
      const res = await api.submitTopicQuiz(project._id, {
        title: quiz.title,
        topic: quiz.topic,
        difficulty: quiz.difficulty || 'beginner',
        questions: quiz.questions,
        answers: payloadAnswers,
      });
      setQuizResult(res.evaluation);
      if (res.attempt) setAttempts((prev) => [res.attempt, ...prev]);
      if (onAssessmentCompleted) onAssessmentCompleted(res);
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit quiz.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handleGenerateChallenge = async () => {
    setLoadingChallenge(true);
    setErrorMsg('');
    setChallengeResult(null);
    setShowHint(false);
    try {
      const res = await api.generateCodingChallenge(project._id, {
        language: challengeLang,
        focusTopic: focusTopic || project.technologies?.[0] || 'Core Logic',
      });
      setChallenge(res.challenge);
      setChallengeCode(res.challenge.starter_code || '');
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate coding challenge.');
    } finally {
      setLoadingChallenge(false);
    }
  };

  const handleVerifyChallenge = async () => {
    if (!challenge) return;
    setVerifyingChallenge(true);
    setErrorMsg('');
    try {
      const res = await api.verifyCodingChallenge(project._id, {
        challengeId: challenge.challenge_id,
        title: challenge.title,
        topic: challenge.focus_topic,
        difficulty: challenge.difficulty || 'beginner',
        language: challenge.language,
        code: challengeCode,
        testCases: challenge.test_cases,
      });
      setChallengeResult(res);
      if (res.attempt) setAttempts((prev) => [res.attempt, ...prev]);
      if (onAssessmentCompleted) onAssessmentCompleted(res);
    } catch (err) {
      setErrorMsg(err.message || 'Could not verify coding challenge.');
    } finally {
      setVerifyingChallenge(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl p-1 bg-[#EBE0D0] dark:bg-[#1A1416] border border-[#DDD0BC] dark:border-[#2E2527]">
          <button
            type="button"
            onClick={() => setMode('quiz')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all',
              mode === 'quiz'
                ? 'bg-[#7A1C2E] text-[#FBF8F3] shadow-sm'
                : 'text-[#3A322D] dark:text-[#D6C8B4] hover:text-[#110E0E]'
            )}
          >
            <ClipboardCheck className="w-3.5 h-3.5" /> Topic-Wise Quiz
          </button>
          <button
            type="button"
            onClick={() => setMode('challenge')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all',
              mode === 'challenge'
                ? 'bg-[#7A1C2E] text-[#FBF8F3] shadow-sm'
                : 'text-[#3A322D] dark:text-[#D6C8B4] hover:text-[#110E0E]'
            )}
          >
            <Terminal className="w-3.5 h-3.5" /> Practical Sandbox Challenge
          </button>
        </div>

        <Badge variant="primary">Feeds Adaptive Learning Engine</Badge>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/35 text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0]">
          {errorMsg}
        </div>
      )}

      {/* ---------------- TOPIC-WISE QUIZ ---------------- */}
      {mode === 'quiz' && (
        <Card className="p-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Milestone Understanding Quiz
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Evaluate your mastery of {project.title} concepts. Missed concepts automatically feed your Adaptive Revision list.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs font-semibold bg-[#F5EFE6] dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
              >
                {(project.technologies || ['Core Concepts']).map((t) => (
                  <option key={t} value={t}>
                    Topic: {t}
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={handleGenerateQuiz} loading={loadingQuiz}>
                <Sparkles className="w-3.5 h-3.5" /> {quiz ? 'New Quiz' : 'Generate 5-Question Quiz'}
              </Button>
            </div>
          </div>

          {!quiz && !loadingQuiz && (
            <div className="p-8 rounded-xl border border-dashed border-[#D5C6AE] dark:border-[#32292B] text-center space-y-2 bg-[#F5EFE6]/50 dark:bg-[#171214]">
              <ClipboardCheck className="w-8 h-8 text-[#7A1C2E] dark:text-[#EE9EB0] mx-auto" />
              <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                Ready to check your understanding?
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click “Generate 5-Question Quiz” to get targeted questions with instant explanations and Adaptive Engine scoring.
              </p>
            </div>
          )}

          {quiz && !quizResult && (
            <div className="space-y-5">
              {quiz.questions.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="dark">Q{qIdx + 1}</Badge>
                    <Badge variant="primary">{q.topic_tag}</Badge>
                    <Badge className="capitalize">{q.difficulty}</Badge>
                  </div>
                  <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                    {q.question}
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const selected = answers[q.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={cn(
                            'text-left p-3 rounded-xl border text-xs sm:text-sm transition-all',
                            selected
                              ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] font-semibold shadow-sm'
                              : 'bg-[#FBF8F3] dark:bg-[#141011] border-[#DFD2BE] dark:border-[#2C2426] text-[#110E0E] dark:text-[#F5EFE6] hover:border-[#7A1C2E]/50'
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

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">
                  Answered {Object.keys(answers).length}/{quiz.questions.length} questions
                </span>
                <Button
                  onClick={handleSubmitQuiz}
                  loading={submittingQuiz}
                  disabled={Object.keys(answers).length === 0}
                >
                  Submit Quiz & Evaluate
                </Button>
              </div>
            </div>
          )}

          {quizResult && (
            <div className="space-y-4 animate-scale-in">
              <div className="p-4 rounded-xl bg-[#110E0E] text-[#F5EFE6] border border-[#7A1C2E]/50 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#EE9EB0]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#EE9EB0]">
                      {quizResult.passed ? 'Milestone Understanding Passed' : 'Revision Recommended'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#EFE5D6]">{quizResult.summary_feedback}</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-extrabold font-display text-[#F5EFE6]">
                    {quizResult.score}%
                  </div>
                  <div className="text-[11px] text-[#CBBBA3]">
                    {quizResult.correct_count}/{quizResult.total_questions} Correct
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {(quizResult.question_feedback || []).map((qf, idx) => (
                  <div
                    key={qf.question_id || idx}
                    className={cn(
                      'p-3.5 rounded-xl border text-xs space-y-1.5',
                      qf.is_correct
                        ? 'bg-[#EFE5D6]/60 dark:bg-[#191415] border-[#110E0E]/25 dark:border-[#F5EFE6]/25'
                        : 'bg-[#7A1C2E]/8 border-[#7A1C2E]/35'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1.5">
                        {qf.is_correct ? (
                          <CheckCircle2 className="w-4 h-4 text-[#110E0E] dark:text-[#F5EFE6]" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                        )}
                        Q{idx + 1}: {qf.topic_tag}
                      </span>
                      <Badge variant={qf.is_correct ? 'success' : 'danger'}>
                        {qf.is_correct ? 'Correct' : 'Needs Review'}
                      </Badge>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{qf.question}</p>
                    <p className="text-[#5E1423] dark:text-[#F0B4C0] font-medium">
                      Explanation: {qf.explanation}
                    </p>
                  </div>
                ))}
              </div>

              <Button variant="outline" size="sm" onClick={handleGenerateQuiz}>
                <RotateCcw className="w-3.5 h-3.5" /> Take Another Quiz
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* ---------------- PRACTICAL CODING CHALLENGE ---------------- */}
      {mode === 'challenge' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Practical Coding Challenge (Automated Sandbox Grader)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Solve a real implementation task and verify it against automated test cases inside Mentora's isolated sandbox runner.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={challengeLang}
                onChange={(e) => setChallengeLang(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs font-semibold bg-[#F5EFE6] dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
              >
                <option value="javascript">JavaScript (Node.js)</option>
                <option value="python">Python 3</option>
                <option value="cpp">C++ 17</option>
                <option value="java">Java 11</option>
              </select>
              <Button size="sm" onClick={handleGenerateChallenge} loading={loadingChallenge}>
                <Sparkles className="w-3.5 h-3.5" /> {challenge ? 'Regenerate' : 'Load Practical Challenge'}
              </Button>
            </div>
          </div>

          {!challenge && !loadingChallenge && (
            <div className="p-8 rounded-xl border border-dashed border-[#D5C6AE] dark:border-[#32292B] text-center space-y-2 bg-[#F5EFE6]/50 dark:bg-[#171214]">
              <Terminal className="w-8 h-8 text-[#7A1C2E] dark:text-[#EE9EB0] mx-auto" />
              <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                Prove mastery with runnable code
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Choose your language and click “Load Practical Challenge” to get a hands-on problem with 3 automated stdin/stdout test cases.
              </p>
            </div>
          )}

          {challenge && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-xl bg-[#F5EFE6]/80 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="dark">{challenge.language.toUpperCase()}</Badge>
                  <Badge variant="primary">{challenge.focus_topic}</Badge>
                  <Badge className="capitalize">{challenge.difficulty}</Badge>
                </div>
                <h4 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                  {challenge.title}
                </h4>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {challenge.prompt}
                </p>
                <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
                  {(challenge.requirements || []).map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                    Your Solution ({challenge.language})
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] inline-flex items-center gap-1 hover:underline"
                  >
                    <Lightbulb className="w-3.5 h-3.5" /> {showHint ? 'Hide Hint' : 'Show Hint'}
                  </button>
                </div>
                {showHint && (
                  <div className="p-3 rounded-xl bg-[#7A1C2E]/8 border border-[#7A1C2E]/25 text-xs text-[#5E1423] dark:text-[#F0B4C0]">
                    {challenge.solution_hint}
                  </div>
                )}
                <textarea
                  rows={12}
                  value={challengeCode}
                  onChange={(e) => setChallengeCode(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-xl p-3.5 font-mono text-xs bg-[#110E0E] text-[#F5EFE6] border border-[#32292B] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">
                  {challenge.test_cases?.length || 0} automated sandbox test cases ready
                </span>
                <Button onClick={handleVerifyChallenge} loading={verifyingChallenge}>
                  <Play className="w-3.5 h-3.5" /> Run Automated Sandbox Tests
                </Button>
              </div>

              {challengeResult && (
                <div className="space-y-3 pt-2 animate-scale-in">
                  <div className="p-4 rounded-xl bg-[#110E0E] text-[#F5EFE6] border border-[#7A1C2E]/50 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#EE9EB0]">
                        {challengeResult.passed ? 'All Tests Passed! (+90 XP)' : 'Partial Pass — Keep Refining'}
                      </p>
                      <p className="text-xs text-[#EFE5D6] mt-0.5">{challengeResult.summaryFeedback}</p>
                    </div>
                    <div className="text-2xl font-extrabold font-display">
                      {challengeResult.passedCount}/{challengeResult.totalCount}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {(challengeResult.results || []).map((tc) => (
                      <div
                        key={tc.id}
                        className={cn(
                          'p-3 rounded-xl border text-xs space-y-1',
                          tc.passed
                            ? 'bg-[#EFE5D6]/60 dark:bg-[#191415] border-[#110E0E]/25'
                            : 'bg-[#7A1C2E]/8 border-[#7A1C2E]/35'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1.5">
                            {tc.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#110E0E] dark:text-[#F5EFE6]" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                            )}
                            {tc.label}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {tc.executionTimeMs}ms
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          Expected: <strong>{tc.expectedStdout}</strong> · Actual:{' '}
                          <strong>{tc.actualStdout || '(empty)'}</strong>
                        </div>
                        {tc.stderr && (
                          <div className="font-mono text-[11px] text-[#7A1C2E] dark:text-[#EE9EB0]">
                            stderr: {tc.stderr}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Recent Attempts for this Project */}
      {attempts.length > 0 && (
        <Card className="p-4 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Recent Project Assessment History
          </h4>
          <div className="space-y-2">
            {attempts.slice(0, 5).map((att) => (
              <div
                key={att._id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F5EFE6]/70 dark:bg-[#191415] border border-[#E5D8C5] dark:border-[#2C2426] text-xs"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="dark" className="capitalize">
                    {att.type}
                  </Badge>
                  <span className="font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                    {att.title}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={att.passed ? 'success' : 'danger'}>{att.score}%</Badge>
                  <span className="text-[11px] text-slate-500">+{att.xpAwarded || 0} XP</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
