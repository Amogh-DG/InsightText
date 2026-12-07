import {
  ChartNoAxesCombined,
  Database,
  FileChartColumn,
  FlaskConical,
  Highlighter,
  ListChecks,
  Network,
  SlidersHorizontal,
  Tags,
  TrendingUp,
  Users,
  type LucideIcon
} from 'lucide-react'

const everyone = ['analyst', 'data_scientist', 'manager', 'reviewer', 'admin']

export type NavItem = { label: string; path: string; icon: LucideIcon; roles: string[]; admin?: boolean }

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: ChartNoAxesCombined, roles: everyone },
  { label: 'Datasets', path: '/datasets', icon: Database, roles: everyone },
  { label: 'Semantic analysis', path: '/analysis', icon: Highlighter, roles: ['analyst', 'data_scientist', 'admin'] },
  { label: 'Classify', path: '/classify', icon: Tags, roles: ['analyst', 'data_scientist', 'admin'] },
  { label: 'Models', path: '/models', icon: FlaskConical, roles: everyone },
  { label: 'Predict', path: '/predict', icon: TrendingUp, roles: ['analyst', 'data_scientist', 'manager', 'admin'] },
  { label: 'Review', path: '/review', icon: ListChecks, roles: ['reviewer', 'analyst', 'data_scientist', 'admin'] },
  { label: 'Reports', path: '/reports', icon: FileChartColumn, roles: everyone },
  { label: 'Users', path: '/admin/users', icon: Users, roles: ['admin'], admin: true },
  { label: 'Models and settings', path: '/admin/models', icon: SlidersHorizontal, roles: ['admin'], admin: true },
  { label: 'Insight Graph', path: '/graph', icon: Network, roles: ['admin'], admin: true }
]
