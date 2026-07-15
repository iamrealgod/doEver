import { Component, type PropsWithChildren } from "react";
export default class ErrorBoundary extends Component<PropsWithChildren> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        页面发生异常，<a href="/">返回首页</a>
      </main>
    ) : (
      this.props.children
    );
  }
}
