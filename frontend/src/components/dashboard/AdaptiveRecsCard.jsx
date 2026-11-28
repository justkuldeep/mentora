import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  Target,
  Dumbbell,
  RefreshCw,
  CheckCircle2,
  Rocket,
  Sliders,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { AIModeBadge } from '../ui/AIModeBadge';

export function AdaptiveRecsCard({
  recommendation,
  activeRoadmapId = null,
  loading,
  onRefresh,
  onAdapted,
}) {
  const [applyingIdx, setApplyingIdx] = useState(null);
  const [adaptBanner, setAdaptBanner] = useState('');

  const handleApplyAction = async (action, idx) => {
    if (!activeRoadmapId) return;
    setApplyingIdx(idx);
    setAdaptBanner('');
    try {
      const res = await api.adaptRoadmap(activeRoadmapId, {
        actionType: action.action_type || 'adjust_difficulty',
        title: action.title,
        reason: action.reason,
        difficultyDelta: action.difficulty_delta || 'same',
        targetTopics: action.target_topics || [],
      });
      setAdaptBanner(res.message || 'Roadmap updated by Mentora Adaptive Learning Engine!');
      if (onAdapted) onAdapted(res);
    } catch (err) {
      setAdaptBanner(err.message || 'Could not apply adaptation.');
    } finally {
      setApplyingIdx(null);
    }
  };

  return (
    <Card className="relative overflow-hidden border-[#7A1C2E]/25">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7A1C2E]/15 to-[#110E0E]/10 dark:from-[#94253B]/25 dark:to-[#F5EFE6]/10 border border-[#7A1C2E]/30 flex items-center justify-center">
            <Sparkles className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6]">
              Mentora Adaptive Learning Engine
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Analyzes quiz scores, skipped topics, progress & feedback to evolve your roadmap
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {recommendation?.meta && <AIModeBadge aiMeta={recommendation.meta} compact />}
          <Button variant="ghost" size="sm" onClick={onRefresh} loading={loading}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {adaptBanner && (
        <div className="mb-4 p-3 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/30 text-xs font-semibold text-[#5E1423] dark:text-[#F0B4C0] flex items-center gap-2 animate-scale-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{adaptBanner}</span>
        </div>
      )}

      {loading && !recommendation ? (
        <div className="py-10 text-center text-sm text-slate-500 animate-pulse">
          Analyzing your quizzes, progress, skipped topics, and feedback...
        </div>
      ) : !recommendation ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Generate a roadmap or take a quiz to activate Mentora Adaptive recommendations.
        </div>
      ) : (
        <div className="space-y-5 animate-fade-in">
          {/* Readiness verdict */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-[#7A1C2E]/10 via-[#7A1C2E]/5 to-[#110E0E]/6 dark:from-[#94253B]/18 dark:to-[#F5EFE6]/5 border border-[#7A1C2E]/25 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={recommendation.ready_for_next_project ? 'success' : 'primary'}>
                  <CheckCircle2 className="w-3 h-3" />
                  {recommendation.ready_for_next_project ? 'Ready to Advance' : 'Build Mastery Here'}
                </Badge>
                {recommendation.suggested_difficulty_adjustment && (
                  <Badge variant="dark" className="capitalize">
                    Difficulty Pace: {recommendation.suggested_difficulty_adjustment}
                  </Badge>
                )}
              </div>
              <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                {recommendation.readiness_verdict}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {recommendation.recommended_next_action}
              </p>
            </div>
            {recommendation.recommended_project_id && (
              <Link to={`/workspace/${recommendation.recommended_project_id}`} className="shrink-0">
                <Button size="sm">
                  Open Project <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            )}
          </div>

          {/* One-Click Closed-Loop Adaptation Actions */}
          {recommendation.adaptation_actions?.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Recommended Roadmap Adjustments
              </p>
              <div className="grid grid-cols-1 gap-2.5">
                {recommendation.adaptation_actions.map((act, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#F2E9DC]/70 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                          {act.title}
                        </span>
                        <Badge variant="primary" className="capitalize">
                          {act.action_type?.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{act.reason}</p>
                    </div>
                    {activeRoadmapId && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={applyingIdx === idx}
                        onClick={() => handleApplyAction(act, idx)}
                        className="shrink-0"
                      >
                        Apply to Roadmap
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Skills to reinforce + Strengths */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426]">
              <p className="text-xs font-semibold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1.5 mb-2.5">
                <Target className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Focus & Revision Topics
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(recommendation.skills_needing_reinforcement || []).map((s) => (
                  <Badge key={s} variant="primary">
                    {s}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426]">
              <p className="text-xs font-semibold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1.5 mb-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#110E0E] dark:text-[#F5EFE6]" /> Verified Strengths
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(recommendation.strengths_demonstrated || []).map((s) => (
                  <Badge key={s} variant="success">
                    {s}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Mini practice challenges */}
          {recommendation.mini_practice_challenges?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Targeted Mini-Practice Drills
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recommendation.mini_practice_challenges.map((ch, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#FBF8F3] dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] hover:border-[#7A1C2E]/45 transition-all duration-200 hover:-translate-y-0.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                        {ch.title}
                      </span>
                      <Badge variant="primary">{ch.estimated_minutes}m</Badge>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ch.prompt}
                    </p>
                    <p className="text-[11px] font-medium text-[#7A1C2E] dark:text-[#E59AA9]">
                      Success check: {ch.success_criteria}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stretch challenge */}
          {recommendation.stretch_challenge && (
            <div className="p-3.5 rounded-xl bg-[#110E0E] text-[#F5EFE6] dark:bg-[#1F1719] border border-[#7A1C2E]/40 flex items-start gap-2.5">
              <Rocket className="w-4 h-4 text-[#E59AA9] shrink-0 mt-0.5" />
              <div className="text-xs text-[#EBE0D0]">
                <span className="font-semibold text-[#F0B4C0]">Stretch Challenge: </span>
                {recommendation.stretch_challenge}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
