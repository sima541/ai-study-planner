import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Logo } from './AuthLayout.jsx';

const linkClass = ({ isActive }) =>
  `px-4 py-1.5 rounded-lg text-sm font-medium transition ${
    isActive ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
  }`;

export const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initial = (user?.username || '?').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-slate-200 print:hidden">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Logo />

        <nav className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
          <NavLink to="/plan" className={linkClass}>
            My Plan
          </NavLink>
          <NavLink to="/syllabus" className={linkClass}>
            Syllabus
          </NavLink>
          <NavLink to="/profile" className={linkClass}>
            Profile
          </NavLink>
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-600 to-cyan-600 text-white text-sm font-semibold flex items-center justify-center">
              {initial}
            </div>
            <span className="text-sm text-slate-600">{user?.username}</span>
          </div>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;