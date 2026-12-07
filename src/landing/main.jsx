import { createRoot, hydrateRoot } from "react-dom/client";
import LandingPage from "./LandingPage";
import "../index.css";
import "./landing.css";

/**
 * The landing page's client entry. In a production build the HTML is already
 * in #root (prerendered), so React hydrates it and only adds behaviour. In
 * `npm run dev` there is no prerender step, so it renders from scratch.
 */
const root = document.getElementById("root");
if (root.hasChildNodes()) {
	hydrateRoot(root, <LandingPage />);
} else {
	createRoot(root).render(<LandingPage />);
}
