import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import GuidePage from "./GuidePage";
import MethodologyPage from "./MethodologyPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPolicyPage from "./RefundPolicyPage";
import TapTempoPage from "./TapTempoPage";
import BpmToMsPage from "./BpmToMsPage";
import PresetMetronomePage from "./PresetMetronomePage";
import InstrumentMetronomePage from "./InstrumentMetronomePage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/about/": GuidePage,
  "/contact/": ContactPage,
  "/methodology/": MethodologyPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund-policy/": RefundPolicyPage,
  "/subdivisions/": GuidePage,
  "/tap-tempo/": TapTempoPage,
  "/bpm-to-ms/": BpmToMsPage,
  "/120-bpm-metronome/": PresetMetronomePage,
  "/60-bpm-metronome/": PresetMetronomePage,
  "/terms/": TermsPage,
  "/time-signatures/": GuidePage,
  "/practice-with-a-metronome/": GuidePage,
  "/metronome-for-piano/": InstrumentMetronomePage,
  "/metronome-for-guitar/": InstrumentMetronomePage,
  "/metronome-timer/": InstrumentMetronomePage,
  "/visual-metronome/": InstrumentMetronomePage,
  "/metronome-with-subdivisions/": InstrumentMetronomePage,
};

