import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { POPULAR_SKILLS, cn } from '../../lib/utils';

export function SkillTagPicker({
  value,
  selected,
  onChange,
  placeholder = 'Add a technology or skill (e.g. HTML, Python)...',
}) {
  const skills = Array.isArray(value) ? value : Array.isArray(selected) ? selected : [];
  const [input, setInput] = useState('');

  const addSkill = (raw) => {
    const clean = raw.trim();
    if (!clean) return;
    const exists = skills.some((s) => s.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      onChange([...skills, clean]);
    }
    setInput('');
  };

  const removeSkill = (skill) => {
    onChange(skills.filter((s) => s !== skill));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill(input);
    }
  };

  const suggestions = POPULAR_SKILLS.filter(
    (s) =>
      !skills.some((v) => v.toLowerCase() === s.toLowerCase()) &&
      (!input.trim() || s.toLowerCase().includes(input.trim().toLowerCase()))
  ).slice(0, 12);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 rounded-xl px-3.5 py-2.5 text-sm bg-[#FBF8F3] dark:bg-[#171213] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
        />
        <button
          type="button"
          onClick={() => addSkill(input)}
          disabled={!input.trim()}
          className="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-[#7A1C2E]/14 text-[#7A1C2E] dark:text-[#EE9EB0] hover:bg-[#7A1C2E] hover:text-[#FBF8F3] disabled:opacity-40 transition-all duration-200 inline-flex items-center gap-1"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span
              key={skill}
              className="animate-scale-in inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#7A1C2E]/12 text-[#7A1C2E] dark:bg-[#94253B]/20 dark:text-[#F0B4C0] border border-[#7A1C2E]/30"
            >
              {skill}
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                className="hover:text-[#110E0E] dark:hover:text-[#FBF8F3] transition-colors"
                aria-label={`Remove ${skill}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div>
          <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Quick add
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => addSkill(item)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium border transition-all duration-200 hover:-translate-y-0.5',
                  'bg-[#F2E9DC] dark:bg-[#1D1819] border-[#DFD2BE] dark:border-[#32292B] text-[#3A322D] dark:text-[#DFD3C0] hover:border-[#7A1C2E]/50 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0]'
                )}
              >
                + {item}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
