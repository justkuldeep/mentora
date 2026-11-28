import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';

const DEFAULT_WORKFLOW = [
  { id: 'profile', label: 'Profile', done: true, route: '/profile' },
  { id: 'assessment', label: 'Goal & Assessment', done: false, route: '/onboarding' },
  { id: 'roadmap', label: 'AI Roadmap', done: false, route: '/roadmaps' },
  { id: 'projects', label: 'Project Picks', done: false, route: '/roadmaps' },
  { id: 'guided', label: 'Guided Learning', done: false, route: '/roadmaps' },
  { id: 'quiz', label: 'Quiz & Challenge', done: false, route: '/assessments' },
  { id: 'progress', label: 'Progress Tracking', done: false, route: '/dashboard' },
  { id: 'adaptive', label: 'Adaptive Next Steps', done: false, route: '/roadmaps' },
];

export function WorkflowStepper({ steps, activeId = null, className }) {
  const items = steps && steps.length > 0 ? steps : DEFAULT_WORKFLOW;
  const firstPendingIdx = items.findIndex((s) => !s.done);

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#DFD2BE] dark:border-[#2C2426] bg-[#FBF8F3] dark:bg-[#141011] p-4 shadow-sm animate-fade-up',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#7A1C2E] dark:text-[#EE9EB0]">
            Mentora End-to-End Learning Workflow
          </span>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Build something to learn something — click any stage to jump right in.
          </p>
        </div>
        <span className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6] bg-[#EFE5D6] dark:bg-[#1F191B] px-2.5 py-1 rounded-lg border border-[#DDD0BC] dark:border-[#32292B]">
          {items.filter((i) => i.done).length}/{items.length} Stages Active
        </span>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {items.map((step, idx) => {
          const isCurrent = activeId ? step.id === activeId : idx === firstPendingIdx;
          return (
            <React.Fragment key={step.id}>
              <Link
                to={step.route === '/settings' ? '/profile' : step.route}
                className={cn(
                  'shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 hover:-translate-y-0.5',
                  isCurrent
                    ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] shadow-sm shadow-[#7A1C2E]/25'
                    : step.done
                    ? 'bg-[#110E0E] dark:bg-[#F5EFE6] text-[#F5EFE6] dark:text-[#110E0E] border-[#110E0E] dark:border-[#F5EFE6]'
                    : 'bg-[#F2E9DC]/70 dark:bg-[#1B1517] text-slate-600 dark:text-slate-400 border-[#DFD2BE] dark:border-[#2E2527] hover:border-[#7A1C2E]/40'
                )}
              >
                {step.done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3 h-3 shrink-0" />
                )}
                <span>{idx + 1}. {step.label}</span>
              </Link>
              {idx < items.length - 1 && (
                <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
