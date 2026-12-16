import { AppShell } from '../../features/navigation/app-shell';

/** "My boards" and the boards, beside the sidebar (kept from page to page). */
export default function Layout({ children }: LayoutProps<'/boards'>) {
  return <AppShell>{children}</AppShell>;
}
