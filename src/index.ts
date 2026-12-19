/**
 * @file Main entry point for Durendal. Injects global styles, registers custom
 * pages, and initializes response interceptors and UI tweaks.
 */

import { addStyleSheet } from "./core/globals.js";
import "iconify-icon";

// Load static assets (CSS styles) and inject them into the DOM
import css from "./data/styles.css";
addStyleSheet(css);

// Custom page registrations
import "#features/academic_career/academic_career_page.js";
import "#features/calendar/calendar_page.js";
import "#features/settings/settings_page.js";

// Interceptors, hooks, and tweaks
import "./core/response_interceptor.js";
import "./core/session_expired.js";
import "./features/enlist/class_info.js";
import "./features/faculty/set_results.js";
import "./features/responsive.js";
