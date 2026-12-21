import {
  API_DOCS_URL,
  HAND_TRACKING_REPOSITORY_URL,
  PORTFOLIO_REPOSITORY_URL,
} from "./links";
import { NORDIC_HEARTH_LINKS } from "./nordicHearth";
import { NORDIC_HEARTH_CLOSE_LINKS } from "./nordicHearthClose";
import { NOVA_MARKET_LINKS } from "./novaMarket";

// One entry per case study. `id` is the key under projects.caseStudies in the
// translations; `path` is the route. The order is the order on the projects page.
export const PROJECTS = Object.freeze([
  {
    id: "nordicHearth",
    path: "/projects/nordic-hearth",
    image: "/projects/thumbs/nordic-hearth.webp",
    liveUrl: NORDIC_HEARTH_LINKS.liveUrl,
    githubUrl: NORDIC_HEARTH_LINKS.repositoryUrl,
  },
  {
    id: "nova",
    path: "/projects/nova-market",
    image: "/projects/thumbs/nova-market.webp",
    liveUrl: NOVA_MARKET_LINKS.liveUrl,
    githubUrl: NOVA_MARKET_LINKS.repositoryUrl,
  },
  {
    id: "auth",
    path: "/projects/auth-api",
    image: "/projects/thumbs/auth-api.webp",
    githubUrl: PORTFOLIO_REPOSITORY_URL,
    apiDocsUrl: API_DOCS_URL,
  },
  {
    id: "nordicHearthClose",
    path: "/projects/nordic-hearth-close",
    image: "/projects/thumbs/nordic-hearth-close.webp",
    githubUrl: NORDIC_HEARTH_CLOSE_LINKS.repositoryUrl,
    apiDocsUrl: NORDIC_HEARTH_CLOSE_LINKS.apiDocsUrl,
  },
  {
    id: "jarvis",
    path: "/projects/jarvis-ai-environment",
    tile: "JARVIS",
    privateRepository: true,
  },
  {
    id: "classifier",
    path: "/projects/image-classifier",
    image: "/projects/thumbs/image-classifier.webp",
    githubUrl: PORTFOLIO_REPOSITORY_URL,
    apiDocsUrl: API_DOCS_URL,
  },
  {
    id: "living",
    path: "/projects/living-startpakke",
    tile: "UX",
    privateResearch: true,
  },
  {
    id: "imageProcessing",
    path: "/projects/image-editor",
    image: "/projects/thumbs/image-editor.webp",
    githubUrl: PORTFOLIO_REPOSITORY_URL,
    apiDocsUrl: API_DOCS_URL,
  },
  {
    id: "hospitalityWordpress",
    path: "/projects/hospitality-wordpress",
    tile: "WP",
    privateRepository: true,
  },
  {
    id: "handTracking",
    path: "/projects/hand-tracking",
    image: "/projects/thumbs/hand-tracking.webp",
    githubUrl: HAND_TRACKING_REPOSITORY_URL,
  },
]);

export const FEATURED_PROJECT_IDS = Object.freeze(["nordicHearth", "nova", "auth"]);

// Shorter entries for the home page list, including the password checker,
// which is a small tool rather than a case study.
export const MORE_PROJECTS = Object.freeze([
  { id: "nordicHearthClose", path: "/projects/nordic-hearth-close", action: "try" },
  { id: "classifier", path: "/projects/image-classifier", action: "try" },
  { id: "jarvis", path: "/projects/jarvis-ai-environment", action: "read" },
  { id: "imageEditor", path: "/projects/image-editor", action: "try" },
  { id: "living", path: "/projects/living-startpakke", action: "read" },
  { id: "passwordChecker", path: "/projects/password-checker", action: "try" },
  { id: "hospitality", path: "/projects/hospitality-wordpress", action: "read" },
  { id: "handTracking", path: "/projects/hand-tracking", action: "read" },
]);

export function getProject(id) {
  return PROJECTS.find((project) => project.id === id);
}
