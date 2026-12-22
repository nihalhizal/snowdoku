# 1. Stay on ESLint 9 for now

Date: 2026-12-22. Status: accepted.

## Context

ESLint 9 reached end of life on 2026-08-06, and ESLint 10 is the current release line. `eslint-plugin-jsx-a11y` 6.10.2, the latest version, declares support only up to ESLint 9. Accessibility is a core requirement of this project, so we do not want to lose those rules.

## Decision

Stay on ESLint 9 and keep `eslint-plugin-jsx-a11y`.

Forcing ESLint 10 through npm `overrides` was not chosen: the plugin does not claim to support it, and we have not tested the combination.

## Consequences

- ESLint gets no further upstream fixes. It runs only in development and CI and never ships to users.
- Revisit when `eslint-plugin-jsx-a11y` adds ESLint 10 to its peer range.
