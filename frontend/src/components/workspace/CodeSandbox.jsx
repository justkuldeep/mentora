import React, { useCallback, useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Play,
  RotateCcw,
  Save,
  Terminal,
  Sparkles,
  Bug,
  Wand2,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Copy,
  Trash2,
  Maximize2,
  Minimize2,
  Columns2,
  Rows2,
  GripHorizontal,
  GripVertical,
  Lightbulb,
  ExternalLink,
  Keyboard,
  ChevronDown,
  ChevronUp,
  Code2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { ensureMonacoConfigured, configureMonacoInstance } from '../../lib/monacoSetup';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { AIModeBadge } from '../ui/AIModeBadge';
import { cn, formatRelativeTime } from '../../lib/utils';

// Configure local Monaco bundle once at module load
ensureMonacoConfigured();

const DEFAULT_LANGS = [
  { id: 'javascript', label: 'JavaScript', monaco_language: 'javascript', file_name: 'main.js', version: 'Node.js', available: true },
  { id: 'python', label: 'Python', monaco_language: 'python', file_name: 'main.py', version: 'Python 3', available: true },
  { id: 'cpp', label: 'C++', monaco_language: 'cpp', file_name: 'main.cpp', version: 'g++', available: true },
  { id: 'java', label: 'Java', monaco_language: 'java', file_name: 'Main.java', version: 'Java', available: true },
];

function renderAssistantMarkdown(text = '') {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    if (trimmed.startsWith('### ')) {
      return (
        <h4 key={i} className="text-[11px] font-bold uppercase tracking-wider text-[#E59AA9] mt-2 mb-1">
          {trimmed.slice(4)}
        </h4>
      );
    }
    const parts = trimmed.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <p key={i} className="text-xs leading-relaxed text-[#E8DBC8]">
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-[#FBF8F3]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('`') && part.endsWith('`')) {
            return (
              <code
                key={idx}
                className="px-1.5 py-0.5 rounded bg-[#261B1E] text-[11px] font-mono text-[#F0B4C0]"
              >
                {part.slice(1, -1)}
              </code>
            );
          }
          return part;
        })}
      </p>
    );
  });
}

export function CodeSandbox({
  project,
  activeMilestone,
  expanded = false,
  onToggleExpand,
  onMentorSynced,
  onToast,
}) {
  const { theme } = useTheme();

  const [languages, setLanguages] = useState(DEFAULT_LANGS);
  const [sandboxMeta, setSandboxMeta] = useState({ network_isolated: true, provider: 'isolated_runner' });
  const [activeLang, setActiveLang] = useState('javascript');

  const [starterTemplates, setStarterTemplates] = useState({});
  const [codeByLang, setCodeByLang] = useState({});
  const [savedSnapshotByLang, setSavedSnapshotByLang] = useState({});
  const [stdinByLang, setStdinByLang] = useState({});
  const [lastSavedAtByLang, setLastSavedAtByLang] = useState({});
  const [runResultByLang, setRunResultByLang] = useState({});

  const [loadingInit, setLoadingInit] = useState(true);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [fontSize, setFontSize] = useState(14);

  // Resizable panel state
  const [splitDirection, setSplitDirection] = useState('vertical');
  const [editorRatio, setEditorRatio] = useState(58);
  const [isDragging, setIsDragging] = useState(false);
  const splitContainerRef = useRef(null);

  // Output panel tabs: 'console' | 'stdin' | 'ai'
  const [bottomTab, setBottomTab] = useState('console');
  const [copied, setCopied] = useState(false);

  // AI Code Assistant state inside sandbox
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState(null);
  const [aiMeta, setAiMeta] = useState(null);
  const [aiQuestion, setAiQuestion] = useState('');
  const [hintsShown, setHintsShown] = useState(0);

  const runRef = useRef(null);
  const saveRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    async function loadSandbox() {
      if (!project?._id) return;
      setLoadingInit(true);
      try {
        const res = await api.getSandboxWorkspace(project._id);
        if (!mounted) return;

        if (res.sandbox?.languages?.length) {
          setLanguages(res.sandbox.languages);
        }
        if (res.sandbox) {
          setSandboxMeta({
            network_isolated: Boolean(res.sandbox.network_isolated),
            provider: res.sandbox.provider || 'isolated_runner',
          });
        }

        const templates = res.starterTemplates || {};
        const savedMap = res.savedByLanguage || {};

        const initialCode = {};
        const initialSavedSnap = {};
        const initialStdin = {};
        const initialSavedAt = {};
        const initialRuns = {};

        for (const lang of ['javascript', 'python', 'cpp', 'java']) {
          const savedDoc = savedMap[lang];
          const text = savedDoc?.code ?? templates[lang] ?? '';
          initialCode[lang] = text;
          initialSavedSnap[lang] = text;
          initialStdin[lang] = savedDoc?.stdin ?? '';
          if (savedDoc?.updatedAt) initialSavedAt[lang] = savedDoc.updatedAt;
          if (savedDoc?.lastRun) initialRuns[lang] = savedDoc.lastRun;
        }

        setStarterTemplates(templates);
        setCodeByLang(initialCode);
        setSavedSnapshotByLang(initialSavedSnap);
        setStdinByLang(initialStdin);
        setLastSavedAtByLang(initialSavedAt);
        setRunResultByLang(initialRuns);
        setActiveLang(res.defaultLanguage || 'javascript');
      } catch (err) {
        onToast?.(err.message || 'Could not load sandbox workspace.');
      } finally {
        if (mounted) setLoadingInit(false);
      }
    }
    loadSandbox();
    return () => {
      mounted = false;
    };
  }, [project?._id]);

  const currentCode = codeByLang[activeLang] ?? starterTemplates[activeLang] ?? '';
  const currentStdin = stdinByLang[activeLang] ?? '';
  const currentRun = runResultByLang[activeLang] ?? null;
  const isDirty = currentCode !== (savedSnapshotByLang[activeLang] ?? '');
  const activeLangMeta = languages.find((l) => l.id === activeLang) || DEFAULT_LANGS[0];

  const hasRunError =
    currentRun &&
    (currentRun.status === 'compile_error' ||
      currentRun.status === 'runtime_error' ||
      currentRun.status === 'timeout' ||
      Boolean(currentRun.stderr));

  const handleSave = useCallback(async () => {
    if (!project?._id || !currentCode.trim()) return;
    setSaving(true);
    try {
      const res = await api.saveSandboxCode(project._id, {
        language: activeLang,
        code: currentCode,
        stdin: currentStdin,
      });
      setSavedSnapshotByLang((prev) => ({ ...prev, [activeLang]: currentCode }));
      setLastSavedAtByLang((prev) => ({
        ...prev,
        [activeLang]: res.saved?.updatedAt || new Date().toISOString(),
      }));
      onToast?.(`Saved ${activeLangMeta.file_name} to your workspace.`);
    } catch (err) {
      onToast?.(err.message || 'Failed to save code.');
    } finally {
      setSaving(false);
    }
  }, [project?._id, activeLang, currentCode, currentStdin, activeLangMeta.file_name, onToast]);

  const handleRun = useCallback(async () => {
    if (!project?._id || !currentCode.trim() || running) return;
    setRunning(true);
    setBottomTab('console');
    try {
      const res = await api.executeSandboxCode(project._id, {
        language: activeLang,
        code: currentCode,
        stdin: currentStdin,
      });
      setRunResultByLang((prev) => ({ ...prev, [activeLang]: res.result }));
      setSavedSnapshotByLang((prev) => ({ ...prev, [activeLang]: currentCode }));
      if (res.savedAt) {
        setLastSavedAtByLang((prev) => ({ ...prev, [activeLang]: res.savedAt }));
      }
    } catch (err) {
      setRunResultByLang((prev) => ({
        ...prev,
        [activeLang]: {
          status: 'error',
          stdout: '',
          stderr: err.message || 'Execution request failed.',
          compileOutput: '',
          exitCode: -1,
          executionTimeMs: 0,
          sandboxEngine: 'sandbox-error',
          networkIsolated: true,
        },
      }));
    } finally {
      setRunning(false);
    }
  }, [project?._id, activeLang, currentCode, currentStdin, running]);

  const handleReset = async () => {
    if (!project?._id) return;
    setResetting(true);
    setConfirmReset(false);
    try {
      const res = await api.resetSandboxCode(project._id, activeLang);
      setCodeByLang((prev) => ({ ...prev, [activeLang]: res.code }));
      setSavedSnapshotByLang((prev) => ({ ...prev, [activeLang]: res.code }));
      setStdinByLang((prev) => ({ ...prev, [activeLang]: '' }));
      setRunResultByLang((prev) => ({ ...prev, [activeLang]: null }));
      setLastSavedAtByLang((prev) => ({ ...prev, [activeLang]: res.updatedAt }));
      onToast?.(`Reset ${activeLangMeta.file_name} to starter code.`);
    } catch (err) {
      onToast?.(err.message || 'Could not reset code.');
    } finally {
      setResetting(false);
    }
  };

  const handleAiAssist = async (action = 'explain', extraQuestion = '') => {
    if (!project?._id || !currentCode.trim() || aiLoading) return;
    setAiLoading(true);
    setBottomTab('ai');
    setHintsShown(0);
    try {
      const errText = [currentRun?.compileOutput, currentRun?.stderr].filter(Boolean).join('\n');
      const res = await api.sandboxAiAssist(project._id, {
        language: activeLang,
        code: currentCode,
        action,
        errorOutput: errText,
        stdoutOutput: currentRun?.stdout || '',
        milestoneId: activeMilestone?._id || null,
        customQuestion: extraQuestion || aiQuestion.trim(),
      });
      setAiResponse({
        action: res.action,
        ...res.assistantMessage,
      });
      setAiMeta(res.meta || null);
      setAiQuestion('');
      onMentorSynced?.();
    } catch (err) {
      onToast?.(err.message || 'AI Code Assistant failed.');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    runRef.current = handleRun;
    saveRef.current = handleSave;
  }, [handleRun, handleSave]);

  const startResizing = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (splitDirection === 'vertical') {
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setEditorRatio(Math.max(28, Math.min(78, pct)));
      } else {
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setEditorRatio(Math.max(30, Math.min(75, pct)));
      }
    };

    const stopResizing = () => setIsDragging(false);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResizing);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResizing);
    };
  }, [isDragging, splitDirection]);

  const handleCopyOutput = async () => {
    const combined = [currentRun?.stdout, currentRun?.stderr].filter(Boolean).join('\n');
    if (!combined) return;
    try {
      await navigator.clipboard.writeText(combined);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleEditorMount = (editor, monacoInstance) => {
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, () => {
      runRef.current?.();
    });
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
      saveRef.current?.();
    });
  };

  if (loadingInit) {
    return (
      <div className="glass-card p-10 text-center text-sm text-slate-500 animate-pulse">
        Initializing isolated coding sandbox & loading starter code...
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden border-[#7A1C2E]/35 flex flex-col animate-fade-up">
      {/* TOP IDE TOOLBAR */}
      <div className="px-3.5 py-2.5 border-b border-[#DFD2BE] dark:border-[#2B2325] bg-[#F2E9DC] dark:bg-[#130E10] flex flex-wrap items-center justify-between gap-2.5">
        {/* Language Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {languages.map((lang) => {
            const active = lang.id === activeLang;
            const langDirty =
              (codeByLang[lang.id] ?? '') !== (savedSnapshotByLang[lang.id] ?? '');
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => {
                  setActiveLang(lang.id);
                  setConfirmReset(false);
                }}
                title={`${lang.label} (${lang.version})`}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 inline-flex items-center gap-1.5 border',
                  active
                    ? 'bg-[#110E0E] text-[#F5EFE6] dark:bg-[#7A1C2E] dark:text-[#FBF8F3] border-[#110E0E] dark:border-[#94253B] shadow-sm'
                    : 'bg-[#FBF8F3] dark:bg-[#1B1617] border-[#DFD2BE] dark:border-[#2F2628] text-[#4A403A] dark:text-[#D4C5B0] hover:border-[#7A1C2E]/45 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0]'
                )}
              >
                <Code2 className={cn('w-3.5 h-3.5', active ? 'text-[#E59AA9]' : 'text-[#7A1C2E] dark:text-[#E59AA9]')} />
                <span>{lang.label}</span>
                {langDirty && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#B5425A]"
                    title="Unsaved edits"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            onClick={handleRun}
            loading={running}
            disabled={!currentCode.trim()}
            title="Run Code (Ctrl+Enter / Cmd+Enter)"
          >
            <Play className="w-3.5 h-3.5" fill="currentColor" />
            {running ? 'Running...' : 'Run Code'}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handleSave}
            loading={saving}
            disabled={!isDirty && !saving}
            title="Save Code (Ctrl+S / Cmd+S)"
          >
            <Save className="w-3.5 h-3.5" />
            {isDirty ? 'Save' : 'Saved'}
          </Button>

          {confirmReset ? (
            <div className="animate-scale-in inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#7A1C2E]/15 border border-[#7A1C2E]/35">
              <span className="text-[11px] font-semibold text-[#7A1C2E] dark:text-[#F09EB0]">
                Reset file?
              </span>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="px-2 py-0.5 rounded-lg bg-[#7A1C2E] text-[#FBF8F3] text-[11px] font-bold hover:bg-[#5E1423] transition-colors"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-1.5 py-0.5 rounded-lg text-[11px] text-slate-600 dark:text-slate-300 hover:text-[#110E0E]"
              >
                No
              </button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmReset(true)}
              loading={resetting}
              title="Reset back to project starter template"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          )}

          <div className="h-5 w-px bg-[#DFD2BE] dark:bg-[#2F2628] mx-0.5 hidden sm:block" />

          {/* AI Assist Buttons */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleAiAssist('explain')}
            loading={aiLoading}
            className="border-[#7A1C2E]/40 text-[#7A1C2E] dark:text-[#EE9EB0] hover:bg-[#7A1C2E]/12"
            title="Explain current code line by line with AI"
          >
            <Sparkles className="w-3.5 h-3.5" /> Explain
          </Button>

          <Button
            size="sm"
            variant={hasRunError ? 'danger' : 'outline'}
            onClick={() => handleAiAssist('debug')}
            loading={aiLoading}
            className={cn(
              hasRunError && 'animate-pulse-wine ring-1 ring-[#7A1C2E]/50',
              !hasRunError && 'border-[#110E0E]/30 dark:border-[#F5EFE6]/25'
            )}
            title="Analyze errors & get Socratic debugging hints"
          >
            <Bug className="w-3.5 h-3.5" /> Debug
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleAiAssist('improve')}
            loading={aiLoading}
            title="Review code quality & architecture"
            className="hidden md:inline-flex"
          >
            <Wand2 className="w-3.5 h-3.5" /> Review
          </Button>

          {/* Layout Controls */}
          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={() =>
                setSplitDirection((d) => (d === 'vertical' ? 'horizontal' : 'vertical'))
              }
              title={
                splitDirection === 'vertical'
                  ? 'Switch to side-by-side split'
                  : 'Switch to top/bottom split'
              }
              className="p-1.5 rounded-lg border border-[#DFD2BE] dark:border-[#2F2628] text-slate-600 dark:text-slate-300 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] transition-colors hidden md:inline-flex"
            >
              {splitDirection === 'vertical' ? (
                <Columns2 className="w-3.5 h-3.5" />
              ) : (
                <Rows2 className="w-3.5 h-3.5" />
              )}
            </button>

            {onToggleExpand && (
              <button
                type="button"
                onClick={onToggleExpand}
                title={expanded ? 'Exit Full-Width IDE' : 'Expand Full-Width IDE'}
                className="p-1.5 rounded-lg border border-[#DFD2BE] dark:border-[#2F2628] text-slate-600 dark:text-slate-300 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] transition-colors"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* EDITOR META SUB-BAR */}
      <div className="px-3.5 py-1.5 border-b border-[#E5D8C5] dark:border-[#261F21] bg-[#FBF8F3] dark:bg-[#0D0A0B] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2.5">
          <span className="font-mono font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
            {activeLangMeta.file_name}
          </span>
          <span className="text-slate-400">·</span>
          <span>{activeLangMeta.version}</span>
          {lastSavedAtByLang[activeLang] && (
            <>
              <span className="text-slate-400 hidden sm:inline">·</span>
              <span className="hidden sm:inline">
                {isDirty
                  ? 'Unsaved edits'
                  : `Saved ${formatRelativeTime(lastSavedAtByLang[activeLang])}`}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-[#7A1C2E] dark:text-[#E59AA9] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {sandboxMeta.network_isolated ? 'Isolated Net-NS Sandbox' : 'Isolated Sandbox'}
          </span>
          <div className="hidden sm:flex items-center gap-1">
            <span>Font:</span>
            {[12, 14, 16].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={cn(
                  'px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors',
                  fontSize === sz
                    ? 'bg-[#7A1C2E] text-[#FBF8F3]'
                    : 'hover:bg-[#EBE0D0] dark:hover:bg-[#211A1C]'
                )}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* RESIZABLE SPLIT WORKSPACE (EDITOR + TERMINAL/AI OUTPUT) */}
      <div
        ref={splitContainerRef}
        className={cn(
          'flex relative select-none',
          expanded ? 'h-[calc(100vh-14.5rem)] min-h-[600px]' : 'h-[680px]',
          splitDirection === 'vertical' ? 'flex-col' : 'flex-col md:flex-row'
        )}
      >
        {/* PANE 1: MONACO EDITOR */}
        <div
          style={
            splitDirection === 'vertical'
              ? { height: `${editorRatio}%` }
              : { width: `${editorRatio}%` }
          }
          className={cn(
            'min-h-[180px] min-w-[260px] relative select-text overflow-hidden',
            splitDirection === 'horizontal' && 'w-full md:h-full'
          )}
        >
          <Editor
            height="100%"
            language={activeLangMeta.monaco_language}
            value={currentCode}
            theme={theme === 'dark' ? 'btlt-dark' : 'btlt-sand'}
            beforeMount={configureMonacoInstance}
            onChange={(val) =>
              setCodeByLang((prev) => ({ ...prev, [activeLang]: val ?? '' }))
            }
            onMount={handleEditorMount}
            options={{
              fontSize,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              minimap: { enabled: expanded },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: activeLang === 'python' ? 4 : 2,
              wordWrap: 'on',
              suggestOnTriggerCharacters: true,
              quickSuggestions: { other: true, comments: false, strings: true },
              bracketPairColorization: { enabled: true },
              padding: { top: 12, bottom: 12 },
              smoothScrolling: true,
              cursorBlinking: 'smooth',
            }}
          />
        </div>

        {/* DRAGGABLE RESIZE HANDLE */}
        <div
          role="separator"
          aria-orientation={splitDirection === 'vertical' ? 'horizontal' : 'vertical'}
          onPointerDown={startResizing}
          title="Drag to resize editor and output panel"
          className={cn(
            'shrink-0 flex items-center justify-center bg-[#E4D8C6] dark:bg-[#261F21] hover:bg-[#7A1C2E]/60 transition-colors z-10',
            isDragging && 'bg-[#7A1C2E]',
            splitDirection === 'vertical'
              ? 'h-2.5 w-full cursor-row-resize'
              : 'h-2.5 md:h-full w-full md:w-2.5 cursor-row-resize md:cursor-col-resize'
          )}
        >
          {splitDirection === 'vertical' ? (
            <GripHorizontal className="w-4 h-4 text-[#6E6156] dark:text-[#9B8C7B]" />
          ) : (
            <GripVertical className="w-4 h-4 text-[#6E6156] dark:text-[#9B8C7B] hidden md:block" />
          )}
        </div>

        {/* PANE 2: OBSIDIAN BLACK TERMINAL OUTPUT, STDIN & AI CODE ASSISTANT */}
        <div
          style={
            splitDirection === 'vertical'
              ? { height: `${100 - editorRatio}%` }
              : { width: `${100 - editorRatio}%` }
          }
          className={cn(
            'flex-1 min-h-[160px] flex flex-col bg-[#0B090A] text-[#F5EFE6] select-text overflow-hidden',
            splitDirection === 'horizontal' && 'w-full md:h-full'
          )}
        >
          {/* Output Sub-tabs Header */}
          <div className="px-3 py-2 border-b border-[#251E20] bg-[#130E10] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setBottomTab('console')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200',
                  bottomTab === 'console'
                    ? 'bg-[#7A1C2E] text-[#FBF8F3] border border-[#94253B]'
                    : 'text-[#B5A48F] hover:text-[#F5EFE6]'
                )}
              >
                <Terminal className="w-3.5 h-3.5" />
                Console
                {hasRunError && <span className="w-1.5 h-1.5 rounded-full bg-[#E59AA9]" />}
              </button>

              <button
                type="button"
                onClick={() => setBottomTab('stdin')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200',
                  bottomTab === 'stdin'
                    ? 'bg-[#7A1C2E] text-[#FBF8F3] border border-[#94253B]'
                    : 'text-[#B5A48F] hover:text-[#F5EFE6]'
                )}
              >
                <Keyboard className="w-3.5 h-3.5" />
                Input (stdin)
                {currentStdin.trim() && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F5EFE6]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setBottomTab('ai')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200',
                  bottomTab === 'ai'
                    ? 'bg-[#7A1C2E] text-[#FBF8F3] border border-[#94253B]'
                    : 'text-[#B5A48F] hover:text-[#F5EFE6]'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Code Assistant
              </button>
            </div>

            {/* Execution telemetry + actions */}
            <div className="flex items-center gap-2 text-[11px]">
              {bottomTab === 'console' && currentRun && (
                <>
                  <Badge
                    variant={
                      currentRun.status === 'success'
                        ? 'success'
                        : currentRun.status === 'timeout'
                        ? 'warning'
                        : 'danger'
                    }
                    className="text-[10px]"
                  >
                    {currentRun.status === 'success' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertCircle className="w-3 h-3" />
                    )}
                    {currentRun.status === 'success'
                      ? `Exit ${currentRun.exitCode ?? 0}`
                      : currentRun.status.replace('_', ' ')}
                  </Badge>
                  <span className="text-[#B5A48F] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {currentRun.executionTimeMs}ms
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyOutput}
                    className="p-1 rounded text-[#B5A48F] hover:text-[#F5EFE6] transition-colors"
                    title="Copy console output"
                  >
                    {copied ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#F5EFE6]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRunResultByLang((prev) => ({ ...prev, [activeLang]: null }))
                    }
                    className="p-1 rounded text-[#B5A48F] hover:text-[#E59AA9] transition-colors"
                    title="Clear terminal"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              {bottomTab === 'ai' && aiMeta && <AIModeBadge aiMeta={aiMeta} compact />}
            </div>
          </div>

          {/* PANEL BODY */}
          <div className="flex-1 overflow-y-auto p-3.5 font-mono text-xs">
            {/* TAB 1: TERMINAL OUTPUT */}
            {bottomTab === 'console' && (
              <>
                {running ? (
                  <div className="flex items-center gap-2 text-[#E59AA9] animate-pulse py-3">
                    <Terminal className="w-4 h-4" />
                    <span>
                      Executing {activeLangMeta.file_name} inside network-isolated sandbox...
                    </span>
                  </div>
                ) : !currentRun ? (
                  <div className="text-[#9B8C7B] py-4 space-y-1.5">
                    <p className="text-[#F5EFE6] font-semibold">
                      $ ready — press <span className="text-[#E59AA9]">Run Code</span> (or Ctrl+Enter)
                    </p>
                    <p className="text-[11px]">
                      Output, console logs, compiler diagnostics, and runtime traces appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 animate-fade-in">
                    <div className="text-[11px] text-[#9B8C7B] flex flex-wrap items-center gap-2">
                      <span>$ run {activeLangMeta.file_name}</span>
                      <span>·</span>
                      <span>{currentRun.sandboxEngine || 'isolated-sandbox'}</span>
                    </div>

                    {currentRun.stdout && (
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-[#D6C8B4] mb-1">
                          stdout
                        </p>
                        <pre className="whitespace-pre-wrap break-words text-[#F5EFE6] bg-[#161112] border border-[#2B2224] rounded-xl p-3 leading-relaxed">
                          {currentRun.stdout}
                        </pre>
                      </div>
                    )}

                    {(currentRun.compileOutput || currentRun.stderr) && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] uppercase tracking-wider text-[#E59AA9]">
                            {currentRun.status === 'compile_error'
                              ? 'compiler error'
                              : currentRun.status === 'timeout'
                              ? 'timeout'
                              : 'stderr / runtime error'}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleAiAssist('debug')}
                            className="font-sans px-2.5 py-1 rounded-lg bg-[#7A1C2E] border border-[#94253B] text-[#FBF8F3] hover:bg-[#94253B] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Bug className="w-3 h-3" /> Debug Error with AI
                          </button>
                        </div>
                        <pre className="whitespace-pre-wrap break-words text-[#F5DCE1] bg-[#290B12] border border-[#7A1C2E]/60 rounded-xl p-3 leading-relaxed">
                          {currentRun.stderr || currentRun.compileOutput}
                        </pre>
                      </div>
                    )}

                    {!currentRun.stdout && !currentRun.stderr && !currentRun.compileOutput && (
                      <p className="text-[#B5A48F] italic">
                        Program exited cleanly (code {currentRun.exitCode ?? 0}) with no output.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: STANDARD INPUT (STDIN) */}
            {bottomTab === 'stdin' && (
              <div className="font-sans space-y-2 h-full flex flex-col animate-fade-in">
                <p className="text-xs text-[#B5A48F]">
                  Provide lines passed to <code className="text-[#E59AA9]">stdin</code> when running interactive programs (<code className="text-[#F5EFE6]">input()</code>, <code className="text-[#F5EFE6]">std::cin</code>, <code className="text-[#F5EFE6]">Scanner</code>).
                </p>
                <textarea
                  value={currentStdin}
                  onChange={(e) =>
                    setStdinByLang((prev) => ({ ...prev, [activeLang]: e.target.value }))
                  }
                  placeholder="Enter sample stdin lines here (optional)..."
                  className="flex-1 min-h-[90px] w-full rounded-xl p-3 font-mono text-xs bg-[#161112] border border-[#2E2527] text-[#F5EFE6] placeholder:text-[#7A6D62] focus:outline-none focus:ring-2 focus:ring-[#94253B]/60 resize-none"
                />
              </div>
            )}

            {/* TAB 3: AI CODE EXPLANATION & DEBUGGING ASSISTANT */}
            {bottomTab === 'ai' && (
              <div className="font-sans space-y-3 animate-fade-in">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAiAssist(hasRunError ? 'debug' : 'explain', aiQuestion);
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder="Optional focus (e.g. 'Why is my filter mutating state?' or 'Explain lines 10-20')..."
                    className="flex-1 min-w-[200px] rounded-xl px-3 py-1.5 text-xs bg-[#161112] border border-[#2E2527] text-[#F5EFE6] placeholder:text-[#8A7B6A] focus:outline-none focus:ring-2 focus:ring-[#94253B]/60"
                  />
                  <Button type="submit" size="sm" loading={aiLoading}>
                    <Sparkles className="w-3.5 h-3.5" /> Analyze Code
                  </Button>
                </form>

                {aiLoading ? (
                  <div className="py-5 text-center text-xs text-[#E59AA9] animate-pulse">
                    Analyzing your {activeLangMeta.label} code & runtime context...
                  </div>
                ) : !aiResponse ? (
                  <div className="p-4 rounded-xl bg-[#161112] border border-[#2B2224] text-xs text-[#DFD3C0] space-y-2">
                    <p className="font-semibold text-[#FBF8F3]">
                      AI Code Explanation & Debugging Ready
                    </p>
                    <p className="text-[#B5A48F]">
                      Click <strong className="text-[#E59AA9]">Explain</strong> for a line-by-line walkthrough,{' '}
                      <strong className="text-[#F5EFE6]">Debug</strong> to diagnose errors with progressive Socratic hints, or{' '}
                      <strong className="text-[#F0B4C0]">Review</strong> for clean architecture suggestions.
                    </p>
                  </div>
                ) : (
                  <div className="animate-fade-up p-3.5 rounded-xl bg-[#161112] border border-[#7A1C2E]/45 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="danger" className="uppercase text-[10px]">
                        {aiResponse.action || aiResponse.detectedIntent}
                      </Badge>
                      {(aiResponse.conceptTags || []).map((tag) => (
                        <Badge key={tag} className="text-[10px] bg-[#241B1D] border-[#3A2B2E] text-[#E5D9C7]">
                          {tag}
                        </Badge>
                      ))}
                    </div>

                    <div className="space-y-1">{renderAssistantMarkdown(aiResponse.content)}</div>

                    {aiResponse.progressiveHints?.length > 0 && (
                      <div className="pt-2 border-t border-[#2B2224] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#E59AA9] flex items-center gap-1">
                            <Lightbulb className="w-3.5 h-3.5" /> Progressive Hints ({hintsShown}/{aiResponse.progressiveHints.length})
                          </span>
                          {hintsShown < aiResponse.progressiveHints.length ? (
                            <button
                              type="button"
                              onClick={() =>
                                setHintsShown((n) => Math.min(aiResponse.progressiveHints.length, n + 1))
                              }
                              className="text-[11px] text-[#F0B4C0] hover:underline inline-flex items-center gap-0.5"
                            >
                              Reveal Hint #{hintsShown + 1} <ChevronDown className="w-3 h-3" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setHintsShown(0)}
                              className="text-[11px] text-[#B5A48F] hover:text-[#F5EFE6] inline-flex items-center gap-0.5"
                            >
                              Hide <ChevronUp className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        {hintsShown > 0 && (
                          <div className="space-y-1.5">
                            {aiResponse.progressiveHints.slice(0, hintsShown).map((h, idx) => (
                              <div
                                key={idx}
                                className="animate-fade-up p-2 rounded-lg bg-[#7A1C2E]/20 border border-[#7A1C2E]/40 text-[11px] text-[#F5DCE1]"
                              >
                                <strong>Hint {idx + 1}:</strong> {h}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {aiResponse.recommendedResources?.length > 0 && (
                      <div className="pt-2 border-t border-[#2B2224] space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B5A48F]">
                          Verified Docs
                        </p>
                        {aiResponse.recommendedResources.map((r, idx) => (
                          <a
                            key={idx}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between text-[11px] text-[#E59AA9] hover:underline"
                          >
                            <span className="truncate">{r.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
