# Groot Plus

**Where connections create possibilities.**

Groot Plus is being built as a mobile-first platform for people, communities, events and opportunities to meet in one useful place.

## Current milestone: foundation and product preview

This first implementation establishes the visual system and an interactive frontend preview:

- Responsive desktop and mobile navigation
- Home feed with local post creation
- Search across visible posts
- Appreciate and save interactions
- Early surfaces for discovery, communities, events and opportunities
- Cloud-white interface, blue-led palette and a minimal G/+ brand mark

The current content is demonstration data. Actions such as authentication, messaging, notifications, community membership and publishing to a shared feed are not connected to a backend yet.

## Planned architecture

The product is intended to grow in clear modules:

1. Web client: React + TypeScript
2. API: Node.js service with versioned endpoints
3. Data: PostgreSQL
4. Identity and access: secure account lifecycle, sessions and role-based permissions
5. Product modules: profiles, feed, discovery, communities, messaging, events, opportunities and administration

Backend services and persistent accounts will be introduced as separate milestones. Never place API secrets in the browser or commit them to this repository.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
npm run preview
```

## Development principles

- Mobile-first and accessible interaction patterns
- Modular boundaries rather than a monolithic feature bundle
- Privacy and security designed into account and messaging features
- Malawi-friendly first release, with room to support wider communities
- Build and verify in small milestones

## Status

Early frontend foundation — not production-ready and not yet connected to real accounts or a database.
