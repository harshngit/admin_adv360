# Advo360 Admin Console

Admin dashboard for Advo360, built with **React (JSX)**, **Tailwind CSS v4** and **Redux Toolkit**.

Every list page has search, status tabs, filters, sortable columns, row selection with bulk actions, a **kebab (⋮) menu on each row** and **pagination** (5 / 10 / 20 / 50 rows).

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in /dist
```

Node 20.19+ or 22.12+ is required (Vite 8).

## Tech stack

| Layer | Package |
| --- | --- |
| UI | react 19, react-dom |
| Styling | tailwindcss 4 + @tailwindcss/vite |
| State | @reduxjs/toolkit, react-redux |
| Routing | react-router-dom 7 |
| Icons | lucide-react |
| Build | vite 8 |

## Pages

| Group | Page | Row kebab actions |
| --- | --- | --- |
| — | Dashboard | Approve / reject from the verification queue, escalate / resolve SOS |
| People | Advocates (verification) | View, Edit, Approve, Put on hold, Reject, Delete |
| People | Clients | View, Edit, Suspend / Reactivate, Delete |
| People | Admin users | Resend invite, change role, Suspend access |
| Operations | SOS alerts | Call advocate, Escalate, Alert Bar Association, Resolve, False alarm |
| Operations | Cases | Mark disposed / Reopen |
| Operations | Moderation | Remove post, Dismiss report, Warn author |
| Legal data | Courts | Activate / Deactivate |
| Legal data | Court holidays 2027 | Confirm |
| Legal data | Bar associations | Send test SOS SMS, Activate |
| Legal data | Limitation rules | Approve rule, Request change |
| Legal data | Bare acts | Publish / Unpublish |
| Revenue | Subscriptions | Cancel renewal |
| Setup | Message templates (DLT) | Mark submitted, Mark approved |
| Setup | Integrations & accounts | Mark in progress / done |
| — | Settings | Support email, SOS escalation time, prices, grievance officer |

## Roles

Use the profile menu (top right) → **Preview as role** to switch between:

- **Super Admin**: everything
- **Verifier**: advocates, SOS, courts, holidays, bar associations, limitation rules, bare acts
- **Moderator**: clients, SOS, cases, moderation

Page access is set by `roles` on each entry in `src/config/resources.jsx`.

## Folder structure

```
src/
├── main.jsx                  # Redux Provider + app mount
├── App.jsx                   # Routes (generated from the resource config) + role guard
├── index.css                 # Tailwind import + brand colours + animations
├── config/
│   └── resources.jsx         # ⭐ One config per list page: columns, filters, form fields, kebab actions
├── components/
│   ├── ResourcePage.jsx      # Generic list page (tabs, search, filters, table, pagination, modals)
│   ├── layout/               # Layout, Sidebar (collapsible), Topbar
│   └── ui/                   # KebabMenu, Pagination, DataTable, Modal, ConfirmDialog, Badge, Toaster…
├── pages/                    # Dashboard, Settings, NotFound
├── store/
│   ├── index.js              # configureStore
│   └── slices/
│       ├── createResourceSlice.js   # CRUD + query (search/filter/sort/page) slice factory
│       ├── resources.js             # Creates one slice per resource
│       ├── uiSlice.js               # Sidebar + toasts
│       ├── authSlice.js             # Current user + role
│       └── settingsSlice.js
├── data/mockData.js          # Sample data (replace with API)
├── services/api.js           # fetch wrapper for the real backend
└── utils/helpers.js          # Formatting, filtering, CSV export
```

## Adding a new page

1. Add mock data (or an empty array) to `src/data/mockData.js` and register it in `src/store/slices/resources.js`.
2. Add a config object to `resources` in `src/config/resources.jsx` (path, columns, fields, filters, `rowActions`).

The route, sidebar link, table, kebab menu, pagination, add/edit form, delete confirm and CSV export are all generated from that config.

## Connecting the backend

Set `VITE_API_URL` in `.env`, then load data with `api.get()` from `src/services/api.js` and dispatch
`resourceActions('advocates').setItems(data)`. For server-side pagination, send `query.page`,
`query.pageSize`, `query.search`, `query.filters` and `query.sort` from the slice to your API.
