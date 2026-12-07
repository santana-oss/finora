# Finora Design System

**Status:** Approved visual direction; implementation pending  
**Version:** 0.1.0  
**Last updated:** 2026-12-07

## 1. Approved visual direction

Finora uses a restrained, analytical fintech visual language:

- Primary palette: deep navy, white, cool blue-grey, and slate.
- Initial appearance: follow the operating system preference.
- Design character: analytical, with clear data hierarchy, readable tables, and purposeful charts.
- The interface should feel professional and calm rather than decorative or playful.

The palette and semantic roles below are approved product decisions. They are design tokens for implementation, not a claim that the UI already uses them.

## 2. Color tokens

### Brand and surfaces

| Token | Hex | Role |
|---|---|---|
| color-brand-navy | #14243A | Primary brand color; navigation, strong headings, dark surfaces |
| color-brand-blue | #2F5D9B | Primary actions, links, selected states, chart emphasis |
| color-surface | #FFFFFF | Cards and primary content surfaces |
| color-background | #F5F7FA | Main light-theme application background |
| color-surface-subtle | #EAF0F7 | Secondary panels, chart backgrounds, selected subtle surfaces |
| color-text-secondary | #64748B | Secondary labels and supporting text |

### Semantic colors

| Token | Hex | Role |
|---|---|---|
| color-positive | #16856B | Income, positive change, successful state |
| color-warning | #D97736 | Warnings and budget threshold alerts |
| color-negative | #C34D5A | Expenses, negative change, error state |

Semantic colors must not be the only way information is communicated. Pair them with labels, icons, or other visual cues. Check contrast for every foreground/background combination before shipping.

## 3. Theme behavior

- The initial theme mode is system.
- Finora should support light and dark themes.
- In system mode, the application follows the operating system appearance preference.
- Users should be able to override the system preference in settings.
- Dark-theme values must be defined as separate semantic tokens. Do not implement dark mode as a blind inversion of light-theme colors.
- Theme preference is a UI preference, not financial data. Its persistence mechanism should be selected consistently with the app's local-first architecture.

## 4. Analytical interface principles

- Prioritize legibility of numbers, dates, units, and comparison periods.
- Use tabular numerals for monetary values and aligned numeric columns in tables.
- Distinguish actual, planned, and forecast values with explicit labels; color alone is insufficient.
- Keep chart axes, legends, units, and date ranges visible and understandable.
- Use the brand blue for focus and selection, not as a substitute for semantic positive/negative colors.
- Avoid excessive card decoration, gradients, shadows, and unnecessary animation.
- Tables and filters are first-class analytical UI elements, not secondary views.
- Preserve consistent spacing, typography, and interaction states across web and desktop.

## 5. Component and accessibility requirements

- Define reusable tokens for spacing, typography, border radius, elevation, and focus states during UI foundation work.
- Interactive controls need visible keyboard focus and clear disabled, hover, pressed, and selected states.
- Text and chart elements must meet appropriate contrast requirements.
- Never communicate income, expense, warning, or error solely through color.
- Support reduced-motion preferences for non-essential animation.

## 6. Implementation status

The visual direction and color palette are approved. The design system has not yet been implemented or accessibility-tested. Before release, verify contrast ratios, light/dark theme behavior, keyboard navigation, and chart readability.
