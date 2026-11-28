import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, PlayCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login({ email: email.trim(), password });
      navigate(user.onboardingCompleted ? '/dashboard' : '/onboarding');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setDemoLoading(true);
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Could not start demo session.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EFE6] dark:bg-[#0B090A] hero-mesh flex flex-col">
      <PublicNavbar />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md p-7 sm:p-8 animate-fade-up border-[#7A1C2E]/25">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-[#110E0E] dark:text-[#F5EFE6]">
              Welcome back to Mentora
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Build This to Learn That — resume your projects, quizzes, and adaptive roadmap.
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
                  placeholder="Enter your password"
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
            </div>

            <Button type="submit" loading={loading} className="w-full">
              Log In <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
            <div className="h-px flex-1 bg-[#E4D8C6] dark:bg-[#2A2224]" />
            <span>or explore immediately</span>
            <div className="h-px flex-1 bg-[#E4D8C6] dark:bg-[#2A2224]" />
          </div>

          <Button
            variant="outline"
            onClick={handleDemo}
            loading={demoLoading}
            className="w-full"
          >
            <PlayCircle className="w-4 h-4 text-[#7A1C2E] dark:text-[#EE9EB0]" />
            Sign in with Explorer Demo Account
          </Button>

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            New to Mentora?{' '}
            <Link to="/register" className="text-[#7A1C2E] dark:text-[#EE9EB0] font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
