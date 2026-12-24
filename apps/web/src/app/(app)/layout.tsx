import { AppShell } from '../../features/navigation/app-shell';

/** The signed-in pages, beside the sidebar (kept from page to page). */
export default function Layout({ children }: LayoutProps<'/'>) {
  return <AppShell>{children}</AppShell>;
}
