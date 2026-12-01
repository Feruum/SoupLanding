import { Component } from 'react'
import type { ReactNode } from 'react'

export class LazySectionBoundary extends Component<
  { children: ReactNode; label: string },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="state-panel lazy-section-error" role="alert" lang="en">
        <h2>Could not load {this.props.label}</h2>
        <button
          type="button"
          className="button secondary"
          onClick={() => location.reload()}
        >
          Reload page
        </button>
      </div>
    )
  }
}
