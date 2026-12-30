import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected rendering error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('SpliceSense-3X ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060d18] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0f1e35] border border-slate-700/60 rounded-xl p-6 space-y-4">
            <h1 className="text-2xl font-display font-bold tracking-wide text-orange-400">
              Display Recovery Required
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              SpliceSense-3X encountered an unexpected client error. You can reload the view to continue monitoring.
            </p>
            <p className="text-xs font-mono text-slate-400 bg-[#060d18] p-3 rounded border border-slate-800 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
            >
              Reload Platform
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
