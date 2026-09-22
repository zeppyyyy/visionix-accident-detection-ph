# UI/UX Preservation Rules

## Source of truth
The current Visionix UI/UX is the visual source of truth.

Do **not** redesign the application. Apple/HIG ideas may be used only as quality heuristics such as clarity, hierarchy, consistency, accessibility, and feedback.

## Before adding UI
Inspect existing:
- app shell/navigation;
- colors/theme/Tailwind config;
- typography;
- spacing/radius/shadows;
- cards/tables/forms/modals/drawers;
- button hierarchy;
- badges/status components;
- icon library;
- loading/empty/error states;
- mobile breakpoints.

## Reuse order
1. existing component;
2. existing variant;
3. composition of existing components;
4. new component using existing tokens;
5. new pattern only when no current pattern can express the requirement.

## Necessary additions may include
- accident candidate/verified state;
- AI confidence/readability;
- camera online/offline;
- remote-live-view action/status;
- KVS session state;
- S3 clip/upload state;
- network/cloud degraded state;
- responder acknowledgement;
- technical health indicators.

All additions must look native to the existing application.
