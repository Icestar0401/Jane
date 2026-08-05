# Frontend Components — Unit 1: Foundation and Planning

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 1 — Foundation and Planning
**Stage**: Functional Design
**Date**: 2026-08-05T17:26:10Z

UI component structure, state, interaction flows, and Server Action bindings. Navigation follows Q11:B — top tab bar with header date controls.

---

## Navigation Shell

Per Q11:B. A top tab bar for the four horizons, date controls in the header beneath it.

```
+--------------------------------------------------------------+
|  Daily Planner                              [ Log out ]      |
+--------------------------------------------------------------+
|  [ Today ]  [ Week ]  [ Month ]  [ Year ]                    |
+--------------------------------------------------------------+
|  [<]   Wednesday, 5 August 2026   [>]      [ Today ] [Jump]  |
+--------------------------------------------------------------+
|                                                              |
|                      view content                            |
|                                                              |
+--------------------------------------------------------------+
```

**Why a tab bar rather than a sidebar**: desktop browser is the primary target (Q10:A), and the Month and Year grids need horizontal width. A sidebar spends space permanently on navigation used occasionally.

The date control row is shared by all four views. Its label comes from `PeriodComponent.label`, so what the header says and what the view queries cannot disagree.

---

## Component Hierarchy

```
AppShell
├── LoginPage                          (unauthenticated only)
│   └── LoginForm
└── AuthenticatedLayout
    ├── TopBar
    │   └── LogoutButton
    ├── HorizonTabs
    ├── PeriodNavigator
    │   ├── PreviousPeriodButton
    │   ├── PeriodLabel
    │   ├── NextPeriodButton
    │   ├── TodayButton
    │   └── DateJumpPicker
    └── ViewOutlet
        ├── TodayView
        │   ├── CarriedOverPanel
        │   │   ├── CarriedOverTaskRow[]
        │   │   └── OlderCarriedOverGroup
        │   ├── TaskList
        │   │   ├── TaskRow[]
        │   │   └── TaskQuickAdd
        │   ├── WeekGoalsPanel
        │   │   └── GoalSummaryRow[]
        │   ├── DayEntriesPanel          (placeholder — Unit 2)
        │   └── DayReflectionPanel       (placeholder — Unit 3)
        ├── WeekView
        │   ├── WeekDayColumn[7]
        │   ├── WeekGoalsPanel
        │   └── WeekReflectionPanel      (placeholder — Unit 3)
        ├── MonthView
        │   ├── MonthGrid
        │   │   └── MonthDayCell[]
        │   ├── MonthGoalsPanel
        │   └── MonthReflectionPanel     (placeholder — Unit 3)
        └── YearView
            ├── YearMonthCard[12]
            ├── YearGoalsPanel
            └── YearReflectionPanel      (placeholder — Unit 3)

Shared
├── GoalEditorDialog
├── TaskEditorDialog
├── ConfirmDialog
├── GoalProgressIndicator
└── ErrorBanner
```

### Placeholders

Four panels render as empty placeholders in Unit 1 and are filled by later units: `DayEntriesPanel` in Unit 2, and the four `*ReflectionPanel` components in Unit 3.

**Why placeholders rather than absent components**: adding Reflect controls to the four views in Unit 3 is one of the two unavoidable edits to Unit 1 files identified in `unit-of-work-dependency.md`. Placing an empty panel now confines that edit to filling a component rather than restructuring a layout.

---

## Component Specifications

### LoginForm

| | |
|---|---|
| **Props** | none |
| **State** | `username`, `password`, `isSubmitting`, `error` |
| **Server Action** | `logInAction(username, password)` |
| **Validation** | Shared login schema. Username non-empty, password minimum 12 characters |
| **Errors** | One message for any credential failure, per AR-3. Never indicates which field was wrong |
| **`data-testid`** | `login-form`, `login-form-username-input`, `login-form-password-input`, `login-form-submit-button`, `login-form-error` |

### HorizonTabs

| | |
|---|---|
| **Props** | `activeHorizon`, `currentDate` |
| **State** | none — derived from the route |
| **Behaviour** | Switching horizon keeps the anchor date. Viewing 5 August then switching to Week shows the week containing 5 August |
| **`data-testid`** | `horizon-tabs`, `horizon-tab-day`, `horizon-tab-week`, `horizon-tab-month`, `horizon-tab-year` |

### PeriodNavigator

| | |
|---|---|
| **Props** | `period` (resolved), `horizon` |
| **State** | `isJumpPickerOpen` |
| **Behaviour** | Previous and next call `PeriodComponent.previous`/`next`. Today resolves the current horizon around the actual current date. Jump opens a date picker |
| **Notes** | The label is always `period.label`, never independently formatted (PR-3) |
| **`data-testid`** | `period-navigator`, `period-nav-previous-button`, `period-nav-next-button`, `period-nav-label`, `period-nav-today-button`, `period-nav-jump-button` |

### TaskList and TaskRow

| | |
|---|---|
| **TaskList props** | `date`, `tasks` |
| **TaskList state** | `draggingTaskId` |
| **TaskRow props** | `task`, `linkedGoal` |
| **TaskRow state** | `isEditing` |
| **Server Actions** | `createTaskAction`, `updateTaskAction`, `setTaskCompleteAction`, `deleteTaskAction`, `reorderTasksAction`, `moveTaskAction`, `linkTaskToGoalAction` |
| **Interactions** | Checkbox toggles completion. Title click opens inline edit. Drag reorders, submitting the complete ordered set per TR-9. A date control moves the task |
| **Validation** | Task schema — title trimmed 1 to 200 characters, notes up to 5000 |
| **`data-testid`** | `task-list`, `task-row-{id}`, `task-row-{id}-checkbox`, `task-row-{id}-title`, `task-row-{id}-delete-button`, `task-quick-add-input`, `task-quick-add-submit-button` |

### CarriedOverPanel

| | |
|---|---|
| **Props** | `recent`, `older`, `olderCount` |
| **State** | `isOlderExpanded` |
| **Behaviour** | Renders nothing at all when all three are empty, per TR-7. Recent tasks show their original planned date. Older tasks collapse behind a count, expandable |
| **Interactions** | Complete in place, keeping the planned date (TR-4). A move control brings a task to today |
| **`data-testid`** | `carried-over-panel`, `carried-over-recent-list`, `carried-over-older-toggle`, `carried-over-older-count`, `carried-over-row-{id}` |

### GoalProgressIndicator

| | |
|---|---|
| **Props** | `progress` — the discriminated union from Algorithm 3 |
| **State** | none |
| **Behaviour** | `Derived` renders a bar with "N of M tasks". `NoLinkedTasks` renders the text "No linked tasks" and **no bar at all** |
| **Why this matters** | GR-8 requires that no-linked-tasks is never displayed as 0%. A union-typed prop makes rendering a zero bar for that case impossible rather than merely discouraged |
| **`data-testid`** | `goal-progress-{goalId}`, `goal-progress-{goalId}-bar`, `goal-progress-{goalId}-no-tasks` |

### GoalEditorDialog

| | |
|---|---|
| **Props** | `goal` or null for create, `defaultScope`, `defaultPeriodStart` |
| **State** | `title`, `description`, `scope`, `periodStart`, `parentGoalId`, `isSubmitting`, `error` |
| **Server Actions** | `createGoalAction`, `updateGoalAction`, `setGoalCompleteAction`, `setGoalParentAction` |
| **Validation** | Goal schema. Parent options are filtered to legal scopes only, per GR-3 — a week goal offers only month goals |
| **Notes** | Filtering parent options in the UI is a courtesy; GR-3 is enforced server-side regardless |
| **`data-testid`** | `goal-editor-dialog`, `goal-editor-title-input`, `goal-editor-scope-select`, `goal-editor-parent-select`, `goal-editor-submit-button`, `goal-editor-error` |

### ConfirmDialog

| | |
|---|---|
| **Props** | `title`, `message`, `confirmLabel`, `isDestructive` |
| **State** | none — controlled by its parent |
| **Used for** | Task deletion, goal deletion with linked tasks (GR-6), and later destructive actions |
| **Note** | Blocked goal deletion (GR-5) does **not** use this. Blocking is an error, not a confirmation — it surfaces through `ErrorBanner` naming the blocking children |
| **`data-testid`** | `confirm-dialog`, `confirm-dialog-confirm-button`, `confirm-dialog-cancel-button` |

### MonthGrid and MonthDayCell

| | |
|---|---|
| **MonthGrid props** | `monthPeriod`, `weeks` from `PeriodComponent.weeks_in` |
| **MonthDayCell props** | `date`, `isInDisplayedMonth`, `taskStats`, `dayMood` |
| **Behaviour** | Complete Monday-to-Sunday rows. Cells outside the displayed month are de-emphasised; clicking one navigates to that month (PR-4) |
| **Mood** | `dayMood` is always null in Unit 1 since no entries exist. The cell renders the mood affordance correctly and simply shows nothing — this is the Q2:B benefit, not a gap |
| **`data-testid`** | `month-grid`, `month-day-cell-{isoDate}`, `month-day-cell-{isoDate}-mood`, `month-day-cell-{isoDate}-task-count` |

### ErrorBanner

| | |
|---|---|
| **Props** | `error` — an `AppError` |
| **Behaviour** | Renders a message per error kind. `ValidationFailed` lists issues. Blocked goal deletion lists the blocking children by name |
| **`data-testid`** | `error-banner`, `error-banner-message` |

---

## Interaction Flows

### Add a task to today
```
Type in TaskQuickAdd -> Enter
  -> client-side schema check (immediate feedback)
  -> createTaskAction
  -> TaskService.create -> appended at end (TR-2)
  -> revalidate -> TaskList re-renders
```

### Complete a carried-over task
```
Click CarriedOverTaskRow checkbox
  -> setTaskCompleteAction(id, true)
  -> completedAt set, plannedDate untouched (TR-4)
  -> revalidate -> row leaves the carried-over set, appears completed on its original day
```

### Reorder tasks
```
Drag TaskRow -> drop
  -> local optimistic reorder
  -> reorderTasksAction(date, completeOrderedIds)     (TR-9)
  -> on failure: revert to server order, show ErrorBanner
```

### Delete a goal with children
```
Click delete -> deleteGoalAction
  -> GR-5 blocks
  -> ValidationFailed with child names
  -> ErrorBanner: "Cannot delete: 3 child goals must be reassigned or deleted first"
  -> no ConfirmDialog, because this is not a confirmable action
```

### Delete a goal with linked tasks
```
Click delete -> deleteGoalAction(confirmed: false)
  -> NeedsConfirmation(linkedTaskCount: 7)
  -> ConfirmDialog: "7 tasks will be unlinked. The tasks themselves are kept."
  -> confirm -> deleteGoalAction(confirmed: true) -> unlink then delete (GR-6)
```

### Switch horizon
```
Click HorizonTabs tab
  -> navigate, preserving the anchor date
  -> PeriodComponent.resolve(newHorizon, anchorDate)
  -> new view renders for the resolved period
```

---

## Form Validation

One schema per input shape, shared client and server per XR-2. Client-side gives immediate feedback; server-side is authoritative.

| Form | Schema | Client behaviour |
|---|---|---|
| Task quick add | Task create | Submit disabled while the title is empty or over 200 characters |
| Task editor | Task update | Inline messages per field |
| Goal editor | Goal create/update | Parent options filtered to legal scopes; inline messages |
| Date jump | Date | Invalid dates rejected before navigation |
| Login | Login | Non-empty username, password minimum 12 characters. Credential failure surfaces as one undifferentiated message (AR-3) |

---

## Server Action Bindings

| Component | Server Action | Service method |
|---|---|---|
| LoginForm | `logInAction` | `AccountService.logIn` |
| LogoutButton | `logOutAction` | `AccountService.logOut` |
| TaskQuickAdd | `createTaskAction` | `TaskService.create` |
| TaskRow | `updateTaskAction` | `TaskService.update` |
| TaskRow checkbox | `setTaskCompleteAction` | `TaskService.setComplete` |
| TaskRow delete | `deleteTaskAction` | `TaskService.delete` |
| TaskList drag | `reorderTasksAction` | `TaskService.reorderWithinDay` |
| TaskRow date control | `moveTaskAction` | `TaskService.moveToDate` |
| TaskRow goal control | `linkTaskToGoalAction` | `TaskService.linkToGoal` |
| GoalEditorDialog | `createGoalAction`, `updateGoalAction` | `GoalService.create`, `.update` |
| GoalSummaryRow | `setGoalCompleteAction` | `GoalService.setComplete` |
| GoalEditorDialog parent | `setGoalParentAction` | `GoalService.setParent` |
| Goal delete | `deleteGoalAction` | `GoalService.delete` |

Every action calls exactly one service method, per the service boundary rules in `services.md`. No external API routes are needed in Unit 1 — export, the only external surface, arrives in Unit 3.

**Reads do not appear here.** Pages read through `PeriodSnapshotReader` directly, per the read/write asymmetry. Only mutations go through Server Actions.

---

## `data-testid` Convention

Format: `{component}-{element-role}`, with an identifier appended for repeated elements.

| Pattern | Example |
|---|---|
| Static element | `period-nav-today-button` |
| Repeated by entity | `task-row-{id}-checkbox` |
| Repeated by date | `month-day-cell-2026-08-05` |

Values are stable across renders and change only when an element's purpose changes. No auto-generated or index-based identifiers, since those shift when lists reorder — which for a drag-to-reorder task list would break tests on every interaction.

---

## Accessibility

| Concern | Approach |
|---|---|
| Semantic markup | Tabs use a tablist pattern; the month grid uses a table; task lists use lists |
| Keyboard | All interactive elements reachable and operable by keyboard. Drag-reorder has a keyboard alternative — move up and move down |
| Labels | Every input labelled. Icon-only buttons carry accessible names |
| Focus | Visible focus indicators. Dialogs trap focus and restore it on close |
| Status | Errors announced via a live region |
| Colour | Mood and completion never conveyed by colour alone; a shape or label always accompanies it |

**Not claimed**: WCAG conformance. Requirements NFR-5.2 states plainly that full validation needs manual testing with assistive technology and expert review, neither of which is in scope here. The measures above are sound practice, not a conformance claim.
