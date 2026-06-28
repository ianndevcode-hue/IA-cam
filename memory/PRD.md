# IACam Edge AI — PRD

## Original Problem Statement
User requested a fully NATIVE Android app "IACam Edge AI" (Kotlin, Jetpack Compose, Camera2, MediaCodec, NDK/CMake/C++, Vulkan, OpenGL ES, NCNN; APK/AAB; on-device AI upscaling, 4K/8K AI video, RAW/DNG, OCR text-integrity, stabilization).

## Platform Constraint & Re-scope (agreed with user)
This Emergent platform builds **Expo / React Native** apps only — it cannot compile native Kotlin/NDK/NCNN/Vulkan projects or output native APK/AAB. With the user's explicit agreement, the app was re-scoped to a REAL, functional Expo camera app. Core honesty rule: features the stack genuinely cannot do are **hidden, never faked**.

## Architecture
- Frontend: Expo SDK 54, expo-router (stack), TypeScript. Custom fonts Barlow / Barlow Condensed.
- Backend: FastAPI + MongoDB (motor). Async render-queue jobs.
- AI: fal.ai `fal-ai/esrgan` (Real-ESRGAN family) for faithful super-resolution. Key in `/app/backend/.env` (FAL_KEY).
- Camera: expo-camera (Camera2). Media: expo-media-library. Edits: expo-image-manipulator. Diagnostics: expo-device/battery/sensors/file-system.

## User Personas
- Mobile photographer wanting AI upscaling + a pro-style camera UI on Android (Motorola Edge 70 Fusion target).

## Core Requirements (static)
- Real capture (photo/video), real gallery, real AI super-resolution with consent, render queue, before/after, editor, diagnostics, settings, model management, system monitor, onboarding/permissions, dark pro UI.
- Privacy: local-first, preserve original, optional EXIF location strip, consent for cloud, no media/face/text collection.

## Implemented (2026-06-28)
- Onboarding (3 slides) + contextual permissions (camera/mic/media) with Settings fallback.
- Camera HUD: full-bleed preview, zoom (pinch + stops, digital), flash/torch, timer, grid, electronic level (accelerometer), lens flip, photo/video modes, Pro panel (real picture-size selection + grid/level/timer; manual ISO/shutter/WB honestly hidden), AI panel (Super-resolução + Texto Literal).
- Gallery (tabs Todas/Fotos/Vídeos/Favoritos, date grouping), Viewer (details/favorite/delete/share, edit/upscale for photos).
- Upscale flow → backend job → Render Queue (poll, retry, delete, progress) → Before/After comparator (drag divider) → save to gallery.
- Editor: real rotate/flip/crop via expo-image-manipulator.
- Diagnostics + Compatibility report (real probed data; non-verifiable native items clearly marked) with export/share.
- System monitor (real battery/storage/RAM; CPU/GPU/thermal honestly omitted).
- Settings (camera/AI/privacy/tools/about) with persistence; Models screen (5 real fal models, licenses).
- Backend: GET /api/, /api/models, POST/GET/retry/DELETE /api/jobs. Tested 9/9 pytest PASS; frontend navigation verified.

## Known Operational Items (not code bugs)
- fal.ai account balance EXHAUSTED → upscale jobs end as `failed` with that message until topped up (fal.ai/dashboard/billing). Pipeline is real and correctly wired.
- Camera capture, gallery (media-library), and sensors are DEVICE-ONLY (Expo Go / build) — not testable in the web preview.

## Backlog / Next
- P1: Real on-device color grading in editor (skia ColorMatrix) for exposure/contrast/saturation.
- P1: Video playback in viewer (expo-video).
- P2: Tile/region-only processing & custom output resolution for upscaling.
- P2: Subject tracking / gyro-aligned multiframe (requires native frame access — currently not feasible).
- P2: HEIF capture option where supported.
