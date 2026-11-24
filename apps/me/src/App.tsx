import { Suspense, lazy } from 'react';
import { NotFoundPage } from './components/anime/NotFoundPage';
import { HomePage } from './pages/HomePage';

const ADMIN_PATH = (import.meta.env.VITE_ADMIN_PATH || '/manage-portal').replace(/\/+$/, '') || '/manage-portal';
const LazyManagePortal = lazy(() => import('./pages/ManagePortal'));

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

export default function App() {
  const currentPath = normalizePath(window.location.pathname);

  if (currentPath === ADMIN_PATH) {
    return (
      <Suspense
        fallback={
          <div className="font-mono-tech flex min-h-screen items-center justify-center text-xs text-slate-500">
            LOADING CONSOLE MODULE...
          </div>
        }
      >
        <LazyManagePortal />
      </Suspense>
    );
  }

  if (currentPath !== '/') {
    return <NotFoundPage />;
  }

  return <HomePage />;
}
