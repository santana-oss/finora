# Finora User Experience Principles

**Status:** Approved product requirements; implementation pending  
**Version:** 0.1.0  
**Last updated:** 2026-12-07

Finora must feel calm, fast, predictable, and easy to understand. Smoothness is a product requirement, not a decorative finishing step. It must never compromise financial correctness, accessibility, or user control.

## 1. Experience goals

- Common actions should be discoverable and require as few steps as reasonably possible.
- The interface should respond immediately to user input and communicate when work is still in progress.
- Navigation and layout should remain stable; avoid visual jumps and unexpected context changes.
- Financial values, dates, and operation statuses must be clear without requiring the user to infer meaning from color.
- Errors should explain what happened and how to recover, without losing the user's entered data.
- The same interaction patterns should work consistently on web and desktop.

## 2. Interaction principles

- Prefer progressive disclosure: show the essentials first and advanced controls when needed.
- Use sensible defaults, remember non-sensitive UI preferences, and avoid asking for information already available in the current workflow.
- Keep primary actions visually distinct; avoid multiple competing primary buttons.
- Use inline validation near the relevant field. Validate early where helpful, but do not interrupt typing with premature error messages.
- Confirm destructive or hard-to-reverse actions. Prefer undo or void-and-replace workflows where supported.
- Preserve form state after recoverable errors.
- Make keyboard navigation and visible focus first-class, not optional enhancements.

## 3. Perceived and actual performance

- Keep UI rendering independent from slow persistence or analytics work.
- Use asynchronous storage access and avoid blocking the main thread with large calculations.
- Render useful loading skeletons only when content cannot be shown immediately; avoid spinners for tiny delays.
- Use optimistic updates only when rollback and error handling are reliable. Financial writes must not be shown as saved before the storage transaction commits.
- Debounce expensive search/filter work, not basic input feedback.
- Paginate or virtualize large transaction lists when measurements show it is necessary.
- Cache derived analytics only as rebuildable data; persisted financial records remain the source of truth.
- Measure real interaction latency and rendering performance before adding complexity.

## 4. Motion and transitions

- Motion should explain continuity, state change, or hierarchy—not decorate empty space.
- Keep transitions short and subtle; avoid animating large financial figures in ways that impair reading.
- Respect the operating system's reduced-motion preference.
- Avoid layout shifts during navigation, chart loading, and data refresh.
- Use stable skeleton dimensions and preserve chart container size.

## 5. Financial interaction quality

- Distinguish actual, planned, and forecast data using labels as well as visual treatment.
- Clearly show account, category, amount, date, and status when reviewing an operation.
- Transfers must read as movement between accounts, not income or spending.
- Show a clear success state only after persistence confirms the write.
- Prevent accidental duplicate submissions while a financial write is in progress.
- Allow users to review and correct planned operations; posted operations follow the immutable void-and-replace rule.
- Empty states should explain how to get started and provide one obvious next action.

## 6. Accessibility and responsive behavior

- Support keyboard-only operation for core workflows.
- Provide accessible names and descriptions for controls and charts.
- Maintain readable contrast in light and dark themes.
- Do not use color as the only signal for income, expense, warning, error, or transaction status.
- Support reduced motion.
- Prioritize compact desktop layouts while remaining usable on phone and tablet widths; tables should adapt without hiding critical financial information.

## 7. Quality gates

A user-facing workflow is not complete until:
- Loading, empty, success, error, and disabled states are designed.
- Keyboard and focus behavior are verified.
- Reduced-motion behavior is verified.
- Financial changes are reflected only after durable storage confirmation.
- Critical workflows are tested at narrow and wide viewport sizes.
- Performance is measured on representative data, not judged only by developer hardware.

The initial performance budget and numeric latency targets will be set after the first working vertical slice can be measured on target devices.
