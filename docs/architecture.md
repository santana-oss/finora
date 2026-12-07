# Finora Architecture

**Status:** Initial architecture proposal  
**Version:** 0.1.0  
**Last updated:** 2026-12-07

## 1. Product overview

Finora is a local-first personal finance and analytics platform. The initial release targets RUB and supports a web/PWA application and a desktop application.

The product is designed around financial records, transparent calculations, descriptive analytics, forecasting, and scenario modelling. It does not depend on AI APIs, cloud storage, or external banking APIs.

## 2. Architectural principles

- **Local-first:** user financial records are intended to remain on the user's device. Local persistence is under development and must not be described as implemented until it has been tested.
- **Offline-capable:** core workflows should not require a permanent backend connection.
- **Shared domain logic:** financial rules and calculations must behave consistently across web and desktop.
- **Platform-specific persistence:** web and desktop use different storage adapters behind shared interfaces.
- **Exact monetary arithmetic:** amounts are represented as integer kopecks. Floating-point arithmetic must not be used for persisted monetary values or financial totals.
- **Testability:** domain calculations and persistence behavior require automated tests.\n- **Responsive experience:** perceived speed, predictable interaction, accessibility, and stable layouts are architectural quality requirements, not post-release polish.
- **Separation of concerns:** UI, domain rules, persistence, and analytical experiments remain independently maintainable.

## 3. High-level system

```text
Web / PWA (React + TypeScript)       Desktop (Tauri 2)
              |                             |
              +----------- Shared UI -------+
                            |
                     Finance Core
                 (domain rules and use cases)
                            |
                    Storage Interfaces
                      /           \
               IndexedDB          SQLite
                 (web)           (desktop)

        Python analytics package (offline experiments)
        pandas / NumPy / scikit-learn / Matplotlib
```

The Python package is initially an offline analytical workspace. It is not a required runtime service and does not introduce a permanently running API server.

## 4. Monorepo layout

- `apps/web`: browser application and PWA.
- `apps/desktop`: Tauri desktop shell and platform integration.
- `packages/core`: financial domain rules, calculations, and use cases.
- `packages/storage`: platform-independent storage contracts.
- `packages/storage-web`: IndexedDB adapter.
- `packages/storage-desktop`: SQLite adapter and desktop integration.
- `packages/ui`: reusable presentation components.
- `packages/types`: shared TypeScript contracts where a type is genuinely shared.
- `analytics-python`: offline statistical analysis, forecasting experiments, and model evaluation.
- `docs`: architecture, data model, design system, analytics, and privacy documentation.
- `tests`: cross-package or end-to-end tests when needed.

Package boundaries should follow actual dependencies. Avoid duplicating domain types across packages or creating abstractions without a concrete use case.

## 5. Runtime boundaries

### Web / PWA

The web application runs in the browser. Its planned local persistence adapter is IndexedDB. PWA installation and offline asset availability are separate concerns from financial-data persistence and must be tested independently.

### Desktop

The desktop application uses Tauri 2. Its planned persistence adapter is SQLite. Database access must be isolated behind the storage interface; UI components must not issue SQL directly.

### Shared finance core

The finance core must not depend on browser APIs, Tauri APIs, or a specific database. It owns validation and deterministic financial calculations.

### Python analytics

The Python package is used for reproducible analysis and evaluation. It may consume explicitly exported or generated datasets during development. It must not silently access application databases or transmit user data.

## 6. Financial data rules

- Initial currency: RUB only.
- Store monetary amounts as integer kopecks.
- Define and test rounding rules at calculation boundaries.
- Represent dates and timestamps consistently; document timezone behavior before implementing date-sensitive reports.
- Transfers must be represented distinctly from income and expenses so they do not distort cash-flow analytics.
- Account balance changes must be traceable to recorded operations.
- Deletion, correction, and reversal behavior must be explicitly defined in the data model.

The detailed schema and invariants belong in [database.md](./database.md). Approved visual tokens and interface principles belong in [design-system.md](./design-system.md). Interaction, performance, motion, and accessibility requirements are defined in [ux-principles.md](./ux-principles.md).

## 7. Analytics approach

Analytics will progress from transparent baselines to more advanced methods:

1. Descriptive statistics and category breakdowns.
2. Income/expense trends and period comparisons.
3. Budget plan-versus-actual analysis.
4. Moving-average and seasonal baselines for forecasts.
5. Forecast-versus-actual evaluation.
6. Scenario modelling and, only where justified, anomaly detection or machine-learning models.

Models must be compared with simple baselines using documented evaluation metrics. Machine learning is not a goal by itself.

## 8. Privacy and storage status

**Local storage and processing are planned and under development. They are not yet implemented or verified.**

Planned product wording, to be used only after implementation and testing:

> Ваши финансовые данные хранятся локально на вашем устройстве.

> Finora не использует облачное хранилище для пользовательских финансовых данных. Все операции и аналитические расчёты выполняются локально.

Until then, the interface and documentation must clearly label this capability as **«В разработке»** and must not imply that local-only storage has already been delivered.

See [privacy.md](./privacy.md) for the status and verification requirements.

## 9. User experience quality\n\nFinora must feel calm, responsive, and predictable across web and desktop. The UI must not block on storage or expensive analytics, must preserve entered data after recoverable errors, and must only confirm a financial write after durable storage succeeds. Motion is subtle and respects reduced-motion preferences. Performance targets will be measured on the first vertical slice and representative datasets rather than guessed in advance. See [ux-principles.md](./ux-principles.md).\n\n## 10. Quality gates

A feature is not complete until relevant checks pass:

- TypeScript type checking.
- Unit tests for domain rules and calculations.
- Adapter tests for persistence behavior.
- Integration tests for critical workflows.
- Build checks for supported targets.
- Documentation updates for architectural or data-contract changes.

## 11. Architecture decision process

Material decisions should be recorded with context, decision, alternatives considered, and consequences. Avoid introducing a framework, service, or dependency without a documented product or engineering need.
