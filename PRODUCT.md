# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
General everyday users on both mobile phones and desktop/laptop computers who want one simple, fast workspace to plan daily goals, learn Indian languages together, and scan/store private documents.

## Product Purpose
Smart Life Hub brings three core everyday tools into one installable web app (PWA):
1. **Smart Goal Divider & Planner** — breaks large goals into automatic daily targets that recalculate when users work ahead or skip a day.
2. **Multi-Language Matrix** — teaches up to 6 Indian languages simultaneously from scratch across infinite 10-stage lessons, beginner sentences (starting at Level 20), grammar notes for all 23 languages, and natural Male/Female Neural speech synthesis.
3. **Document Scanner & Private Vault** — captures multi-page camera scans, enhances them, exports A4 PDFs, and stores documents privately per user with Row Level Security.

## Positioning
Free, unlimited learning of up to 6 Indian languages simultaneously (all 22 Eighth Schedule official languages + English) with zero hearts, energy limits, or paywalls — paired with dynamic goal-division math and a private camera-to-PDF vault in one hub.

## Operating Context
Used across Windows laptops, desktops, Android smartphones, iPhones, and tablets — including lower-powered devices where smooth scrolling and quick button response matter more than heavy visual effects. Supports both guest instant access and Supabase-backed user accounts (Email, optional Google OAuth, optional Phone OTP).

## Capabilities and Constraints
- **100% free unlimited learning** — never add hearts, credits, energy caps, or paywalls.
- **Language scope:** All 22 Eighth Schedule Indian languages + English (23 total); users select up to 6 active languages simultaneously.
- **Themes & rendering:** Supports both Light and Dark themes plus an instant 3D / 2D hub toggle for device compatibility.
- **Voice & TTS:** Server-side `POST /api/tts` using Microsoft Neural Indian Male/Female voices (`msedge-tts`) with optional custom/Verba/OpenAI-compatible provider overrides and browser fallback.
- **Security:** Supabase Auth + Postgres RLS + private storage buckets; never expose `service_role` keys or server TTS API keys to the frontend.

## Brand Commitments
- **Product Name:** Smart Life Hub
- **Existing Assets:** App icon (`public/icons/icon.svg`), neural brain backdrop (`public/assets/neural-brain.jpg`), inspirational twilight backdrop (`public/assets/language-inspiration.jpg`).

## Product Principles
- **Zero friction, unlimited access:** Users should be able to learn and practice without artificial caps or blocked flows.
- **Functional clarity over heavy effects:** Every button responds immediately and every screen stays smooth on everyday phones and laptops.
- **Simultaneous multilingual comprehension:** Show native scripts alongside English phonetic captions and clear native-language audio.
- **Privacy by default:** Documents and personal goals stay private per authenticated user.
- **Honest states:** Show real loading, fallback, and error messages clearly instead of pretending unconfigured services work.

## Accessibility & Inclusion
- Mobile-first touch targets, no horizontal overflow, keyboard/focus usability, and `aria-live` status feedback for voice synthesis.
