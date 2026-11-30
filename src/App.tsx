import { Suspense, useEffect } from "react"
import { Routes, Route, Navigate } from "react-router"
import { useOnboardingStatus } from "./features/onboarding/useOnboardingStatus"
import { lazyPage } from "./lib/lazyPage"
import { revealRoute } from "./services/splash"

import { DecoParticles } from "@/components/DecoOrnament"

const loaders = {
  onboarding: () => import("./pages/onboarding/OnboardingFlow"),
  mainLayout: () => import("./layout/MainLayout"),
  terms: () => import("./pages/legal/Terms"),
  privacy: () => import("./pages/legal/Privacy"),
  security: () => import("./pages/legal/Security"),
  mentions: () => import("./pages/legal/Mentions"),
}

const OnboardingFlow = lazyPage(loaders.onboarding, "OnboardingFlow")
const MainLayout = lazyPage(loaders.mainLayout, "MainLayout")
const Terms = lazyPage(loaders.terms, "Terms")
const Privacy = lazyPage(loaders.privacy, "Privacy")
const Security = lazyPage(loaders.security, "Security")
const Mentions = lazyPage(loaders.mentions, "Mentions")

function RouteReady() {
  useEffect(revealRoute, [])
  return null
}

export default function App() {
  const { hasCompletedOnboarding, isLoading } = useOnboardingStatus()

  useEffect(() => {
    if (isLoading) {
      void loaders.onboarding()
      void loaders.mainLayout()
    }
  }, [isLoading])

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background" />
    )
  }

  // The root stays transparent: body already paints --background. The weather
  // layer is fixed above the content (see DecoParticles), so it no longer
  // depends on a transparent stacking context here.
  return (
    <div className="flex min-h-dvh">
      <DecoParticles />
      <Suspense fallback={null}>
        <Routes>
          <Route
            path="/onboarding/*"
            element={
              hasCompletedOnboarding ? (
                <Navigate to="/" replace />
              ) : (
                <OnboardingFlow />
              )
            }
          />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/security" element={<Security />} />
          <Route path="/mentions" element={<Mentions />} />
          <Route
            path="/*"
            element={
              hasCompletedOnboarding ? (
                <MainLayout />
              ) : (
                <Navigate to="/onboarding/who" replace />
              )
            }
          />
        </Routes>
        <RouteReady />
      </Suspense>
    </div>
  )
}
