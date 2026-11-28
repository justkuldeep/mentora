import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  BookOpen,
  Video,
  FileText,
  Compass,
  Bookmark,
  Search,
  Layers,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

const TYPE_META = {
  video: { label: 'YouTube / Video', icon: Video, color: 'text-[#7A1C2E] dark:text-[#EE9EB0]' },
  documentation: { label: 'Documentation', icon: BookOpen, color: 'text-[#5E1423] dark:text-[#E59AA9]' },
  official_guide: { label: 'Official Guide', icon: Compass, color: 'text-[#110E0E] dark:text-[#F5EFE6]' },
  tutorial: { label: 'Tutorial', icon: FileText, color: 'text-[#94253B] dark:text-[#F0B4C0]' },
  article: { label: 'Article', icon: FileText, color: 'text-[#3E3631] dark:text-[#DFD3C0]' },
};

export function ResourceList({ projectId, resources = [], onToggleBookmark }) {
  const [filterType, setFilterType] = useState('all');
  const [groupByStep, setGroupByStep] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [vectorResults, setVectorResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const displayed = vectorResults ?? resources;
  const filtered = displayed.filter((r) => {
    const type = r.resourceType || r.resource_type;
    return filterType === 'all' || type === filterType;
  });

  const groupedByStep = useMemo(() => {
    const map = new Map();
    for (const res of filtered) {
      const stepNum = res.stepNumber || res.step_number || 1;
      const stepTitle = res.stepTitle || res.step_title || `Learning Step ${stepNum}`;
      const key = `${stepNum}::${stepTitle}`;
      if (!map.has(key)) map.set(key, { stepNum, stepTitle, items: [] });
      map.get(key).items.push(res);
    }
    return [...map.values()].sort((a, b) => a.stepNum - b.stepNum);
  }, [filtered]);

  const handleVectorSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setVectorResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchProjectResources(projectId, searchQuery.trim());
      setVectorResults(res.resources || []);
    } catch {
      // keep existing
    } finally {
      setSearching(false);
    }
  };

  const renderCard = (res, idx) => {
    const typeKey = res.resourceType || res.resource_type || 'documentation';
    const meta = TYPE_META[typeKey] || TYPE_META.documentation;
    const Icon = meta.icon;
    const tags = res.topicTags || res.topic_tags || [];
    const score = res.relevanceScore ?? res.relevance_score;
    const stepNum = res.stepNumber || res.step_number;

    return (
      <div
        key={res._id || `${res.url}-${idx}`}
        className="p-4 rounded-xl bg-[#FBF8F3] dark:bg-[#161213] border border-[#DFD2BE] dark:border-[#2C2426] hover:border-[#7A1C2E]/50 hover:-translate-y-0.5 hover:shadow-soft transition-all duration-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
      >
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Icon className={cn('w-4 h-4 shrink-0', meta.color)} />
            <a
              href={res.url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6] hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>{res.title}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
            </a>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {res.description}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {stepNum && <Badge variant="dark">Step {stepNum}</Badge>}
            <Badge variant="primary">{meta.label}</Badge>
            <Badge>{res.provider}</Badge>
            {res.difficulty && <Badge className="capitalize">{res.difficulty}</Badge>}
            {score && (
              <span className="text-[11px] font-mono text-slate-500 ml-1">
                {Math.round(score * 100)}% match
              </span>
            )}
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {tags.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="text-[10px] px-2 py-0.5 rounded bg-[#EFE5D6] dark:bg-[#221B1D] text-[#4A403A] dark:text-[#CFC0AA]"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
          {res._id && onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(res)}
              className={cn(
                'p-2 rounded-lg border transition-colors',
                res.bookmarked
                  ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423]'
                  : 'border-[#DFD2BE] dark:border-[#2E2527] text-slate-500 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0]'
              )}
              title={res.bookmarked ? 'Remove bookmark' : 'Bookmark resource'}
            >
              <Bookmark className="w-4 h-4" />
            </button>
          )}
          <a
            href={res.url}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-[#7A1C2E] dark:text-[#EE9EB0] hover:underline inline-flex items-center gap-1"
          >
            Open <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Semantic Vector Search bar */}
      <form onSubmit={handleVectorSearch} className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!e.target.value.trim()) setVectorResults(null);
            }}
            placeholder="Search curated YouTube videos, official docs & tutorials (e.g. 'React hooks', 'REST API')..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#FBF8F3] dark:bg-[#171213] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
          />
        </div>
        <Button type="submit" size="sm" loading={searching}>
          Semantic Search
        </Button>
        {vectorResults && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchQuery('');
              setVectorResults(null);
            }}
          >
            Reset
          </Button>
        )}
      </form>

      {/* Filter tabs + Step grouping toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'video', 'documentation', 'official_guide', 'tutorial', 'article'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setFilterType(type)}
              className={cn(
                'px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200',
                filterType === type
                  ? 'bg-[#7A1C2E] text-[#FBF8F3] shadow-sm'
                  : 'bg-[#EBE0D0]/80 dark:bg-[#1D1819] text-[#3A322D] dark:text-[#D6C8B4] hover:bg-[#DFD2BE] dark:hover:bg-[#2A2224]'
              )}
            >
              {type === 'all' ? 'All Resources' : TYPE_META[type]?.label || type}
            </button>
          ))}
        </div>

        {!vectorResults && (
          <button
            type="button"
            onClick={() => setGroupByStep((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#DDD0BC] dark:border-[#32292B] bg-[#FBF8F3] dark:bg-[#171213] text-[#110E0E] dark:text-[#F5EFE6] hover:border-[#7A1C2E]/50 transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            {groupByStep ? 'Grouped by Step' : 'Flat List'}
          </button>
        )}
      </div>

      {vectorResults && (
        <p className="text-xs text-[#7A1C2E] dark:text-[#EE9EB0] font-medium">
          Showing semantic vector matches for "{searchQuery}" (Mentora curated links)
        </p>
      )}

      {/* Resource list */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500 glass-card">
          No resources match this filter. Try switching to "All Resources" or run a semantic search.
        </div>
      ) : groupByStep && !vectorResults ? (
        <div className="space-y-5">
          {groupedByStep.map((group) => (
            <div key={`${group.stepNum}-${group.stepTitle}`} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E]">
                  Step {group.stepNum}
                </span>
                <span className="text-xs font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                  {group.stepTitle}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {group.items.map((res, idx) => renderCard(res, idx))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((res, idx) => renderCard(res, idx))}
        </div>
      )}
    </div>
  );
}
