import { Component, type ReactNode } from 'react';

/** Lỗi WebGL / tải chunk 3D thất bại -> im lặng giữ ảnh fallback tĩnh, không làm hỏng trang. */
export class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
