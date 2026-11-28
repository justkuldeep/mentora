import React from 'react';
import { Cpu, Sparkles, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Transparently shows whether AI responses come from a configured live external LLM
 * or the local deterministic development engine.
 */
export function AIModeBadge({ aiMeta, systemStatus, compact = false, className }) {
  const mode = aiMeta?.aiMode || aiMeta?.ai_mode || systemStatus?.aiService?.ai_mode;
  const provider = aiMeta?.provider || systemStatus?.aiService?.provider;
  const model = aiMeta?.model || systemStatus?.aiService?.model;

  if (!mode) return null;

  if (mode === 'live_llm') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E] border border-[#110E0E] dark:border-[#F5EFE6] transition-all duration-200',
          className
        )}
        title={`Live LLM active (${provider}: ${model})`}
      >
        <Sparkles className="w-3.5 h-3.5 text-[#D17A8D] dark:text-[#7A1C2E]" />
        {compact ? 'Live LLM' : `Live LLM · ${model}`}
      </span>
    );
  }

  if (mode === 'unavailable') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#7A1C2E] text-[#FBF8F3] border border-[#5E1423]',
          className
        )}
      >
        <AlertTriangle className="w-3.5 h-3.5" />
        AI Service Offline
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#7A1C2E]/12 text-[#7A1C2E] dark:bg-[#94253B]/20 dark:text-[#EE9EB0] border border-[#7A1C2E]/30 transition-all duration-200',
        className
      )}
      title="Local Development AI Mode — LangGraph workflows & TF-IDF vector search are active locally. Add GEMINI_API_KEY (or ANTHROPIC_API_KEY) in ai-service/.env for Live LLM."
    >
      <Cpu className="w-3.5 h-3.5" />
      {compact ? 'Dev AI Mode' : 'Local Dev AI Mode · Add API Key for Live LLM'}
    </span>
  );
}
