import { useState } from 'react';

export const Logo = ({ light = false }) => (
  <div className="flex items-center gap-2.5">
    <div
      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
        light ? 'bg-white/20' : 'bg-gradient-to-br from-teal-600 to-cyan-600'
      }`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </div>
    <span className={`font-bold text-lg ${light ? 'text-white' : 'text-slate-800'}`}>
      Study Planner
    </span>
  </div>
);

export const PasswordInput = ({ value, onChange, ...props }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        required
        className="field pr-16"
        {...props}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-3 text-xs font-medium text-slate-500 hover:text-teal-700"
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
};

const FEATURES = [
  'AI reads your syllabus (PDF, DOCX or text)',
  'Day-by-day plan with revision and weekly tests',
  'Missed a day? The plan adjusts itself',
];

export const AuthLayout = ({ title, subtitle, children, footer }) => (
  <div className="min-h-screen grid lg:grid-cols-2">
    {/* Left: brand panel */}
    <div className="hidden lg:flex flex-col justify-between p-12 text-white bg-gradient-to-br from-teal-700 via-teal-600 to-cyan-600 relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10" />
      <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-white/10" />

      <div className="relative">
        <Logo light />
      </div>

      <div className="relative max-w-md">
        <h2 className="text-4xl font-extrabold leading-tight">
          Study smarter, not harder.
        </h2>
        <p className="mt-3 text-teal-50/90">
          Turn your syllabus and exam date into a realistic plan you can actually follow.
        </p>
        <ul className="mt-8 space-y-3">
          {FEATURES.map((f) => (
            <li key={f} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 w-5 h-5 shrink-0 rounded-full bg-white/20 flex items-center justify-center text-xs">
                ✓
              </span>
              {f}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-teal-50/70">AI-Powered Personalized Study Planner</p>
    </div>

    {/* Right: form */}
    <div className="flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="lg:hidden mb-8">
          <Logo />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-2 text-slate-500">{subtitle}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>}
      </div>
    </div>
  </div>
);

export default AuthLayout;