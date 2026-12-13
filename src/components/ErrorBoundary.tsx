import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

/** Full-screen error screen for crashes that React cannot recover from alone. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App crashed", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const en = (typeof document !== "undefined" && document.documentElement.lang) === "en";
    return (
      <div className="page-shell error-shell" role="alert">
        <div className="error-screen">
          <div className="error-symbol" aria-hidden="true">
            <span>!</span>
          </div>
          <span className="error-eyebrow">{en ? "SOMETHING WENT WRONG" : "오류가 발생했어요"}</span>
          <h1>{en ? "The study screen stopped." : "학습 화면을 불러오지 못했어요."}</h1>
          <p>
            {en
              ? "Your saved records are safe. Reload the page to start again from the last saved point."
              : "저장된 학습 기록은 그대로예요. 새로고침하면 마지막 저장 지점부터 다시 시작할 수 있어요."}
          </p>
          <div className="error-detail">
            <b>{en ? "Details" : "오류 내용"}</b>
            <code>{error.message || (en ? "Unknown error" : "알 수 없는 오류")}</code>
          </div>
          <div className="error-actions">
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              {en ? "Reload page" : "새로고침"}
            </button>
            <button type="button" className="secondary-button" onClick={() => this.setState({ error: null })}>
              {en ? "Try again without reload" : "새로고침 없이 다시 시도"}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
