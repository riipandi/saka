---
name: saka
description: A plain, neutral interface. White and near-black pages, gray structure, one terracotta for action, and color used for meaning.
colors:
  light:
    page: 'oklch(1 0 89.88)'
    surface: 'oklch(1 0 89.88)'
    overlay: 'oklch(1 0 89.88)'
    text: 'oklch(0.24 0 89.88)'
    text-muted: 'oklch(0.51 0 89.88)'
    border: 'oklch(0 0 89.88 / 0.12)'
    divider: 'oklch(0 0 89.88 / 0.08)'
    control-edge: 'oklch(0.58 0 89.88)'
    primary: 'oklch(0.55 0.135 39.4)'
    critical: 'oklch(0.59 0.205 20.28)'
    warning: 'oklch(0.82 0.22 80)'
    positive: 'oklch(0.55 0.13 151.8)'
  dark:
    page: 'oklch(0.16 0 89.88)'
    surface: 'oklch(0.2 0 89.88)'
    overlay: 'oklch(0.24 0 89.88)'
    text: 'oklch(0.96 0 89.88)'
    text-muted: 'oklch(0.74 0 89.88)'
    border: 'oklch(1 0 89.88 / 0.11)'
    divider: 'oklch(1 0 89.88 / 0.08)'
    control-edge: 'oklch(0.64 0 89.88)'
    primary: 'oklch(0.55 0.135 39.4)'
    critical: 'oklch(0.5842 0.164 20.28)'
    warning: 'oklch(0.8108 0.176 80)'
    positive: 'oklch(0.527 0.104 151.8)'
typography:
  sans: Allo
  mono: Reddit Mono
layout:
  unit: 4px
  viewports: [0, 660px, 900px, 1280px]
  control-heights: { xsmall: 28px, small: 32px, medium: 36px, large: 40px }
---

# Design System: saka

## Overview

This file describes the interface as it is. If the app and this file disagree, this file is wrong and gets fixed. Every token, with its light and dark value, is on the Design System page in Storybook (`packages/uilibs/.storybook/stories/design-system.mdx`), read from the token source; this file covers the look and the components.

The interface is plain: a white page in light mode and a near-black one in dark, gray text and hairlines, and one terracotta for the main action, links, selection, and focus. Color carries meaning (action, status), not decoration. Components are built on Base UI and take their keyboard, focus, and ARIA behavior from it; their look and props follow the Reshaped component of the same role.

## Colors

The frontmatter lists the main roles in each mode. The full set has background, border, and foreground tokens for the `neutral`, `primary`, `positive`, `warning`, and `critical` roles, with `Faded`, `Highlighted`, and `HighlightedFaded` modifiers, plus eight categorical chart colors.

### Named rules

- A color outside the tokens is a bug.
- Primary marks the main action, links, selection, and the focus ring, nothing else.
- Text on a solid role fill is white, except on warning, where it is black.
- Status pairs its color with an icon or a label.
- Text holds 4.5:1 and control edges 3:1 against what they sit on, in both modes; a test checks every pair, including the edge of each role.
- An outline Button, an outline Toggle, and a track (Progress, Meter, Slider) draw their edge in the control-edge gray, so each shows where it ends.
- Warning text is an ochre, not the terracotta of primary text, and the light warning edge is darker than the warning fill, so a role never borrows another's look.
- The scrim behind a modal is darker in dark mode, where the page is already near black.
- The browser's `theme-color` and the manifest follow the page color, `#ffffff` in light and `#0d0d0d` in dark.
- A disabled control uses the disabled colors, never opacity.

## Typography

Allo sets all interface text and Reddit Mono sets code. Text takes one of thirteen roles: three headlines (80, 64, and 48px, bold, tracked slightly tight), six featured sizes for headings (40 down to 18px, semibold), two body sizes (16 and 14px), and two captions (12 and 10px). Controls set their text at 14px, or 16px at the large size.

## Layout

Spacing uses a 4px unit. Pages are mobile first: the small layout is the default, and wider viewports from 660px, 900px, and 1280px add to it. A text field, a select, and a button of the same size share one height (32, 36, or 40px), so a row of mixed controls lines up; dense buttons, toggles, and tabs add a 28px size. Every page and story must fit a 390px screen without scrolling sideways.

## Elevation

The page uses the page color. Cards sit on the surface color with a faint outline shadow, or a stronger raised one; anchored popups (popovers, menus, selects, tooltips) and modals (dialogs, sheets, the command palette) use the overlay color with a raised or overlay shadow. Popups draw their edge as a one-pixel ring, not a border. In dark mode a higher surface is also a lighter one, and the outline and raised shadows add a faint top highlight instead of a dark edge.

## Motion

Hover and focus colors change over 150ms. Popups fade and scale from their trigger, and modals fade their backdrop in; anything that moves or scales stops moving under reduced motion. A pressed button sinks slightly.

## Components

The catalog in Storybook (`packages/uilibs/.storybook/stories/components.mdx`) lists every component with a link to its page. In short:

- **Actions.** Button in solid, faded, outline, and ghost fills across the five color roles, in four sizes, with glyphs, an icon-only square, a loading state, and a link form; Toggle, Toggle Group, Button Group, and Link.
- **Forms.** Input, Textarea, Input Password, Input Phone, OTP field, Number Field, Select, Combobox, Autocomplete, Checkbox, Radio, Switch, Slider, File Upload, and Calendar. Text-entry controls come in outline, faded, ghost, and headless boxes; Field gives each a label, a description, and an error message, and an invalid control takes a critical edge.
- **Overlays.** Popover, Tooltip, Preview Card, Dialog, Alert Dialog, Sheet, Drawer, Dropdown Menu, Context Menu, Menubar, Command, and Toast. Every overlay portals out of the page and follows a theme scope it opens from.
- **Navigation and structure.** Tabs, Accordion, Collapsible, Breadcrumb, Pagination, Navigation Menu, Toolbar, Card, Item, Description List, Table, Data Grid, Kanban, Sortable, Carousel, Resizable, and Scroll Area.
- **Feedback and display.** Alert, Badge, Avatar, Image, Progress, Meter, Step Dots, Spinner, Skeleton, Empty, Kbd, Text, and charts on TanStack Charts.
- **Rich text.** Portext, an editor and viewer for Portable Text.
- **Theme.** A theme switcher that cycles light, dark, and system, and a theme scope that draws one part of the page in its own mode.

## Credits

The token structure, color roles, and component props follow [Reshaped](https://reshaped.so). The typefaces are [Allo](https://allo.joshpuckett.me), [Reddit Mono](https://fonts.google.com/specimen/Reddit+Mono), and [Noto Sans Arabic](https://fonts.google.com/noto/specimen/Noto+Sans+Arabic), all under the SIL Open Font License. Icons are [Keyline Icons](https://keylineicons.com), released under the MIT license.
