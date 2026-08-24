export type Route = 'today' | 'tracker' | 'analytics' | 'goals' | 'settings'

export const NAV: Array<{ id: Route; label: string; icon: string }> = [
  { id: 'today', label: 'Today', icon: '☀️' },
  { id: 'tracker', label: 'Tracker', icon: '🗓️' },
  { id: 'analytics', label: 'Analytics', icon: '📊' },
  { id: 'goals', label: 'Goals', icon: '🎯' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
]
