import React, { useEffect, useState } from 'react';
import {
  User,
  Layers,
  Sliders,
  Shield,
  Plus,
  Trash2,
  CheckCircle2,
  Cpu,
  Moon,
  Sun,
  Save,
  Award,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingScreen } from '../components/ui/Feedback';
import { AIModeBadge } from '../components/ui/AIModeBadge';

export function ProfileSettingsPage() {
  const { setUser, systemStatus, refreshSystemStatus } = useAuth();
  const { theme, setTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [currentLevel, setCurrentLevel] = useState('beginner');
  const [primaryGoal, setPrimaryGoal] = useState('');
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [learningStyle, setLearningStyle] = useState('hands_on');
  const [preferredPace, setPreferredPace] = useState('steady');
  const [hintFirstMentor, setHintFirstMentor] = useState(true);

  const [skills, setSkills] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillProf, setNewSkillProf] = useState('beginner');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    refreshSystemStatus();
    api
      .getProfile()
      .then((res) => {
        const u = res.user;
        setName(u.name || '');
        setEmail(u.email || '');
        setBio(u.bio || '');
        setCurrentLevel(u.currentLevel || 'beginner');
        setPrimaryGoal(u.primaryGoal || '');
        setHoursPerDay(u.learningPreferences?.availableHoursPerDay ?? 2);
        setLearningStyle(u.learningPreferences?.learningStyle || 'hands_on');
        setPreferredPace(u.learningPreferences?.preferredPace || 'steady');
        setHintFirstMentor(u.learningPreferences?.hintFirstMentor ?? true);
        setSkills(res.skills || []);
        setAchievements(res.achievements || []);
      })
      .catch((err) => setError(err.message || 'Could not load profile.'))
      .finally(() => setLoading(false));
  }, [refreshSystemStatus]);

  const notify = (msg) => {
    setError('');
    setMessage(msg);
    setTimeout(() => setMessage(''), 3500);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        bio,
        currentLevel,
        primaryGoal,
        learningPreferences: {
          availableHoursPerDay: Number(hoursPerDay),
          learningStyle,
          preferredPace,
          theme,
          hintFirstMentor,
        },
      });
      setUser(res.user);
      notify('Profile and learning preferences saved.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    try {
      const res = await api.addSkill({
        name: newSkillName.trim(),
        proficiency: newSkillProf,
      });
      setSkills((prev) => {
        const exists = prev.some((s) => s._id === res.skill._id);
        return exists
          ? prev.map((s) => (s._id === res.skill._id ? res.skill : s))
          : [res.skill, ...prev];
      });
      setNewSkillName('');
      notify(`Added "${res.skill.name}" to your skill profile.`);
    } catch (err) {
      setError(err.message || 'Could not add skill.');
    }
  };

  const handleDeleteSkill = async (skillId) => {
    try {
      await api.deleteSkill(skillId);
      setSkills((prev) => prev.filter((s) => s._id !== skillId));
    } catch (err) {
      setError(err.message || 'Could not delete skill.');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setSavingPassword(true);
    setError('');
    try {
      await api.updatePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Profile & Settings">
        <LoadingScreen label="Loading profile settings..." />
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Profile & Settings"
      subtitle="Manage your builder identity, skills, preferences, and AI service configuration"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {message && (
          <div className="animate-scale-in p-3.5 rounded-xl bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E] border border-[#7A1C2E]/40 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#E59AA9] dark:text-[#7A1C2E]" /> {message}
          </div>
        )}
        {error && (
          <div className="animate-scale-in p-3.5 rounded-xl bg-[#7A1C2E]/12 border border-[#7A1C2E]/35 text-xs font-semibold text-[#7A1C2E] dark:text-[#F09EB0]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Personal Info & Preferences */}
          <Card className="lg:col-span-7 p-6">
            <h2 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-5">
              <User className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Personal Info & Learning Preferences
            </h2>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    disabled
                    value={email}
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#EBE0D0]/70 dark:bg-[#1C1618] border border-[#DFD2BE] dark:border-[#2E2726] text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Bio / Focus Statement
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="What are you excited to build this year?"
                  className="w-full rounded-xl px-3.5 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Primary Learning Goal
                  </label>
                  <input
                    type="text"
                    value={primaryGoal}
                    onChange={(e) => setPrimaryGoal(e.target.value)}
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Current Experience Level
                  </label>
                  <select
                    value={currentLevel}
                    onChange={(e) => setCurrentLevel(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5D8C5] dark:border-[#2A2224]">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Hours / Day
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={hoursPerDay}
                    onChange={(e) => setHoursPerDay(Number(e.target.value))}
                    className="w-full rounded-xl px-3 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Learning Style
                  </label>
                  <select
                    value={learningStyle}
                    onChange={(e) => setLearningStyle(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                  >
                    <option value="hands_on">Hands-On</option>
                    <option value="balanced">Balanced</option>
                    <option value="concept_first">Concept First</option>
                    <option value="challenge_driven">Challenge Driven</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Pace
                  </label>
                  <select
                    value={preferredPace}
                    onChange={(e) => setPreferredPace(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="steady">Steady</option>
                    <option value="intensive">Intensive</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#2A2422] dark:text-[#DFD3C0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hintFirstMentor}
                    onChange={(e) => setHintFirstMentor(e.target.checked)}
                    className="rounded border-slate-400 accent-[#7A1C2E]"
                  />
                  Default AI Mentor to Socratic Hint-First Mode
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border transition-all ${
                      theme === 'light'
                        ? 'bg-[#7A1C2E] text-[#FBF8F3] border-transparent'
                        : 'border-[#DFD2BE] dark:border-[#2F2628] text-slate-500'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" /> Light Sand
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border transition-all ${
                      theme === 'dark'
                        ? 'bg-[#7A1C2E] text-[#FBF8F3] border-transparent'
                        : 'border-[#DFD2BE] dark:border-[#2F2628] text-slate-500'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" /> Obsidian Black
                  </button>
                </div>
              </div>

              <Button type="submit" loading={savingProfile}>
                <Save className="w-4 h-4" /> Save Changes
              </Button>
            </form>
          </Card>

          {/* Right Column: System AI Status + Security */}
          <div className="lg:col-span-5 space-y-6">
            {/* AI Engine & DB Status Transparency */}
            <Card className="p-6 space-y-3 border-[#7A1C2E]/25">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> AI Service & Storage Status
                </h3>
                <AIModeBadge systemStatus={systemStatus} compact />
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                <p>
                  <strong>AI Provider:</strong>{' '}
                  {systemStatus?.aiService?.provider || 'checking...'} (
                  {systemStatus?.aiService?.model || '—'})
                </p>
                <p>
                  <strong>Vector Resource Index:</strong>{' '}
                  {systemStatus?.aiService?.vector_index_size ?? '—'} verified official docs
                </p>
                <p>
                  <strong>Code Sandbox:</strong>{' '}
                  {systemStatus?.sandboxService?.status === 'ok'
                    ? `Online (${(systemStatus.sandboxService.languages || []).map((l) => l.label).join(', ')})${systemStatus.sandboxService.network_isolated ? ' · Network-Isolated' : ''}`
                    : 'Unavailable'}
                </p>
                <p>
                  <strong>Database:</strong>{' '}
                  {systemStatus?.database?.mode === 'external_mongodb'
                    ? 'External MongoDB Cluster'
                    : 'Embedded MongoDB 7.0 (Persisted Dev Mode)'}
                </p>
              </div>

              {systemStatus?.aiService?.mode_notice && (
                <p className="p-3 rounded-xl bg-[#7A1C2E]/10 border border-[#7A1C2E]/25 text-[11px] text-[#3B111A] dark:text-[#F5DCE1] leading-relaxed">
                  {systemStatus.aiService.mode_notice}
                </p>
              )}
            </Card>

            {/* Change Password */}
            <Card className="p-6">
              <h3 className="text-sm font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-4">
                <Shield className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Account Security
              </h3>
              <form onSubmit={handlePasswordChange} className="space-y-3">
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45"
                />
                <Button type="submit" variant="outline" size="sm" loading={savingPassword} className="w-full">
                  Update Password
                </Button>
              </form>
            </Card>
          </div>
        </div>

        {/* Skill Profile Management */}
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2">
                <Layers className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Skill Profile ({skills.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Skills you complete in projects are automatically promoted to Project-Verified
              </p>
            </div>
          </div>

          <form onSubmit={handleAddSkill} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add skill (e.g. TypeScript, Docker, FastAPI)..."
              className="flex-1 min-w-[200px] rounded-xl px-3.5 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
            />
            <select
              value={newSkillProf}
              onChange={(e) => setNewSkillProf(e.target.value)}
              className="rounded-xl px-3 py-2 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6]"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <Button type="submit" size="sm">
              <Plus className="w-4 h-4" /> Add Skill
            </Button>
          </form>

          {skills.length === 0 ? (
            <p className="text-xs text-slate-500">No skills added yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {skills.map((sk) => (
                <div
                  key={sk._id}
                  className="p-3.5 rounded-xl bg-[#F2E9DC]/75 dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] hover:border-[#7A1C2E]/40 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6] truncate">
                      {sk.name}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <Badge variant={sk.source === 'project_acquired' ? 'success' : 'default'}>
                        {sk.source === 'project_acquired' ? 'Project-Verified' : 'Self-Reported'}
                      </Badge>
                      <span className="text-[11px] capitalize text-slate-500">
                        {sk.proficiency}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSkill(sk._id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#7A1C2E] hover:bg-[#7A1C2E]/10 transition-colors"
                    aria-label={`Delete ${sk.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Achievements Showcase */}
        {achievements.length > 0 && (
          <Card className="p-6">
            <h2 className="text-base font-bold text-[#110E0E] dark:text-[#F5EFE6] flex items-center gap-2 mb-4">
              <Award className="w-4.5 h-4.5 text-[#7A1C2E] dark:text-[#EE9EB0]" /> Earned Achievements ({achievements.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {achievements.map((a) => (
                <Badge key={a._id} variant="primary" className="px-3 py-1">
                  {a.title} — {a.description}
                </Badge>
              ))}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
