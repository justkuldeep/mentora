import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const DIFFICULTY_STYLES = {
  beginner:
    'bg-[#EBE0D0]/90 text-[#1A1515] dark:bg-[#231D1E] dark:text-[#F5EFE6] border border-[#D4C3A8] dark:border-[#3A2F31]',
  intermediate:
    'bg-[#7A1C2E]/12 text-[#7A1C2E] dark:text-[#E59AA9] border border-[#7A1C2E]/25',
  advanced:
    'bg-[#7A1C2E]/20 text-[#5E1423] dark:text-[#F0B4C0] border border-[#7A1C2E]/40',
  expert:
    'bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E] border border-[#110E0E] dark:border-[#F5EFE6]',
};

export const STATUS_STYLES = {
  locked:
    'bg-[#EBE0D0]/70 text-[#6E6156] dark:bg-[#1E191A] dark:text-[#9B8C7B] border border-[#D8C9B2] dark:border-[#2E2726]',
  available:
    'bg-[#FBF8F3] text-[#110E0E] dark:bg-[#1D1819] dark:text-[#F5EFE6] border border-[#110E0E]/30 dark:border-[#F5EFE6]/25',
  in_progress:
    'bg-[#7A1C2E]/15 text-[#7A1C2E] dark:text-[#E69EAE] border border-[#7A1C2E]/35',
  completed:
    'bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E] border border-[#110E0E] dark:border-[#F5EFE6]',
};

export const STATUS_LABELS = {
  locked: 'Locked',
  available: 'Ready to Build',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export const POPULAR_SKILLS = [
  'HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Tailwind CSS', 'Node.js',
  'Express', 'MongoDB', 'PostgreSQL', 'SQL', 'Python', 'FastAPI', 'Git',
  'Docker', 'Kubernetes', 'Linux', 'REST APIs', 'GraphQL', 'Redis',
  'PyTorch', 'scikit-learn', 'pandas', 'LangChain', 'React Native', 'Flutter', 'Rust', 'Go',
];

export const SAMPLE_GOALS = [
  'Full Stack Web Development',
  'AI & LLM Engineering',
  'Backend Engineering & Distributed Systems',
  'Modern Frontend Engineering',
  'DevOps & Cloud Infrastructure',
  'Cross-Platform Mobile App Development',
  'Rust Systems Programming',
  'Cybersecurity & Web AppSec',
];
