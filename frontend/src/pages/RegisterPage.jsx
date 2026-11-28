import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordStrong = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      navigate('/onboarding');
    } catch (err) {
      setError(err.message || 'Could not create your account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EFE6] dark:bg-[#0B090A] hero-mesh flex flex-col">
      <PublicNavbar />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md p-7 sm:p-8 animate-fade-up border-[#7A1C2E]/25">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              Join Mentora &amp; start building
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Build This to Learn That — assess your knowledge and generate a personalized AI project roadmap.
            </p>
          </div>

          {error && (
            <div className="animate-scale-in mb-5 p-3.5 rounded-xl bg-[#7A1C2E]/12 border border-[#7A1C2E]/35 text-xs text-[#7A1C2E] dark:text-[#F09EB0] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2A2422] dark:text-[#DFD3C0] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm bg-[#F5EFE6]/70 dark:bg-[#181314] border border-[#DDD0BC] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/45 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] transition-colors"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password.length > 0 && (
                <p
                  className={`mt-1.5 text-[11px] flex items-center gap-1 ${
                    passwordStrong
                      ? 'text-[#110E0E] dark:text-[#F5EFE6] font-semibold'
                      : 'text-[#7A1C2E] dark:text-[#EE9EB0]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {passwordStrong
                    ? 'Strong password'
                    : 'Tip: use 8+ characters with letters and numbers'}
                </p>
              )}
            </div>

            <Button type="submit" loading={loading} className="w-full">
              Create Account & Personalize Roadmap <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-[#7A1C2E] dark:text-[#EE9EB0] font-semibold hover:underline">
              Log in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
