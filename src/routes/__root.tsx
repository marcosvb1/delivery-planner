import { createRootRoute, HeadContent, Scripts, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { AppShell } from "@/client/components/AppShell";
import { Nav } from "@/client/components/Nav";
import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/ui/button";
import { themePreferenceInitScript, useThemePreference } from "@/client/lib/theme";
import { errorMessage } from "@/client/lib/session";
import appCss from "@/client/styles/app.css?url";
import { getSession } from "@/serverFunctions/app";
import { getGatewayUrl } from "@/serverFunctions/gateway";

export const Route = createRootRoute({
  // The way back to the Gateway (AppShell), and who is signed in with the team they can pick.
  loader: async () => {
    const [gateway, session] = await Promise.all([getGatewayUrl(), getSession()]);
    return { ...gateway, session };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Delivery Planner" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootDocument,
  errorComponent: RouteError,
});

function RouteError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        title="This page didn't load"
        description={errorMessage(error)}
        actions={<Button onClick={() => void router.invalidate()}>Try again</Button>}
      />
    </AppShell>
  );
}

function ThemedToaster() {
  const { themePreference } = useThemePreference();
  return <Toaster theme={themePreference} position="bottom-right" />;
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themePreferenceInitScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <ThemedToaster />
        <Scripts />
      </body>
    </html>
  );
}
