import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LocaleProvider } from "@/hooks/use-locale";
import { PartsCartProvider } from "@/hooks/use-parts-cart";
import SerialLookup from "@/components/SerialLookup";
import AdminPage from "@/pages/admin";
import ProductPage from "@/pages/product";
import NotFound from "@/pages/not-found";

function HomePage() {
  const [, setLocation] = useLocation();

  const handleLookup = (serialNumber: string) => {
    setLocation(`/${encodeURIComponent(serialNumber)}`);
  };

  return <SerialLookup onLookup={handleLookup} />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/:serialNumber" component={ProductPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LocaleProvider>
          <PartsCartProvider>
            <Toaster />
            <Router />
          </PartsCartProvider>
        </LocaleProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
