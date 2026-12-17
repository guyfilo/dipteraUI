# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Image viewer

Images fit the available viewport on opening or changing images. Use **+ / −**
to zoom, **100%** for original pixel size, and **Fit** to recenter. Drag with a
mouse or a finger to pan; dragging never adds a point. **Pan mode** also disables
click-to-tag. When the viewport has keyboard focus, `+`, `-`, and `0` control zoom
and fit. Existing arrow navigation and tagging shortcuts remain available.

Point tags use normalized original-image coordinates regardless of zoom or pan.
The viewer loads one original image with asynchronous decoding, preserving detail
and reusing the loaded image for a 2× hover lens. Toggle **Zoom lens** to show or hide it. Loading errors offer a retry button. **Delete** or **Backspace** removes all tags from the current image.

Run `npm test` for coordinate and pan-boundary tests, `npm run build` for a
production build, and `npm run lint` for static checks.

## Reviewing and editing older annotations

Within a session, choose **Review tagged images**. The app first saves the current
session, then opens a snapshot of saved tags for the subject. Switch between
**Tagged images** and **All images**. Prev/Next and arrow keys browse this snapshot
without moving the backend's tagging cursor. **Return to tagging** restores the
current working image and tags.

Choose **Edit tags** beneath a saved annotation session. Add text tags, click the
image to add points, or remove individual tags. Delete/Backspace or **Clear all
tags** clears only the selected session's draft. **Save changes** applies it;
**Cancel** discards it. Navigation is disabled while a draft is open. Tags from
other annotation sessions remain unchanged.

The editor protects files associated with an active tagger or image reservation;
edit those through their tagging session, or close that session first. Concurrent
changes are rejected instead of overwritten. **Reload saved tags (discard draft)**
loads the newest annotations if a conflict occurs. Each successful edit keeps an
original-file backup on the NAS.

The NAS runs a separate review API on port 5556 so the main tagging service and
its in-memory sessions do not need to restart. Its source is in the `tagger_web`
repository (`review_api.py`, `review_data.py`). Review includes saved annotations
from all taggers; identical tags are shown once when browsing. Unsaved work in
other sessions appears after those sessions are saved and review is reloaded.
