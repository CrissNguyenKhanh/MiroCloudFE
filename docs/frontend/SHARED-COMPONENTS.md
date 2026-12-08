# CloudStay 2.0 — Shared UI Components Guide

> **Barrel Export:** `import { ... } from '../shared/ui'` (`src/shared/ui/index.js`)  
> **Usage Rule:** All teams (Khánh, Thạch, Hiền, Nam) should import from `src/shared/ui` instead of building duplicate modals, tables, badges, or form controls.

---

## 1. Actions & Navigation

### `Button` (`src/shared/ui/Button.jsx`)
Supports both `<button>` and React Router `<Link>` (`to` prop).
- **Props:** `variant` (`'primary' | 'navy' | 'accent' | 'copper' | 'outline' | 'ghost' | 'subtle' | 'danger'`), `size` (`'sm' | 'md' | 'lg'`), `loading`, `disabled`, `fullWidth`, `leftIcon`, `rightIcon`, `to`, `type = 'button'`, `className`.

### `IconButton` (`src/shared/ui/Button.jsx`)
- **Props:** `label` (**required** for `aria-label` & default `title`), `variant`, `size`, `loading`, `disabled`, `type = 'button'`, `className`.

### `Tabs` (`src/shared/ui/Tabs.jsx`)
- **Props:** `items = [{ value, label, icon?, count?, disabled? }]`, `value`, `onChange`, `ariaLabel = 'Chuyển mục'`.

### `Pagination` (`src/shared/ui/Pagination.jsx`)
Automatically hides when only one page exists (`!hasPrevious && !hasNext`).
- **Props:** `page = 1`, `limit = 20`, `total = null`, `itemCount = 0`, `onPageChange`, `ariaLabel = 'Phân trang'`.

### `Breadcrumb`, `SectionHeader`, `PageHeader` (`src/shared/ui/Typography.jsx`)
- **`Breadcrumb`:** `items = [{ label, to? }]`
- **`SectionHeader`:** `eyebrow`, `title`, `description`, `actions`
- **`PageHeader`:** `eyebrow`, `title`, `description`, `breadcrumbs`, `actions`, `meta`

---

## 2. Forms & Selection Controls

### `FormField` (`src/shared/ui/FormField.jsx`)
- **Props:** `label`, `htmlFor`, `hint`, `error`, `required = false`, `optionalLabel = ''`, `className`, `children`.
- Renders accessible inline error (`role="alert"`) and automatically suppresses `hint` while `error` is active.

### `Input`, `PasswordInput`, `Select`, `Textarea`, `SearchInput` (`src/shared/ui/Inputs.jsx`)
All ref-forwarded (`forwardRef`).
- **`Input`:** `leftIcon`, `rightElement`, `invalid = false`, `wrapperClassName`.
- **`PasswordInput`:** Built-in show/hide password toggle (`Hiện mật khẩu` / `Ẩn mật khẩu`) with `aria-pressed`.
- **`Select`:** Accepts `options = [{ value, label, disabled? }]` or `<option>` children, `invalid`.
- **`Textarea`:** `invalid`, `maxLength`, `showCount = false`, `value`.
- **`SearchInput`:** Built-in search icon + clear button (`onClear`, `aria-label="Xóa từ khóa tìm kiếm"`).

### `Checkbox`, `Switch` (`src/shared/ui/SelectionControls.jsx`)
- **`Checkbox`:** `label`, `description`, `checked`, `onChange`, `disabled`, `id`.
- **`Switch`:** Accessible `<button role="switch" aria-checked>` with `label`, `description`, `checked`, `onChange(nextBoolean)`, `disabled`, `id`.

---

## 3. Data Display & Feedback

### `Card`, `CardHeader`, `CardBody`, `CardFooter` (`src/shared/ui/Card.jsx`)
- **`Card`:** `padding = 'md'` (`'none' | 'sm' | 'md' | 'lg'`), `surface = 'default'` (`'default' | 'ivory' | 'navy'`).
- **`CardHeader`:** `title`, `subtitle`, `eyebrow`, `actions`.

### `Badge`, `StatusBadge`, `RoleBadge` (`src/shared/ui/Badges.jsx`)
- **`Badge`:** `tone` (`'neutral' | 'navy' | 'gold' | 'teal' | 'sage' | 'info' | 'success' | 'warning' | 'danger' | 'purple'`), `dot = false`.
- **`StatusBadge`:** Handles `active`, `locked`, `confirmed`, `pending`, `cancelled`, `completed`, `visible`, `hidden`, `sent`, `failed`, `unread`, `read` (`src/components/common/StatusBadge.jsx` re-exports/wraps this for compatibility).
- **`RoleBadge`:** Uses `ROLE_META` (`role`, `showApiCode = false`).

### `Avatar` (`src/shared/ui/Avatar.jsx`)
- **Props:** `src`, `name`, `email`, `size = 'md'` (`'xs' | 'sm' | 'md' | 'lg' | 'xl'`). Falls back to two-letter initials on missing or failed `src`.

### `StatCard` (`src/shared/ui/StatCard.jsx`)
- **Props:** `label`, `value`, `sublabel`, `icon`, `tone = 'navy'`, `loading = false`.

### `DataTable` (`src/shared/ui/DataTable.jsx`)
- **Props:**
  - `columns`: `[{ key, label, align?, headerClassName?, cellClassName?, render?: (row) => ReactNode }]`
  - `rows`, `rowKey = 'id'`, `loading`, `error`, `onRetry`, `emptyTitle`, `emptyMessage`, `emptyAction`, `onRowClick`, `caption`, `loadingRows = 5`.
- Automatically renders `SkeletonTable`, `ErrorState`, `EmptyState`, and horizontal `.ui-table-scroll` container.

### `Skeleton`, `SkeletonCards`, `SkeletonTable` (`src/shared/ui/Skeleton.jsx`)
- Loading placeholders used across dashboard KPI grids and tables.

### `EmptyState`, `ErrorState`, `FieldError`, `LoadingState` (`src/shared/ui/States.jsx`)
- Re-exports standardized state primitives from `src/components/common/States.jsx`.

---

## 4. Overlays, Menus & Layout Shells

### `Modal`, `ConfirmDialog`, `Drawer` (`src/shared/ui/Overlays.jsx`)
Backed by `useDialogAccessibility` (focus trap, initial focus, `Escape` close when not `closeDisabled`, focus restoration).
- **`Modal`:** `open`, `onClose`, `title`, `eyebrow`, `subtitle`, `size` (`'sm' | 'md' | 'lg'`), `closeDisabled`, `footer`.
- **`ConfirmDialog`:** Built on `Modal` for high-risk actions (lock user, change role, delete/cancel) with optional `details`, inline `error` alert, `tone = 'danger' | 'accent' | 'primary'`, `loading`.
- **`Drawer`:** `open`, `onClose`, `title`, `eyebrow`, `subtitle`, `side = 'right' | 'left'`, `size = 'sm' | 'md' | 'lg'`, `closeDisabled`, `footer`.

### `Dropdown`, `Tooltip` (`src/shared/ui/Dropdown.jsx`)
- **`Dropdown`:** Handles outside-click (`mousedown`) and `Escape` dismissal (`open`, `onClose`, `trigger`, `align = 'right' | 'left'`, `menuClassName`).
- **`Tooltip`:** Hover/focus accessible tooltip (`content`, `children`).

### Layout Shells
- **Public / Customer Layout:** `src/layouts/MainLayout.jsx` (`Header`, `Footer`, `<Outlet />`).
- **Role-Aware Dashboard Shell:** `src/shared/layouts/DashboardLayout.jsx` (`navGroups`, `portalTitle`, `navAriaLabel`, `enableAdminRealtime`). Used directly by `src/layouts/AdminLayout.jsx` and all Staff Portal routes.
- **Toast Context:** `useToast()` (`src/contexts/ToastContext.jsx`) renders bottom-right notifications cleanly without overlapping top navigation popovers.
