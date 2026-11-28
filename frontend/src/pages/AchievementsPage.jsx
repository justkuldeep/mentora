import React, { useEffect, useState } from 'react';
import {
  Trophy,
  Flame,
  Award,
  Medal,
  CheckCircle2,
  Lock,
  Sparkles,
  Download,
  Printer,
  X,
  Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { LoadingScreen } from '../components/ui/Feedback';
import { cn } from '../lib/utils';

export function AchievementsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCert, setActiveCert] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .getGamificationOverview()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const downloadCertificateSvg = (cert) => {
    const issued = new Date(cert.issuedAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const skillsLine = (cert.skills || []).slice(0, 6).join('  •  ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="760" viewBox="0 0 1100 760">
  <rect width="1100" height="760" fill="#F5EFE6"/>
  <rect x="28" y="28" width="1044" height="704" rx="20" fill="#FBF8F3" stroke="#7A1C2E" stroke-width="5"/>
  <rect x="44" y="44" width="1012" height="672" rx="14" fill="none" stroke="#110E0E" stroke-width="1.5" stroke-dasharray="6 4"/>
  <rect x="44" y="44" width="1012" height="106" rx="12" fill="#110E0E"/>
  <text x="550" y="96" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="bold" fill="#F5EFE6">MENTORA</text>
  <text x="550" y="126" text-anchor="middle" font-family="sans-serif" font-size="13" letter-spacing="4" fill="#EE9EB0">BUILD THIS TO LEARN THAT · CERTIFICATE OF MASTERY</text>
  <text x="550" y="230" text-anchor="middle" font-family="sans-serif" font-size="16" letter-spacing="3" fill="#7A1C2E">PROUDLY PRESENTED TO</text>
  <text x="550" y="300" text-anchor="middle" font-family="Georgia, serif" font-size="48" font-weight="bold" fill="#110E0E">${cert.recipientName}</text>
  <line x1="280" y1="322" x2="820" y2="322" stroke="#7A1C2E" stroke-width="2"/>
  <text x="550" y="374" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#3A322D">for demonstrating hands-on engineering mastery by building</text>
  <text x="550" y="432" text-anchor="middle" font-family="Georgia, serif" font-size="32" font-weight="bold" fill="#7A1C2E">${cert.title}</text>
  <text x="550" y="476" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#4A403A">${cert.subtitle}</text>
  <text x="550" y="544" text-anchor="middle" font-family="monospace" font-size="14" fill="#110E0E">${skillsLine}</text>
  <text x="110" y="654" font-family="sans-serif" font-size="13" fill="#4A403A">ISSUED ON: ${issued}</text>
  <text x="990" y="654" text-anchor="end" font-family="monospace" font-size="13" fill="#7A1C2E">VERIFY ID: ${cert.certificateId}</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cert.certificateId}-Mentora-Certificate.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <AppShell title="Achievements & Leaderboard">
        <LoadingScreen label="Loading XP, badges, community rankings & certificates..." />
      </AppShell>
    );
  }

  const { levelInfo, streak, summary, badges = [], leaderboard = [], certificates = [] } = data || {};

  return (
    <AppShell
      title="Gamification, Leaderboard & Certificates"
      subtitle="Earn XP, maintain streaks, unlock Mentora badges, and claim verifiable project certificates"
    >
      <div className="space-y-6">
        {/* Level & XP Hero */}
        <Card className="p-6 bg-[#110E0E] text-[#F5EFE6] border-[#7A1C2E]/45 animate-fade-up">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="danger">Level {levelInfo?.level || 1}</Badge>
                <span className="text-xs font-bold uppercase tracking-widest text-[#EE9EB0]">
                  {levelInfo?.rankTitle || 'Apprentice Builder'}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold font-display">
                {levelInfo?.xp || 0} Total XP
              </h2>
              <div className="max-w-md space-y-1.5">
                <div className="flex justify-between text-xs text-[#DFD3C0]">
                  <span>Progress to Level {(levelInfo?.level || 1) + 1}</span>
                  <span>
                    {levelInfo?.xp || 0} / {levelInfo?.nextLevelXp || 250} XP
                  </span>
                </div>
                <ProgressBar value={levelInfo?.progressPct || 0} size="md" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
              <div className="p-3 rounded-xl bg-[#1A1416] border border-[#2F2528] text-center">
                <Flame className="w-4 h-4 text-[#EE9EB0] mx-auto mb-1" />
                <div className="text-lg font-extrabold">{streak?.current || 0}d</div>
                <div className="text-[10px] uppercase tracking-wider text-[#B5A48F]">Streak</div>
              </div>
              <div className="p-3 rounded-xl bg-[#1A1416] border border-[#2F2528] text-center">
                <Trophy className="w-4 h-4 text-[#EE9EB0] mx-auto mb-1" />
                <div className="text-lg font-extrabold">#{summary?.leaderboardRank || 1}</div>
                <div className="text-[10px] uppercase tracking-wider text-[#B5A48F]">Cohort Rank</div>
              </div>
              <div className="p-3 rounded-xl bg-[#1A1416] border border-[#2F2528] text-center">
                <Award className="w-4 h-4 text-[#EE9EB0] mx-auto mb-1" />
                <div className="text-lg font-extrabold">
                  {summary?.badgesEarned || 0}/{summary?.totalBadges || 0}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#B5A48F]">Badges</div>
              </div>
              <div className="p-3 rounded-xl bg-[#1A1416] border border-[#2F2528] text-center">
                <Clock className="w-4 h-4 text-[#EE9EB0] mx-auto mb-1" />
                <div className="text-lg font-extrabold">
                  {Math.round(((streak?.totalStudyMinutes || 0) / 60) * 10) / 10}h
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#B5A48F]">Build Time</div>
              </div>
            </div>
          </div>
        </Card>

        {/* Verifiable Mentora Certificates */}
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                <Medal className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                Mentora Completion Certificates ({certificates.length})
              </h3>
              <p className="text-xs text-slate-500">
                Earned automatically whenever you finish an end-to-end project or full roadmap.
              </p>
            </div>
          </div>

          {certificates.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-[#D5C6AE] dark:border-[#32292B] text-center text-xs text-slate-500">
              Complete all milestones in your first project to unlock your first verifiable Mentora Certificate!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {certificates.map((cert) => (
                <div
                  key={cert.certificateId}
                  className="p-5 rounded-2xl bg-[#F5EFE6] dark:bg-[#191415] border-2 border-[#7A1C2E]/35 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-all"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="primary" className="uppercase">
                        {cert.type} Certificate
                      </Badge>
                      <span className="text-[11px] font-mono text-slate-500">
                        {cert.certificateId}
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
                      {cert.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{cert.subtitle}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(cert.skills || []).slice(0, 4).map((s) => (
                        <Badge key={s}>{s}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => setActiveCert(cert)}>
                      <Sparkles className="w-3.5 h-3.5" /> View Certificate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadCertificateSvg(cert)}
                    >
                      <Download className="w-3.5 h-3.5" /> Download SVG
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Badges + Leaderboard Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Achievement Badges */}
          <Card className="xl:col-span-7 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
              <Award className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
              Achievement Badges
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {badges.map((b) => (
                <div
                  key={b.code}
                  className={cn(
                    'p-4 rounded-xl border transition-all',
                    b.unlocked
                      ? 'bg-[#F5EFE6] dark:bg-[#1A1416] border-[#7A1C2E]/40 shadow-sm'
                      : 'bg-[#FBF8F3]/60 dark:bg-[#131011] border-[#E5D8C5] dark:border-[#261F21] opacity-65'
                  )}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className="text-xs font-extrabold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-1.5">
                      {b.unlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0] shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      {b.title}
                    </span>
                    <Badge variant={b.unlocked ? 'primary' : 'default'}>
                      {b.unlocked ? 'Unlocked' : 'Locked'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{b.description}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* Community Leaderboard */}
          <Card className="xl:col-span-5 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                <Trophy className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" />
                Builder Leaderboard
              </h3>
              <Badge variant="dark">Live XP</Badge>
            </div>
            <div className="space-y-2.5">
              {leaderboard.map((row) => (
                <div
                  key={row.id}
                  className={cn(
                    'p-3 rounded-xl border flex items-center justify-between gap-3 transition-all',
                    row.isCurrentUser
                      ? 'bg-[#7A1C2E] text-[#FBF8F3] border-[#5E1423] shadow-sm'
                      : 'bg-[#F5EFE6]/70 dark:bg-[#191415] border-[#DFD2BE] dark:border-[#2C2426]'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'w-7 h-7 rounded-lg font-mono font-extrabold text-xs flex items-center justify-center shrink-0',
                        row.isCurrentUser
                          ? 'bg-[#F5EFE6] text-[#7A1C2E]'
                          : row.rank <= 3
                          ? 'bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E]'
                          : 'bg-[#EBE0D0] dark:bg-[#241D1F] text-[#3A322D] dark:text-[#DFD3C0]'
                      )}
                    >
                      #{row.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {row.name} {row.isCurrentUser && '(You)'}
                      </p>
                      <p
                        className={cn(
                          'text-[11px] truncate',
                          row.isCurrentUser ? 'text-[#F5EFE6]/80' : 'text-slate-500'
                        )}
                      >
                        {row.primaryGoal} · {row.completedProjects} proj
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold">{row.xpPoints} XP</div>
                    <div
                      className={cn(
                        'text-[10px]',
                        row.isCurrentUser ? 'text-[#F5EFE6]/85' : 'text-[#7A1C2E] dark:text-[#EE9EB0]'
                      )}
                    >
                      {row.streakDays}d streak
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Certificate Preview Modal */}
      {activeCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B090A]/75 backdrop-blur-sm animate-fade-in">
          <div className="max-w-2xl w-full rounded-3xl bg-[#F5EFE6] text-[#110E0E] border-4 border-[#7A1C2E] shadow-2xl overflow-hidden animate-scale-in">
            <div className="bg-[#110E0E] text-[#F5EFE6] px-6 py-5 flex items-center justify-between">
              <div>
                <div className="font-display font-extrabold text-xl tracking-tight">Mentora</div>
                <div className="text-[10px] tracking-[0.2em] uppercase text-[#EE9EB0] font-bold">
                  Build This to Learn That · Certificate of Mastery
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCert(null)}
                className="p-2 rounded-lg text-[#DFD3C0] hover:bg-[#241D1F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-8 text-center space-y-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7A1C2E]">
                Proudly Awarded To
              </p>
              <h3 className="text-3xl font-extrabold font-display text-[#110E0E]">
                {activeCert.recipientName}
              </h3>
              <p className="text-sm text-[#4A403A]">
                for demonstrating practical engineering mastery by building
              </p>
              <div className="py-2 px-4 rounded-xl bg-[#FBF8F3] border border-[#DFD2BE] inline-block">
                <div className="text-xl font-extrabold text-[#7A1C2E]">{activeCert.title}</div>
                <div className="text-xs text-[#4A403A] mt-0.5">{activeCert.subtitle}</div>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 pt-2">
                {(activeCert.skills || []).map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-lg bg-[#EFE5D6] text-[11px] font-bold text-[#110E0E]"
                  >
                    {s}
                  </span>
                ))}
              </div>
              <div className="pt-4 border-t border-[#DFD2BE] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A403A]">
                <span>
                  Issued: {new Date(activeCert.issuedAt).toLocaleDateString()}
                </span>
                <span className="font-mono font-bold text-[#7A1C2E]">
                  ID: {activeCert.certificateId}
                </span>
              </div>
              <div className="flex justify-center gap-2 pt-2">
                <Button onClick={() => downloadCertificateSvg(activeCert)}>
                  <Download className="w-4 h-4" /> Download SVG
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" /> Print
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
