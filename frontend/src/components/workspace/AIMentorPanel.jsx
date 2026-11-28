import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  Lightbulb,
  Bug,
  Code2,
  Sparkles,
  BookOpen,
  Trash2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Wand2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { AIModeBadge } from '../ui/AIModeBadge';
import { cn } from '../../lib/utils';

const QUICK_ACTIONS = [
  {
    label: 'Explain simply',
    mode: 'concept',
    icon: BookOpen,
    prompt: 'Explain the key concept behind this milestone in simple, beginner-friendly language with a tiny real-world analogy.',
  },
  {
    label: 'Hint only (no spoiler)',
    mode: 'hint',
    icon: Lightbulb,
    prompt: 'Give me a Socratic hint on where to begin without giving away the complete code solution.',
  },
  {
    label: 'Help debug',
    mode: 'debug',
    icon: Bug,
    prompt: 'Help me debug an error I hit in this milestone. What root causes should I inspect first?',
  },
  {
    label: 'Explain code',
    mode: 'code_explain',
    icon: Code2,
    prompt: 'Walk me through how the code for this milestone works step by step.',
  },
  {
    label: 'Suggest improvements',
    mode: 'improve',
    icon: Wand2,
    prompt: 'What architecture or code-quality improvements should I check before marking this milestone complete?',
  },
];

function renderFormattedText(text = '') {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;

    if (trimmed.startsWith('### ')) {
      return (
        <h4
          key={i}
          className="text-xs font-bold uppercase tracking-wide text-[#7A1C2E] dark:text-[#EE9EB0] mt-2 mb-1"
        >
          {trimmed.slice(4)}
        </h4>
      );
    }

    const formatInline = (str) => {
      const parts = str.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-[#110E0E] dark:text-[#FBF8F3]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 rounded bg-[#EBE0D0] dark:bg-[#241C1E] text-[11px] font-mono text-[#7A1C2E] dark:text-[#F0B4C0]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return part;
      });
    };

    if (trimmed.startsWith('- ') || /^\d+\.\s/.test(trimmed)) {
      return (
        <p key={i} className="pl-2 text-xs leading-relaxed text-[#2A2422] dark:text-[#E5D9C7]">
          {formatInline(trimmed)}
        </p>
      );
    }

    return (
      <p key={i} className="text-xs leading-relaxed text-[#2A2422] dark:text-[#E5D9C7]">
        {formatInline(trimmed)}
      </p>
    );
  });
}

function ProgressiveHintsDrawer({ hints = [] }) {
  const [revealedCount, setRevealedCount] = useState(0);
  if (!hints.length) return null;

  return (
    <div className="mt-3 pt-2.5 border-t border-[#E4D8C6] dark:border-[#2C2426]">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] flex items-center gap-1">
          <Lightbulb className="w-3.5 h-3.5" /> Progressive Hints ({revealedCount}/{hints.length})
        </span>
        {revealedCount < hints.length ? (
          <button
            type="button"
            onClick={() => setRevealedCount((c) => Math.min(hints.length, c + 1))}
            className="text-[11px] font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] hover:underline inline-flex items-center gap-0.5"
          >
            Reveal Hint #{revealedCount + 1} <ChevronDown className="w-3 h-3" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRevealedCount(0)}
            className="text-[11px] text-slate-500 hover:text-[#110E0E] dark:hover:text-[#F5EFE6] inline-flex items-center gap-0.5"
          >
            Hide <ChevronUp className="w-3 h-3" />
          </button>
        )}
      </div>

      {revealedCount > 0 && (
        <div className="space-y-1.5">
          {hints.slice(0, revealedCount).map((hint, idx) => (
            <div
              key={idx}
              className="animate-fade-up p-2 rounded-lg bg-[#7A1C2E]/10 dark:bg-[#94253B]/18 border border-[#7A1C2E]/25 text-[11px] text-[#3B111A] dark:text-[#F5DCE1] leading-relaxed"
            >
              <span className="font-bold">Hint {idx + 1}:</span> {hint}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AIMentorPanel({ project, activeMilestone, completedCount, systemStatus, refreshSignal = 0 }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [hintFirst, setHintFirst] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState('');
  const [lastMeta, setLastMeta] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      if (!project?._id) return;
      if (refreshSignal === 0) setLoadingHistory(true);
      try {
        const res = await api.getMentorConversation(project._id);
        if (active) setMessages(res.messages || []);
      } catch {
        // start empty
      } finally {
        if (active) setLoadingHistory(false);
      }
    }
    loadHistory();
    return () => {
      active = false;
    };
  }, [project?._id, refreshSignal]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textToSend, mode = 'auto') => {
    const clean = (textToSend ?? input).trim();
    if (!clean || loading) return;

    setError('');
    setInput('');
    const optimisticUser = { role: 'user', content: clean, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);

    try {
      const res = await api.sendMentorMessage({
        projectId: project._id,
        milestoneId: activeMilestone?._id || null,
        message: clean,
        mode,
        hintFirst,
      });
      setLastMeta(res.meta || null);
      setMessages((prev) => [...prev.slice(0, -1), res.userMessage, res.assistantMessage]);
    } catch (err) {
      setError(err.message || 'Could not reach the AI Mentor.');
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    try {
      await api.clearMentorConversation(project._id);
      setMessages([]);
    } catch {
      // ignore
    }
  };

  return (
    <div className="glass-card flex flex-col h-[calc(100vh-8.5rem)] min-h-[540px] max-h-[820px] overflow-hidden border-[#7A1C2E]/25">
      {/* Header */}
      <div className="p-4 border-b border-[#DFD2BE] dark:border-[#2A2224] bg-gradient-to-r from-[#7A1C2E]/10 via-transparent to-[#110E0E]/6 dark:from-[#94253B]/18 dark:to-[#F5EFE6]/5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7A1C2E] to-[#110E0E] flex items-center justify-center text-[#F5EFE6] shadow-sm">
              <Bot className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] leading-tight">
                AI Project Mentor
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Context-aware Socratic guidance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <AIModeBadge aiMeta={lastMeta} systemStatus={systemStatus} compact />
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                title="Clear thread"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#7A1C2E] hover:bg-[#7A1C2E]/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Context strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4D8C6]/80 dark:border-[#2A2224] text-[11px]">
          <span className="text-slate-600 dark:text-slate-300 truncate max-w-[230px]">
            Active:{' '}
            <strong className="text-[#110E0E] dark:text-[#F5EFE6]">
              {activeMilestone ? `M${activeMilestone.orderIndex}. ${activeMilestone.title}` : project.title}
            </strong>
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={hintFirst}
              onChange={(e) => setHintFirst(e.target.checked)}
              className="rounded border-slate-400 accent-[#7A1C2E] focus:ring-[#7A1C2E]"
            />
            Hint-first mode
          </label>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loadingHistory ? (
          <div className="py-10 text-center text-xs text-slate-500 animate-pulse">
            Loading mentor context...
          </div>
        ) : messages.length === 0 ? (
          <div className="space-y-4 py-2 animate-fade-in">
            <div className="p-3.5 rounded-xl bg-[#F2E9DC]/85 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p className="font-semibold text-[#110E0E] dark:text-[#F5EFE6] mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                I know your exact build context
              </p>
              I'm tracking <strong>{project.title}</strong> ({completedCount}/{project.totalMilestones} milestones completed)
              {activeMilestone ? (
                <>
                  {' '}and your active step: <strong>{activeMilestone.title}</strong>.
                </>
              ) : (
                '.'
              )}{' '}
              Ask about concepts, paste an error trace or code snippet for a line-by-line walkthrough, or ask for a progressive hint!
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick Mentor Prompts
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ACTIONS.map(({ label, mode, icon: Icon, prompt }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => sendMessage(prompt, mode)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#FBF8F3] dark:bg-[#1A1516] border border-[#DFD2BE] dark:border-[#32292B] text-[#2A2422] dark:text-[#E5D9C7] hover:border-[#7A1C2E]/55 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={cn(
                'flex flex-col animate-fade-up',
                msg.role === 'user' ? 'items-end' : 'items-start'
              )}
            >
              <div
                className={cn(
                  'max-w-[92%] rounded-2xl px-3.5 py-3',
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#7A1C2E] to-[#5E1423] text-[#FBF8F3] text-xs leading-relaxed whitespace-pre-wrap shadow-sm'
                    : 'bg-[#F2E9DC]/85 dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] w-full'
                )}
              >
                {msg.role === 'user' ? (
                  msg.content
                ) : (
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      {msg.detectedIntent && (
                        <Badge variant="primary" className="text-[10px] py-0 uppercase">
                          {msg.detectedIntent.replace('_', ' ')}
                        </Badge>
                      )}
                      {(msg.conceptTags || []).slice(0, 3).map((tag) => (
                        <Badge key={tag} className="text-[10px] py-0">
                          {tag}
                        </Badge>
                      ))}
                    </div>

                    <div className="space-y-1">{renderFormattedText(msg.content)}</div>

                    <ProgressiveHintsDrawer hints={msg.progressiveHints} />

                    {msg.recommendedResources?.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-[#E4D8C6] dark:border-[#2C2426] space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Relevant Docs
                        </p>
                        {msg.recommendedResources.map((r, rIdx) => (
                          <a
                            key={rIdx}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 text-[11px] text-[#7A1C2E] dark:text-[#EE9EB0] hover:underline"
                          >
                            <span className="truncate">{r.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}

                    {msg.suggestedFollowUps?.length > 0 && idx === messages.length - 1 && (
                      <div className="mt-3 pt-2.5 border-t border-[#E4D8C6] dark:border-[#2C2426] flex flex-wrap gap-1.5">
                        {msg.suggestedFollowUps.map((q, qIdx) => (
                          <button
                            key={qIdx}
                            type="button"
                            onClick={() => sendMessage(q, 'auto')}
                            className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-[#FBF8F3] dark:bg-[#211A1C] border border-[#DFD2BE] dark:border-[#32292B] text-[#3A322D] dark:text-[#DFD3C0] hover:border-[#7A1C2E]/50 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] transition-all duration-200"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="p-3 rounded-xl bg-[#F2E9DC] dark:bg-[#191415] border border-[#DFD2BE] dark:border-[#2C2426] text-xs text-slate-600 dark:text-slate-300 animate-pulse">
            Analyzing your project context & crafting guidance...
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-xl bg-[#7A1C2E]/12 border border-[#7A1C2E]/30 text-xs text-[#7A1C2E] dark:text-[#F09EB0]">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 border-t border-[#DFD2BE] dark:border-[#2A2224] bg-[#FBF8F3]/85 dark:bg-[#110D0E] space-y-2"
      >
        <div className="flex gap-2 items-end">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Ask a concept question, paste an error, or share code to explain..."
            className="flex-1 resize-none rounded-xl px-3 py-2 text-xs bg-[#F5EFE6] dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
          />
          <Button type="submit" size="sm" loading={loading} disabled={!input.trim()} className="h-10 px-3.5">
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-[10px] text-slate-500">
          Enter to send · Shift+Enter for multiline code snippets
        </p>
      </form>
    </div>
  );
}
