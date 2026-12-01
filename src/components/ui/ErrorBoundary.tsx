import React from 'react';
import {ErrorState} from '@/src/components/ui/ErrorState';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  handleReset = () => {
    this.setState({hasError: false});
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-12">
          <ErrorState onRetry={this.handleReset} showHomeLink={false} />
        </div>
      );
    }
    return this.props.children;
  }
}
