import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Me App ErrorBoundary caught error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f4f8fc] px-5 text-center">
          <div className="max-w-md rounded-3xl border border-sky-100 bg-white p-8 shadow-lg">
            <p className="font-mono-tech text-xs font-bold tracking-widest text-sky-600">
              RECOVERY MODE
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">页面渲染遇到了一点小波动</h1>
            <p className="mt-2 text-sm text-slate-600">
              请点击下方按钮重新加载当前个人档案页。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-full bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-600"
            >
              重新加载页面
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
