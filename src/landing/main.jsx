import { createRoot, hydrateRoot } from "react-dom/client";
import LandingPage from "./LandingPage";
import "../index.css";
import "./landing.css";

/**
 * The landing page's client entry. In a production build the HTML is already
 * in #root (prerendered), so React hydrates it and only adds behaviour. In
 * `npm run dev` there is no prerender step, so it renders from scratch.
 */
// Open at the top. With the default "auto", the browser restores the old
// scroll position on load and refresh. The page then grows as the globe,
// dashboard and reveals mount, so that position lands partway down the page.
// A link to a section (#globe, #rankings...) still scrolls there.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (!window.location.hash) window.scrollTo(0, 0);

const root = document.getElementById("root");
if (root.hasChildNodes()) {
	hydrateRoot(root, <LandingPage />);
} else {
	createRoot(root).render(<LandingPage />);
}
