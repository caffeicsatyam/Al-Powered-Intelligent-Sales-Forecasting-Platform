import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import "./styles/layers.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/theme-neutral/fonts.css";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/500.css";
import "@fontsource/public-sans/600.css";
import "@fontsource/public-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./styles/tokens.css";
import "./styles/tailwind.css";
import "./styles/global.css";
import { queryClient } from "./lib/queryClient";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { App } from "./App";

function AstryxThemeSync({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  return (
    <Theme theme={neutralTheme} mode={resolvedTheme}>
      {children}
    </Theme>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <AstryxThemeSync>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </AstryxThemeSync>
    </ThemeProvider>
  </StrictMode>
);
