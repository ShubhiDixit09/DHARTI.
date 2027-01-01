# SRS Chapter 11: Mobile Control Plane & Offline Field Survey Architecture

## 1. Scope & Objective
This chapter specifies the mobile application layer of **DHARTI**, designed to provide high-mobility field revenue officials (CALA, Competent Authorities, Surveyors) and executive evaluators with continuous access to the National Land Acquisition Control Plane.

The mobile layer operates across two mutually compatible modes:
1. **Progressive Web App (PWA) Mode**: Zero-install standalone web application functioning across all modern mobile browsers (Android Chrome, Samsung Internet, iOS Safari).
2. **Native Standalone Android APK Mode**: Hardware-accelerated native Android application (`gov.in.morth.dharti`) featuring zero external dependencies, 100% offline self-containment, in-memory virtual origin request interception (`https://dharti.gov.in`), and direct integration with device geolocation and camera capture.

---

## 2. Functional Requirements

### FR-MOB-01: Standalone Presentation & App Shell
- The application MUST launch in `standalone` display mode, hiding browser address bars and system navigation chrome.
- The status bar and navigation bar MUST adopt the statutory Ministry palette (`#002147` Navy and `#FF9933` Saffron).
- An explicit "Install App" button MUST be presented to users who access the system via mobile or desktop browsers.

### FR-MOB-02: 100% Self-Contained Offline Standalone Execution
- The compiled APK (`web/downloads/dharti.apk`) MUST bundle all HTML, CSS, JavaScript, GIS Leaflet engines, SVG emblems, avatars, and corridor data directly within the APK package (`assets/www/`).
- The app MUST open without a connection. Records come from the DHARTI server under `/api/`, and the app MUST NOT answer those requests from its own files.
- Assets inside the APK MUST be packaged using standard POSIX forward slashes (`/`) to ensure deterministic resolution across all Android Linux kernels.
- The native WebViewClient MUST intercept virtual origin requests (`https://dharti.gov.in/*`) in-memory and stream them directly from APK `AssetManager`, eliminating all Cross-Origin Resource Sharing (CORS) restrictions on local `fetch()` calls.

### FR-MOB-03: Section 65B Geotagged Field Inspection
- The mobile application MUST interface with device GPS to capture high-accuracy coordinates (WGS84 latitude/longitude) during on-site inspections.
- Field panchnama photographs taken via the camera bridge MUST be tagged with timestamp, GPS coordinates, and RFC 6234 SHA-256 hash digests to ensure statutory admissibility under Section 65B of the Indian Evidence Act.

### FR-MOB-04: Responsive Touch-First Ergonomics
- All interactive controls (tabs, dropdowns, quick-select buttons, search submit) MUST provide a minimum touch target height of 44px.
- Navigation tabs MUST support horizontal touch momentum scrolling.
- Multi-column grid forms MUST gracefully collapse to single-column inputs on viewports with width $\le 768\text{px}$.
- The NICCI AI Assistant MUST slide up as a responsive bottom sheet on viewports with width $\le 768\text{px}$.

### FR-MOB-05: Strict Zero-Overflow Viewport Enforcement & Mobile Bottom Navigation
- The mobile viewport MUST rigidly enforce `scrollWidth == clientWidth == 390px` with zero rightward horizontal scroll or blank margin.
- The root layout MUST enforce `overflow-x: hidden !important; max-width: 100% !important; overscroll-behavior-x: none;`.
- A dedicated thumb-reachable mobile bottom navigation bar (`.mobile-bottom-nav`) MUST provide instant single-tap switching between primary operational modules (`Projects`, `AI Query`, `Cockpit`, `History`, `Simulator`).
- The native Android WebView MUST disable overview mode (`setLoadWithOverviewMode(false)`), lock font zoom (`setTextZoom(100)`), disable horizontal scrollbars, and disable overscroll bounce.

---

## 3. Non-Functional & Security Requirements

| Requirement | Metric / Standard |
| :--- | :--- |
| **Initial Launch Time** | $< 0.8\text{ seconds}$ from cold start via native APK assets |
| **PWA Bundle Footprint** | $< 1.5\text{ MB}$ total static assets |
| **Native APK Size** | $< 1.0\text{ MB}$ (Current: 756 KB fully signed) |
| **Android Compatibility** | Android 7.0 (API Level 24) through Android 14+ (API Level 34) |
| **Signing Schemes** | Cryptographically signed with APK Signature Schemes v2 and v3 |
| **Security Standards** | Zero plain-text credentials stored; virtual origin encapsulation |
