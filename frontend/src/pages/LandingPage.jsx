import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Sparkles,
  Layers,
  Bot,
  TrendingUp,
  CheckCircle2,
  Code2,
  Compass,
  Hammer,
  Rocket,
  PlayCircle,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

const EXAMPLE_ROADMAPS = {
  fullstack: {
    label: 'Full Stack Web Dev',
    existing: ['HTML', 'CSS', 'JavaScript'],
    levels: [
      {
        level: 'LEVEL 1 — FOUNDATIONS',
        projects: [
          { title: 'Personal Portfolio Website', diff: 'Beginner', tech: ['HTML5', 'CSS Grid', 'JS'] },
          { title: 'Interactive To-Do Application', diff: 'Beginner', tech: ['DOM', 'State', 'localStorage'] },
        ],
      },
      {
        level: 'LEVEL 2 — FRONTEND DEVELOPMENT',
        projects: [
          { title: 'Weather Dashboard', diff: 'Beginner', tech: ['React', 'Fetch API', 'Tailwind'] },
          { title: 'Expense Tracker', diff: 'Intermediate', tech: ['React', 'useReducer', 'Recharts'] },
        ],
      },
      {
        level: 'LEVEL 3 — BACKEND DEVELOPMENT',
        projects: [
          { title: 'REST API Application', diff: 'Intermediate', tech: ['Node.js', 'Express', 'MongoDB'] },
          { title: 'Authentication System', diff: 'Intermediate', tech: ['JWT', 'bcryptjs', 'RBAC'] },
        ],
      },
      {
        level: 'LEVEL 4 — FULL STACK DEVELOPMENT',
        projects: [
          { title: 'Blog Management Platform', diff: 'Intermediate', tech: ['React', 'Express', 'MongoDB'] },
          { title: 'E-Commerce Application', diff: 'Advanced', tech: ['Full Stack', 'Cart', 'Admin'] },
        ],
      },
      {
        level: 'LEVEL 5 — ADVANCED',
        projects: [
          { title: 'Real-Time Chat Application', diff: 'Advanced', tech: ['Socket.IO', 'Redis', 'JWT'] },
          { title: 'Scalable Full-Stack SaaS', diff: 'Expert', tech: ['Multi-Tenant', 'Docker', 'CI/CD'] },
        ],
      },
    ],
  },
  ai: {
    label: 'AI & LLM Engineering',
    existing: ['Python', 'Basic SQL'],
    levels: [
      {
        level: 'LEVEL 1 — PYTHON & DATA',
        projects: [{ title: 'Automated Dataset Explorer CLI', diff: 'Beginner', tech: ['Python', 'pandas', 'Pydantic'] }],
      },
      {
        level: 'LEVEL 2 — ML & VECTOR SEARCH',
        projects: [
          { title: 'Customer Churn Predictor API', diff: 'Beginner', tech: ['scikit-learn', 'FastAPI'] },
          { title: 'Semantic Vector Search Engine', diff: 'Intermediate', tech: ['Embeddings', 'NumPy', 'Cosine'] },
        ],
      },
      {
        level: 'LEVEL 3 — RAG SYSTEMS',
        projects: [{ title: 'Document RAG Knowledge Assistant', diff: 'Intermediate', tech: ['LangChain', 'FastAPI', 'React'] }],
      },
      {
        level: 'LEVEL 4 — AGENTIC WORKFLOWS',
        projects: [{ title: 'Stateful Multi-Agent LangGraph', diff: 'Advanced', tech: ['LangGraph', 'Pydantic', 'Tools'] }],
      },
      {
        level: 'LEVEL 5 — PRODUCTION AI',
        projects: [{ title: 'AI Evaluation & Guardrails Platform', diff: 'Expert', tech: ['Evals', 'Observability', 'Docker'] }],
      },
    ],
  },
  devops: {
    label: 'DevOps & Cloud',
    existing: ['Git', 'Basic Terminal'],
    levels: [
      {
        level: 'LEVEL 1 — LINUX & AUTOMATION',
        projects: [{ title: 'Server Health & Log Diagnostics CLI', diff: 'Beginner', tech: ['Bash', 'Linux', 'Python'] }],
      },
      {
        level: 'LEVEL 2 — CONTAINERIZATION',
        projects: [{ title: 'Containerized Multi-Tier Web Stack', diff: 'Beginner', tech: ['Docker', 'Compose', 'Nginx'] }],
      },
      {
        level: 'LEVEL 3 — CI/CD AUTOMATION',
        projects: [{ title: 'End-to-End CI/CD Release Pipeline', diff: 'Intermediate', tech: ['GitHub Actions', 'Scanning'] }],
      },
      {
        level: 'LEVEL 4 — INFRASTRUCTURE AS CODE',
        projects: [{ title: 'Modular Terraform Cloud VPC', diff: 'Advanced', tech: ['Terraform', 'IaC', 'IAM'] }],
      },
      {
        level: 'LEVEL 5 — KUBERNETES & SRE',
        projects: [{ title: 'K8s Auto-Scaling & Observability', diff: 'Expert', tech: ['Kubernetes', 'Prometheus', 'HPA'] }],
      },
    ],
  },
};

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Compass,
    title: 'Define Your Goal & Current Skills',
    description:
      'Tell us what you want to master, what you already know, and how much time you have each day.',
  },
  {
    step: '02',
    icon: Sparkles,
    title: 'AI Analyzes Gaps & Builds Your Roadmap',
    description:
      'Our LangGraph pipeline pinpoints missing prerequisites and designs a progressive 5-level project path.',
  },
  {
    step: '03',
    icon: Hammer,
    title: 'Build Inside the Project Workspace',
    description:
      'Follow concrete engineering milestones, check off tasks, and consult verified official documentation.',
  },
  {
    step: '04',
    icon: Bot,
    title: 'Debug & Level Up with an AI Mentor',
    description:
      'Get hint-first Socratic guidance, line-by-line code explanations, and adaptive next-step challenges.',
  },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Personalized Skill-Gap Analysis',
    description:
      'Never waste weeks re-watching basics you already know. Start at the exact project difficulty that stretches you.',
  },
  {
    icon: Layers,
    title: 'Progressive Dependency Roadmaps',
    description:
      'Projects unlock logically from foundations to production architectures—each build reinforces the next.',
  },
  {
    icon: Code2,
    title: 'Milestone-Driven Learning Workspace',
    description:
      'Every project breaks into clear implementation milestones with objectives, tasks, hints, and personal notes.',
  },
  {
    icon: Bot,
    title: 'Contextual Socratic AI Mentor',
    description:
      'Knows your exact project, active milestone, and completed work. Gives hints and explains WHY instead of dumping answers.',
  },
  {
    icon: BookOpen,
    title: 'Vector-Retrieved Verified Docs',
    description:
      'Semantic search surfaces real official documentation (MDN, React, Node, FastAPI, Docker)—never broken fake links.',
  },
  {
    icon: TrendingUp,
    title: 'Adaptive Progress Intelligence',
    description:
      'Track streaks, project-verified skills, and receive targeted 25-minute mini-drills when you need reinforcement.',
  },
];

export function LandingPage() {
  const { demoLogin, user } = useAuth();
  const navigate = useNavigate();
  const [selectedExample, setSelectedExample] = useState('fullstack');
  const [demoLoading, setDemoLoading] = useState(false);

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch {
      navigate('/register');
    } finally {
      setDemoLoading(false);
    }
  };

  const example = EXAMPLE_ROADMAPS[selectedExample];

  return (
    <div className="min-h-screen bg-[#F5EFE6] dark:bg-[#0B090A] hero-mesh transition-colors duration-300">
      <PublicNavbar />

      {/* HERO */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <Badge variant="primary" className="mb-5 px-3.5 py-1 text-xs animate-scale-in">
                <Sparkles className="w-3.5 h-3.5" />
                Mentora · A &ldquo;Build This to Learn That&rdquo; AI Learning Platform
              </Badge>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#110E0E] dark:text-[#F5EFE6] leading-[1.08]">
                Build something to{' '}
                <span className="gradient-text">learn something.</span>
              </h1>

              <p className="mt-6 text-base sm:text-lg text-[#4A403A] dark:text-[#D4C5B0] max-w-2xl mx-auto leading-relaxed">
                <strong>Mentora</strong> turns your learning goal and existing knowledge into an adaptive, progressive project roadmap—complete with diagnostic skill assessment, skip-known-topic concept lessons, curated YouTube &amp; docs, live sandbox coding challenges, quizzes, and a Socratic AI Learning Assistant.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
                {user ? (
                  <Link to="/dashboard">
                    <Button size="lg">
                      Go to Dashboard <ArrowRight className="w-4.5 h-4.5" />
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register">
                      <Button size="lg">
                        Generate My Project Roadmap <ArrowRight className="w-4.5 h-4.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={handleDemo}
                      loading={demoLoading}
                    >
                      <PlayCircle className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                      Explore Live Demo Workspace
                    </Button>
                  </>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#6E6156] dark:text-[#B5A48F]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Personalized to your current skills
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Hint-first AI Project Mentor
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Verified official documentation only
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* PHILOSOPHY CONTRAST */}
      <section className="py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card interactive-card p-6 border-[#DFD2BE] dark:border-[#2C2426]">
              <Badge variant="default" className="mb-3">Traditional Courses & Tutorials</Badge>
              <h3 className="text-lg font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-3">
                Passive Watching, Blank-Editor Paralysis
              </h3>
              <ul className="space-y-2.5 text-sm text-[#4A403A] dark:text-[#B5A48F]">
                <li>• Hours of videos explaining syntax you forget next week</li>
                <li>• Same rigid curriculum whether you know HTML or React</li>
                <li>• No clear bridge between theory and building from scratch</li>
                <li>• Copy-pasting boilerplate without understanding why</li>
              </ul>
            </div>

            <div className="rounded-2xl p-6 bg-[#110E0E] text-[#F5EFE6] border border-[#7A1C2E]/60 shadow-glow interactive-card">
              <Badge variant="danger" className="mb-3">Mentora · BUILD THIS TO LEARN THAT</Badge>
              <h3 className="text-lg font-bold text-[#FBF8F3] mb-3">
                Active Building, Progressive Mastery
              </h3>
              <ul className="space-y-2.5 text-sm text-[#E5D8C5]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E59AA9] shrink-0 mt-0.5" />
                  <span>AI analyzes your skill gaps and starts you at the right level</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E59AA9] shrink-0 mt-0.5" />
                  <span>Every concept is learned through a concrete milestone you ship</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E59AA9] shrink-0 mt-0.5" />
                  <span>Contextual mentor gives progressive hints & debug guidance</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E59AA9] shrink-0 mt-0.5" />
                  <span>You graduate with a verified portfolio of real applications</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <Badge variant="primary" className="mb-3">How It Works</Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              From Learning Goal to Shipped Portfolio in 4 Steps
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.08, duration: 0.45 }}
                  className="glass-card interactive-card p-6 relative group"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7A1C2E]/15 to-[#110E0E]/10 dark:from-[#94253B]/25 dark:to-[#F5EFE6]/8 border border-[#7A1C2E]/30 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                      <Icon className="w-5 h-5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                    </div>
                    <span className="font-display text-2xl font-extrabold text-[#DFD2BE] dark:text-[#2A2224]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#4A403A] dark:text-[#B5A48F] leading-relaxed">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* INTERACTIVE EXAMPLE ROADMAP */}
      <section id="example-roadmap" className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <Badge variant="primary" className="mb-3">Interactive Preview</Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              See How a Personalized Project Roadmap Progresses
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#4A403A] dark:text-[#B5A48F]">
              Switch tracks below to inspect how projects scale from Level 1 foundations to Level 5 production systems.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {Object.entries(EXAMPLE_ROADMAPS).map(([key, item]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedExample(key)}
                className={cn(
                  'px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 border',
                  selectedExample === key
                    ? 'gradient-btn border-transparent'
                    : 'bg-[#FBF8F3] dark:bg-[#161213] border-[#DFD2BE] dark:border-[#2C2426] text-[#3A322D] dark:text-[#D6C8B4] hover:border-[#7A1C2E]/50 hover:-translate-y-0.5'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div key={selectedExample} className="glass-card p-6 sm:p-8 border-[#7A1C2E]/25 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[#E5D8C5] dark:border-[#2A2224]">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#7A1C2E] dark:text-[#EE9EB0]">
                  Sample AI Roadmap
                </p>
                <h3 className="text-xl font-bold text-[#110E0E] dark:text-[#F5EFE6]">
                  {example.label}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Starting skills:</span>
                {example.existing.map((sk) => (
                  <Badge key={sk}>{sk}</Badge>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              {example.levels.map((lvl, idx) => (
                <div key={lvl.level} className="relative pl-6 border-l-2 border-[#7A1C2E]/35">
                  <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#7A1C2E] to-[#110E0E] dark:from-[#B5425A] dark:to-[#F5EFE6] absolute -left-[7px] top-1" />
                  <p className="text-xs font-bold tracking-wider text-[#7A1C2E] dark:text-[#EE9EB0] mb-2.5">
                    {lvl.level}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {lvl.projects.map((p) => (
                      <div
                        key={p.title}
                        className="p-4 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] hover:border-[#7A1C2E]/45 hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
                            {p.title}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {p.tech.map((t) => (
                              <span
                                key={t}
                                className="text-[11px] px-2 py-0.5 rounded bg-[#E6DAC8] dark:bg-[#261E20] text-[#3A322D] dark:text-[#DFD3C0]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                        <Badge variant={idx >= 3 ? 'success' : 'primary'}>{p.diff}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <Badge variant="primary" className="mb-3">Built for Builders</Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              Everything You Need to Learn by Building
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f, idx) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className={`glass-card interactive-card p-6 animate-fade-up stagger-${(idx % 6) + 1} group`}
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7A1C2E]/15 to-[#110E0E]/10 dark:from-[#94253B]/25 dark:to-[#F5EFE6]/10 border border-[#7A1C2E]/30 flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110">
                    <Icon className="w-5 h-5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                  </div>
                  <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] mb-2">
                    {f.title}
                  </h3>
                  <p className="text-sm text-[#4A403A] dark:text-[#B5A48F] leading-relaxed">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-[#110E0E] via-[#4A101D] to-[#7A1C2E] text-[#F5EFE6] text-center shadow-glow-lg border border-[#94253B]/40">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE6]/12 border border-[#F5EFE6]/20 text-xs font-semibold mb-4 text-[#F5EFE6]">
              <Rocket className="w-3.5 h-3.5 text-[#E59AA9]" /> Ready to ship your next skill?
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FBF8F3]">
              Don&apos;t just learn how things work.
              <br />
              Build them to understand how they work.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#E5D8C5] max-w-xl mx-auto">
              Create your free builder account in 20 seconds and receive your personalized AI project roadmap.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/register">
                <Button
                  size="lg"
                  className="bg-[#F5EFE6] text-[#110E0E] hover:bg-[#FBF8F3] shadow-lg"
                >
                  Create Free Account <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Button
                variant="outline"
                size="lg"
                onClick={handleDemo}
                loading={demoLoading}
                className="border-[#F5EFE6]/35 bg-[#F5EFE6]/10 text-[#FBF8F3] hover:bg-[#F5EFE6]/20"
              >
                Try Live Demo First
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#DFD2BE] dark:border-[#2A2224] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E6156] dark:text-[#9B8C7B]">
          <div className="flex items-center gap-2 font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
            <ShieldCheck className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            Mentora — BUILD THIS TO LEARN THAT · AI Project-Based Learning Platform
          </div>
          <p>12 Complete Modules · React · Express · MongoDB · FastAPI · LangGraph · Isolated Sandbox</p>
        </div>
      </footer>
    </div>
  );
}
