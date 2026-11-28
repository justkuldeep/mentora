import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FastForward,
  RotateCcw,
  Sparkles,
  Code2,
  Clock,
  Lightbulb,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

export function ConceptLearningTab({
  project,
  onProjectUpdated,
  onAskMentorConcept,
  onOpenSandbox,
}) {
  const [busyTopic, setBusyTopic] = useState(null);
  const [toast, setToast] = useState('');

  const concepts = project?.concepts || [];
  const skippedSet = new Set(project?.skippedConcepts || []);
  const completedSet = new Set(project?.completedConcepts || []);

  const handleToggle = async (topicTag, action) => {
    setBusyTopic(topicTag);
    setToast('');
    try {
      const res = await api.toggleConcept(project._id, { topicTag, action });
      if (onProjectUpdated && res.project) onProjectUpdated(res.project);
      if (action === 'skip') {
        setToast(`Skipped "${topicTag}" — saved to your known skills. You can review it anytime!`);
      } else if (action === 'learn') {
        setToast(`Marked "${topicTag}" understood! +25 XP earned.`);
      } else {
        setToast(`Re-opened "${topicTag}" for review.`);
      }
    } catch (err) {
      setToast(err.message || 'Could not update concept state.');
    } finally {
      setBusyTopic(null);
    }
  };

  const masteredOrSkippedCount = concepts.filter(
    (c) => skippedSet.has(c.topicTag) || completedSet.has(c.topicTag)
  ).length;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header banner explaining Mentora's "Already know this topic?" skip feature */}
      <Card className="p-4 bg-gradient-to-r from-[#7A1C2E]/8 via-[#FBF8F3] to-[#F2E9DC] dark:from-[#94253B]/15 dark:via-[#151112] dark:to-[#1A1416] border-[#7A1C2E]/25">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
              <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                Just-In-Time Concepts for {project.title}
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Learn only the concepts needed to build your next milestone — or click{' '}
              <strong className="text-[#7A1C2E] dark:text-[#EE9EB0]">“Already know this topic?”</strong>{' '}
              to skip straight to building and review later if needed.
            </p>
          </div>
          <Badge variant="dark">
            {masteredOrSkippedCount}/{concepts.length} Cleared
          </Badge>
        </div>
      </Card>

      {toast && (
        <div className="p-3 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/30 text-xs font-semibold text-[#5E1423] dark:text-[#F0B4C0] animate-scale-in">
          {toast}
        </div>
      )}

      {concepts.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Concept guides will appear automatically for every project in your roadmap.
        </Card>
      ) : (
        <div className="space-y-4">
          {concepts.map((concept, idx) => {
            const isSkipped = skippedSet.has(concept.topicTag);
            const isCompleted = completedSet.has(concept.topicTag);
            const isBusy = busyTopic === concept.topicTag;

            if (isSkipped) {
              return (
                <Card
                  key={concept.topicTag || idx}
                  className="p-4 bg-[#EFE5D6]/60 dark:bg-[#171214] border-dashed border-[#CBBBA3] dark:border-[#342A2C] flex flex-wrap items-center justify-between gap-3 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-[#110E0E] dark:bg-[#F5EFE6] text-[#F5EFE6] dark:text-[#110E0E] flex items-center justify-center shrink-0">
                      <FastForward className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] line-through opacity-75">
                          {concept.title}
                        </span>
                        <Badge variant="success">Already Known · Skipped</Badge>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Recorded in your Mentora skill profile — Adaptive Engine will fast-track related basics.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={isBusy}
                    onClick={() => handleToggle(concept.topicTag, 'review')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Review Concept
                  </Button>
                </Card>
              );
            }

            return (
              <Card
                key={concept.topicTag || idx}
                className={cn(
                  'p-5 space-y-4 transition-all duration-200',
                  isCompleted && 'border-[#110E0E]/35 dark:border-[#F5EFE6]/30'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="dark">Step {concept.stepNumber || idx + 1}</Badge>
                      <Badge variant="primary">{concept.topicTag}</Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="w-3 h-3" /> ~{concept.estimatedMinutes || 8} min
                      </span>
                      {isCompleted && (
                        <Badge variant="success">
                          <CheckCircle2 className="w-3 h-3" /> Understood
                        </Badge>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                      {concept.title}
                    </h4>
                  </div>

                  {/* Signature Module 5 Action: "Already know this topic?" */}
                  <Button
                    size="sm"
                    variant="outline"
                    loading={isBusy}
                    onClick={() => handleToggle(concept.topicTag, 'skip')}
                    title="Skip this topic and save it as a known skill"
                  >
                    <FastForward className="w-3.5 h-3.5" /> Already know this topic? Skip
                  </Button>
                </div>

                <p className="text-sm text-[#2E2725] dark:text-[#DFD3C0] leading-relaxed">
                  {concept.summary}
                </p>

                {concept.whyNeeded && (
                  <div className="p-3 rounded-xl bg-[#F2E9DC]/80 dark:bg-[#1B1517] border border-[#E2D5C2] dark:border-[#2E2527] text-xs text-[#3A322D] dark:text-[#D6C8B4]">
                    <span className="font-bold text-[#7A1C2E] dark:text-[#EE9EB0]">
                      Why you need this now:{' '}
                    </span>
                    {concept.whyNeeded}
                  </div>
                )}

                {concept.codeExample && (
                  <div className="rounded-xl overflow-hidden border border-[#2C2426] bg-[#110E0E]">
                    <div className="px-3.5 py-2 bg-[#1A1416] border-b border-[#2C2426] flex items-center justify-between">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#E59AA9] flex items-center gap-1.5">
                        <Code2 className="w-3.5 h-3.5" /> Demonstration ({concept.language || 'javascript'})
                      </span>
                      {onOpenSandbox && (
                        <button
                          type="button"
                          onClick={onOpenSandbox}
                          className="text-[11px] font-semibold text-[#F5EFE6] hover:text-[#EE9EB0] transition-colors"
                        >
                          Try in Code Sandbox →
                        </button>
                      )}
                    </div>
                    <pre className="p-3.5 text-xs font-mono text-[#F5EFE6] overflow-x-auto leading-relaxed">
                      <code>{concept.codeExample}</code>
                    </pre>
                  </div>
                )}

                {concept.implementationTip && (
                  <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <Lightbulb className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#110E0E] dark:text-[#F5EFE6]">Implementation Tip:</strong>{' '}
                      {concept.implementationTip}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5D8C5] dark:border-[#261F21]">
                  {isCompleted ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={isBusy}
                      onClick={() => handleToggle(concept.topicTag, 'review')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Mark for Review
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      loading={isBusy}
                      onClick={() => handleToggle(concept.topicTag, 'learn')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Concept Understood (+25 XP)
                    </Button>
                  )}
                  {onAskMentorConcept && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onAskMentorConcept(
                          `Explain "${concept.title}" (${concept.topicTag}) in simpler words with a quick example for ${project.title}.`
                        )
                      }
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Ask Mentora AI to Simplify
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
