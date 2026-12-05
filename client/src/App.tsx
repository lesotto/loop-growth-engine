import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Console from "@/pages/console";
import VenuePage from "@/pages/venue";
import Offer from "@/pages/offer";
import Economics from "@/pages/economics";

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={Console} />
      <Route path="/venue/:id" component={VenuePage} />
      <Route path="/offer/:id" component={Offer} />
      <Route path="/economics" component={Economics} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router hook={useHashLocation}><AppRouter /></Router>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
