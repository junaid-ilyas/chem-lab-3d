import React from 'react';
import { ExperimentType } from '../types/lab';
import { ApparatusSchematic } from './ApparatusSchematic';

interface CanvasErrorBoundaryProps {
  experiment: ExperimentType;
  children: React.ReactNode;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class CanvasErrorBoundary extends React.Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  constructor(props: CanvasErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error: unknown): CanvasErrorBoundaryState {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'WebGL viewport failed to initialize or lost graphics context.';
    return {
      hasError: true,
      message,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[CanvasErrorBoundary] 3D viewport error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: CanvasErrorBoundaryProps): void {
    if (prevProps.experiment !== this.props.experiment && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="w-full h-full min-h-[360px] flex items-center justify-center p-6 bg-[#eae5d8] text-[#141416]"
      >
        <div className="w-full max-w-md rounded-xl bg-[#f5f2e9] border border-[#cdc7b5] shadow-sm p-6 flex flex-col items-center text-center gap-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#ded8c7] border border-[#cdc7b5] text-[11px] font-mono uppercase tracking-wider text-[#646055]">
            <span className="w-2 h-2 rounded-full bg-[#d94813]" aria-hidden="true" />
            3D Viewport Unavailable
          </div>

          <div className="w-full rounded-lg bg-[#eae5d8]/70 border border-[#cdc7b5] p-3">
            <ApparatusSchematic experiment={this.props.experiment} className="w-full h-40" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-semibold tracking-tight text-[#141416]">
              WebGL Rendering Interrupted
            </h2>
            <p className="text-xs font-mono text-[#646055] break-words leading-relaxed">
              {this.state.message}
            </p>
          </div>

          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#141416] text-[#f5f2e9] text-xs font-mono uppercase tracking-wider hover:bg-[#2a2a2e] active:scale-[0.99] transition cursor-pointer"
          >
            Retry 3D Viewport
          </button>
        </div>
      </div>
    );
  }
}
