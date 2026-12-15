import { Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui';

export function AppLayout() {
  const { user, logout } = useAuth();
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            ✓
          </span>
          TaskFlow <span className="brand-ai">AI</span>
        </div>
        <div className="topbar-user">
          <span className="avatar" aria-hidden>
            {initials}
          </span>
          <span className="topbar-name">{user.name}</span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
