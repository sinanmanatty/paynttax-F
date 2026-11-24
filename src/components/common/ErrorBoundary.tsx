import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" style={{ padding: "3rem 1rem", textAlign: "center", fontFamily: "sans-serif" }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Something went wrong</h1>
        <p style={{ margin: "0.75rem 0 1.25rem", color: "#555" }}>
          An unexpected error occurred. Your saved data is safe.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ padding: "0.5rem 1.25rem", borderRadius: 6, border: "1px solid #888", cursor: "pointer" }}
        >
          Reload page
        </button>
      </div>
    );
  }
}
