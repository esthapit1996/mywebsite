# 📄 Pages (`src/pages/`)

Pages are the main **route components** - each represents a full screen in the app.

---

## 📚 Libraries Used

| Library | Import | Purpose |
|---------|--------|---------|
| `react` | `useState, useEffect, useRef` | State and lifecycle hooks |
| `react-router-dom` | `useParams, useNavigate, Link` | Routing and navigation |
| `react-i18next` | `useTranslation` | Internationalization (EN + IT) |
| `recharts` | `PieChart, BarChart, LineChart, ...` | Charts for GopherStash & currency |
| `api` | `../services/api` | Backend API calls |
| `useAuth` | `../context/AuthContext` | Authentication state |
| `useCurrency` | `../context/CurrencyContext` | Currency formatting |
| `useTheme` | `../context/ThemeContext` | Theme management |

---

## 📁 Pages Overview

| Page | Route | Auth Required | Description |
|------|-------|---------------|-------------|
| `Login.tsx` | `/login` | ❌ | User login form |
| `Register.tsx` | `/register` | ❌ | User registration form |
| `Dashboard.tsx` | `/` | ✅ | Home - groups list, debt overview, GoCrumbs and GopherStash cards |
| `GroupDetail.tsx` | `/groups/:id` | ✅ | Single group - expenses, balances, settle |
| `GopherStash.tsx` | `/stash` | ✅ | Personal expense tracker with charts |
| `GoWish.tsx` | `/wish` | ✅ | Shared wish groups + personal wishlist |
| `GoWishList.tsx` | `/wish/lists/:id` | ✅ | One shared wish group: a wish section per member |
| `GoCrumbs.tsx` | `/gocrumbs` | ✅ | Monthly "what's left" calculator with German tax |
| `PaymentHistory.tsx` | `/payment-history` | ✅ | User's payment history |
| `Suggestions.tsx` | `/suggestions` | ✅ | Feature suggestion box with voting & comments |
| `CurrencyConverter.tsx` | `/currency` | ✅ | Currency converter tool with trend chart |
| `CurrencyPicker.tsx` | `/currency-picker` | ✅ | Display currency selection |
| `Community.tsx` | `/community` | ✅ | All members with special titles |
| `Members.tsx` | `/members` | ✅ | User management + whitelist/blacklist (founder) |
| `Settings.tsx` | `/settings` | ✅ | Profile, avatar, password, language |
| `SecretSanta.tsx` | `/secret-santa` | ✅ (organizers) | Secret Santa years: participants, test send, draw & send, resend |

---

## 🔧 Login.jsx

Simple login form with email/password.

### State

| State | Type | Purpose |
|-------|------|---------|
| `email` | `string` | Email input value |
| `password` | `string` | Password input value |
| `error` | `string` | Error message to display |
| `loading` | `boolean` | Disable button while logging in |

### Flow

```
1. User enters email & password
2. Submit calls useAuth().login()
3. On success: redirect to /
4. On error: show error message
```

---

## 🔧 Register.jsx

Registration form with name, email, password.

### State

| State | Type | Purpose |
|-------|------|---------|
| `name` | `string` | Name input |
| `email` | `string` | Email input |
| `password` | `string` | Password input |
| `error` | `string` | Error message |
| `loading` | `boolean` | Submitting |

### Flow

1. Register, then log in automatically
2. The language and theme picked on this page are saved to the new account (it starts with the defaults, which login applies)

### Validation

- Email must be whitelisted (backend check)

---

## 🔧 Dashboard.tsx

Main landing page after login.

### State

| State | Type | Purpose |
|-------|------|---------|
| `groups` | `array` | User's groups |
| `loading` | `boolean` | Initial load state |
| `showModal` | `boolean` | Create group modal |
| `debtOverview` | `array` | Who owes whom summary |
| `newGroupName` | `string` | New group form |
| `newGroupDesc` | `string` | New group description |
| `newGroupEmoji` | `string` | Selected emoji |

### Features

| Feature | Description |
|---------|-------------|
| **Debt Overview** | Per-person debts across all groups, summed from each group's simplified balances (the group pages' who-pays-whom), so the dashboard always matches the groups. The title shows your net total: (You owe X in total) in red, (You are owed X in total) in green, or (All debts settled). Expanding a person lists the amount per group (opens the group) and, under it, the open expenses between you two in that group, newest first, with their date and what is left of the share (each opens the expense). When the group's simplification routes debts through other members, the expenses don't add up to the group amount and a note says so |
| **Feature cards** | GoCrumbs card, then the GopherStash card, below the debt overview; each opens its page (`FeatureCard`) |
| **My Groups** | All groups the user belongs to, in their own order (`SortableGroupList`). Tap a group to open it; hold it (~0.3 s) and drag up or down to reorder, on touch and mouse; Alt + ↑/↓ moves the focused group. The new order shows at once and is saved per user (`PUT /groups/order`); if saving fails the old order comes back with an error |
| **Create Group** | Modal with name, description, emoji picker, member selection |

### Key Functions

| Function | Description |
|----------|-------------|
| `loadGroups()` | Fetches user's groups from API |
| `reorderGroups(next)` | Shows the new group order, saves it, restores the old one on failure |
| `loadDebtOverview()` | Fetches overall debt summary |
| `handleCreateGroup()` | Creates new group with selected members |

---

## 🔧 GroupDetail.jsx

The most complex page - manages a single group's expenses.

### URL Parameter

- `:id` - Group ID from URL

### State (simplified)

| State | Type | Purpose |
|-------|------|---------|
| `group` | `object` | Group details with members |
| `expenses` | `array` | All expenses in group |
| `balances` | `array` | Who owes whom |
| `myBalance` | `number` | Current user's balance |
| `activeTab` | `string` | 'expenses' \| 'balances' \| 'history' |
| `activities` | `array` | Activity feed |

### Modals

| Modal | Purpose |
|-------|---------|
| `showExpenseModal` | Add new expense |
| `showSettleModal` | Record a settlement |
| `showMemberModal` | Add member to group |
| `showExpenseDetailModal` | View expense + record payments |

### Expense Form State

| State | Type | Purpose |
|-------|------|---------|
| `expenseAmount` | `string` | Amount input |
| `expenseDesc` | `string` | Description |
| `splitType` | `string` | 'equal' \| 'percentage' |
| `expenseCurrency` | `string` | Input currency (converted to EUR) |
| `memberSplits` | `object` | Custom split percentages |
| `isEditingExpense` / `editingExpenseId` | `boolean` / `number` | Edit mode; reset whenever the modal closes |
| `formError` | `string` | Errors from the expense / settle modals, shown inside them |
| `saving` | `boolean` | A save is in flight; save buttons are disabled so double clicks can't create duplicates |

Percentage presets use `evenPercentShares()` / `othersPayShares()`, which always add up to exactly 100 (3 people → 33.4 / 33.3 / 33.3); totals are compared with `isHundred()` (±0.01).

### Tab Content

| Tab | Content |
|-----|---------|
| **Expenses** | List of all expenses with payer, amount, description |
| **Balances** | Who owes whom in this group |
| **History** | Activity feed (settlements, expenses, etc.) |

### Key Functions

| Function | Description |
|----------|-------------|
| `loadData()` | Parallel fetch: group, expenses, balances, activities |
| `handleAddExpense()` | Creates or edits an expense with splits |
| `handleSettle()` | Records direct payment |
| `handleMakePayment()` / `handlePayMyShare()` | Records a partial expense payment / pays the rest of my share |
| Receipt "Add as expenses" | Validates every item group, converts amounts to EUR if another currency is selected, then creates the expenses. If one fails midway, the items already added are unticked so a retry can't duplicate them |

---

## 🔧 PaymentHistory.jsx

Shows all payments the user has made or received.

### State

| State | Type | Purpose |
|-------|------|---------|
| `payments` | `array` | Payment history items |
| `loading` | `boolean` | Loading state |
| `error` | `string` | Error message |

### Payment Types Shown

- Expense payments (partial repayments)
- Settlements (direct payments)

---

## 🔧 Suggestions.jsx

Feature suggestion box with voting.

### State

| State | Type | Purpose |
|-------|------|---------|
| `suggestions` | `array` | All suggestions with vote counts |
| `newSuggestion` | `string` | New suggestion input |
| `loading` | `boolean` | Loading state |

### Features

| Feature | Description |
|---------|-------------|
| **Submit** | Users can submit up to 20 suggestions (800 chars each) |
| **Vote** | Upvote others' suggestions (anonymous) |
| **Delete** | Delete your own suggestions |
| **Status** | Admin can mark as planned/completed/rejected |

---

## 🔧 CurrencyConverter.jsx

Standalone currency converter with historical charts.

### State

| State | Type | Purpose |
|-------|------|---------|
| `amount` | `string` | Amount to convert |
| `fromCurrency` | `string` | Source currency |
| `toCurrency` | `string` | Target currency |
| `result` | `number` | Conversion result |
| `historyData` | `array` | Historical rate data |
| `historyPeriod` | `number` | 7, 30, 90, or 365 days |

### Features

| Feature | Description |
|---------|-------------|
| **Live Conversion** | Real-time conversion with live rates |
| **Swap** | Quick swap from/to currencies |
| **Trend Chart** | Historical rate chart (7D/1M/3M/1Y) |
| **25 Currencies** | Comprehensive currency support |

### Data Sources

| API | Purpose | Cache TTL |
|-----|---------|-----------|
| open.er-api.com | Live exchange rates | 1 hour |
| frankfurter.app | Historical rates | 24 hours |

---

## 🔄 Common Patterns

### Loading State Pattern

```jsx
if (loading) {
  return (
    <div className="loading-container">
      <div className="spinner" />
      <p>Loading...</p>
    </div>
  );
}
```

### Error Handling Pattern

```jsx
try {
  const response = await api.someCall();
  setData(response.data);
} catch (err) {
  setError(err.message || 'Something went wrong');
}
```

### Form Submit Pattern

```jsx
const handleSubmit = async (e) => {
  e.preventDefault();
  setLoading(true);
  try {
    await api.createSomething(data);
    closeModal();
    refreshData();
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
};
```

### Modal Pattern

```jsx
{showModal && (
  <div className="modal-overlay" onClick={() => setShowModal(false)}>
    <div className="modal" onClick={e => e.stopPropagation()}>
      <div className="modal-header">
        <h3>Title</h3>
        <button onClick={() => setShowModal(false)}>×</button>
      </div>
      <div className="modal-body">
        {/* Content */}
      </div>
      <div className="modal-footer">
        <button onClick={() => setShowModal(false)}>Cancel</button>
        <button onClick={handleSubmit}>Submit</button>
      </div>
    </div>
  </div>
)}
```

---

## 🎨 Styling

All pages use CSS classes from `index.css`:

| Class | Purpose |
|-------|---------|
| `.container` | Page wrapper with max-width |
| `.card` | Content cards with shadows |
| `.form-group` | Form field wrapper |
| `.form-input` | Text inputs |
| `.form-select` | Dropdown selects |
| `.btn` | Buttons (primary, secondary, danger) |
| `.modal-overlay` | Modal background |
| `.modal` | Modal container |
| `.alert` | Error/success messages |
| `.empty-state` | "No data" placeholders |

---

## 🔧 GopherStash.tsx

Personal expense tracker with category breakdown and chart views.

### State (key)

| State | Type | Purpose |
|-------|------|---------|
| `summary` | `StashSummary \| null` | Total spent + category breakdown |
| `expenses` | `StashExpense[]` | All personal expenses |
| `amount` | `string` | New expense amount input |
| `description` | `string` | New expense description |
| `category` | `string` | Selected category |
| `chartView` | `'pills' \| 'pie' \| 'bar'` | Category breakdown view mode (default: pie) |

### Categories (13)

| Key | Icon | Key | Icon |
|-----|------|-----|------|
| (none) | 📝 | entertainment | 🎬 |
| food | 🍔 | health | 🏥 |
| drinks | 🍻 | bills | 💡 |
| transport | 🚗 | gas | ⛽ |
| shopping | 🛒 | travel | ✈️ |
| restaurant | 🍽️ | online_shopping | 🛍️ |
| other | 📦 | | |

### Chart Views

| View | Component | Description |
|------|-----------|-------------|
| **Pills** (📋) | CSS pills | Category badges with amount + percentage |
| **Pie** (🥧) | recharts `PieChart` | Pie chart with emoji + % labels, no tooltip |
| **Bar** (📊) | recharts `BarChart` | Horizontal bars with value + % labels, no tooltip |

### Features

| Feature | Description |
|---------|-------------|
| **Add Expense** | Amount + description + category + currency picker |
| **Edit Expense** | ✎ button on each history row reopens the modal pre-filled |
| **Receipt Scanner** | Upload photo → AI extracts items → auto-fill. Amount = item sum, or the receipt total when it's lower (a discount the AI left out of the items), via `receiptAmount()` |
| **Category Breakdown** | Three chart views (pills/pie/bar, default: pie) |
| **Currency Conversion** | Enter amount in any currency, auto-convert to EUR |
| **Clear All** | Delete all personal expenses with confirmation |
| **Default Description** | If empty, backend defaults to capitalized category name |

---

## 🔧 GoWish.tsx

Opened from the user dropdown menu (⭐ GoWish). Two sections:

1. **👥 Shared Wishes** (top): the shared wish groups you belong to, each with member avatars, wish count and total. Click one to open `GoWishList`. **+ New Group** has the same options as creating a debt group (icon, name, description, members), then opens the new group. Each group shows its icon and description. These are separate from debt groups.
2. **⭐ My Wishes**: your personal wishlist, rendered by `WishBoard`.

## 🔧 GoWishList.tsx

One shared wish group (`/wish/lists/:id`). Each member has their own section of wishes.

| Feature | Description |
|---------|-------------|
| **Sections** | One compact `WishBoard` per member (yours first). You add wishes only to your own section; any member can edit or delete any wish |
| **Group total** | Sum of priced wishes across all sections + wish count, under the member chips |
| **Members** | Chips under the title; the members modal adds users (from `getAllUsers`), removes members, or leaves |
| **Leave / Remove** | The member's wishes in this group are deleted with them; if the last member leaves, the group is deleted (confirmations warn about this) |
| **Edit group** | ✎ button next to the title: icon, name (max 64) and description (max 128); the description shows under the title |

## 🔧 GoCrumbs.tsx

Opened from the 🧮 GoCrumbs card on the home page. Enter your gross income and expenses and see what is left each month. The tax maths runs in the backend; this page only collects inputs and shows the answer.

| Feature | Description |
|---------|-------------|
| **Pages** | Budgets are named pages, shown as tabs (e.g. "January", "After the raise"). The work type buttons above the tabs switch between the employee and the Werkstudent tabs: a page's work type is fixed when it is created, and each work type has up to 15 pages (`MAX_PAGES`; "+" is disabled at 15 and the line under the tabs says why). The tab row scrolls sideways on narrow screens and keeps the open tab in view; "+" stays outside it. Route: `/gocrumbs/:pageId`. `/gocrumbs` (optionally `?type=fte` or `?type=werkstudent`) opens the most recently saved page of that work type; an unknown page ID goes back to it |
| **New page** | "+" asks for a name (up to 40 characters, unique per work type ignoring case; the server's error is shown in the dialog) and whether to **copy the current page** (default) or **start blank**. A copy takes the form as shown: unsaved changes go into the new page and the open page keeps its last saved version (the dialog says so). Leaving for a blank page asks about unsaved changes as usual |
| **Unsaved budget** | A work type without pages shows a "Not saved yet" tab with an empty form, so numbers can be tried first. Its Save button reads "Save as page" and asks for a name |
| **Rename / Delete** | Next to the page count. Rename saves only the new name with the page's last saved inputs, so unsaved edits stay unsaved. Delete asks first, then opens the latest remaining page of that work type, or the unsaved budget |
| **Form** | Work situation (full-time employee or Werkstudent), income (employees: gross per month or year plus side income; Werkstudenten: hourly wage and hours per month or week, with a warning above 20 hours a week), extra pay (employees only: flat monthly lines such as on-call, each taxable or tax-free; 20 lines at most), tax settings (class, federal state, children, church tax; employees also Zusatzbeitrag and under 23, which change nothing for a Werkstudent, who pays no health or care insurance, and stay saved while hidden) and monthly expenses (rent, savings, subscriptions, other lines; 50 lines at most) |
| **Live result** | Every edit is sent to `POST /gocrumbs/calculate` after 400 ms of quiet. The previous request is cancelled and a sequence number drops answers from older requests, so a slow response can't overwrite a newer one. The shown result is dimmed (on the page and in the phone bar) whenever it was calculated from other inputs than the form shows: while waiting for the next calculation, while a calculation is blocked, or after one failed |
| **Result card** | Gross (with the taxed and tax-free extra pay shown separately), each deduction, net, expenses (a closed dropdown; opening it lists rent, savings and every subscription and other expense line by name, taken from the input the shown result was calculated from, so it always adds up to the total) and "Left this month" (red "Over budget by" when negative), effective tax rate, savings rate, a donut of where the money goes, translated notes (Minijob, Midijob, ceilings, ...) and the tax-year disclaimer with what is not included |
| **Work types** | A page's work type decides which income fields are shown and count: gross, side income and extra pay for an employee, hourly wage and hours for a Werkstudent (with the Werkstudent rules shown above the inputs). The API stores both sets, so the hidden one is still sent as loaded. Extra pay lines without a name are left out of the request on a Werkstudent page (they can't be saved there). The Werkstudent's monthly gross is wage × hours (weekly hours × 52/12) and is shown under the inputs |
| **Saving** | A saved page saves itself (`PUT /gocrumbs/pages/:id`) 1.5 s after the last edit (`AUTOSAVE_MS`), when something changed and the input is valid (no unreadable amount, no line with an amount but no name, an income entered). Saves run one after another, so an older save never lands after a newer one, and a rename waits for any save already on its way. A failed save shows its error and is tried again on the next edit. Only inputs are saved; results are always recalculated. An unsaved budget has no page yet, so it keeps a "Save as page" button (top and end of the form) that asks for a name. The save status ("Saving...", "Saved", the error, or "You have unsaved changes" for changes autosave can't save) is shown inline at the top and the end of the form, never as an alert above it, the status line keeps its height while empty, and on phones the header actions always sit on their own row: anything that changes height above the form would move the fields under the user's finger. Leaving or switching tabs or work types inside the app (links, tabs, user menu, browser back button) first saves a saved page's pending changes; changes that can't be saved ask first via `useBlocker` and a confirm dialog. Closing the browser tab with changes not yet saved warns via `beforeunload`. Editing the URL by hand can't be blocked |
| **Amounts** | `MoneyInput` is a text input that accepts `4000,50`, `4.000,50`, `4,000.50` and `4000.5`, and ignores letters. A dot or comma followed by exactly three digits is a thousands separator (`1,200` and `1.200` are 1200). Empty counts as 0. An amount that can't be read (such as `1,2,3`) blocks calculating and saving and shows an error, instead of counting as 0. Values are rounded to whole cents (as the database stores them) and clamped to the API's ranges |
| **Currency** | Always EUR, formatted `de-DE`. It does not use `formatAmount`, so the display-currency setting never converts tax figures |
| **Layout** | Two columns on desktop with a sticky result card. On phones one column plus a sticky bar that shows "Left this month" and scrolls to the result |
| **Language** | English only for now (`gocrumbs.*` keys exist only in `en.json`; Italian falls back to English) |

Limits (including `MAX_PAGES` and `MAX_PAGE_NAME`), the calculation and autosave delays (`CALC_DEBOUNCE_MS`, `AUTOSAVE_MS`) and the federal-state list are in `src/constants/gocrumbs.ts`. The display name is the `gocrumbs.name` translation, so renaming the feature means changing it and `GOCRUMBS_ROUTE`.

## 🔧 WishBoard.tsx (component)

Shared by both pages: total, wish list and add/edit modal. The parent owns the items and passes `onCreate` / `onUpdate` / `onDelete`. Without `onCreate` there is no add button (another member's section). With `compact`, it renders as a single card with a one-line total (member sections).

| Feature | Description |
|---------|-------------|
| **Total Cost** | Sum of priced items + item count (and how many have no price) |
| **Add / Edit Wish** | Modal with Name (required, max 64), Why (max 128), Link and Cost (all optional); character counters for Name and Why |
| **AI autofill (add only)** | Top of the Add modal: paste a product link → **Get info** fills name, link and cost (shop data first, AI fallback). Clear messages when a shop blocks reading, has no product data, can't be opened, or the user's daily AI limit is reached (`limit` status / `ai_limit` flag). Below it: "OR write the information yourself" |
| **Cost currency** | Entered in the user's display currency (EUR if its rate isn't loaded), converted to EUR on save. When editing, an untouched cost keeps its exact EUR value |
| **Links** | Shown as the hostname, open in a new tab; only `http(s)` links are rendered (also enforced by the backend) |
| **Delete** | Remove an item with confirmation |

---

## 🔧 Community.tsx

Displays all registered users with special titles for select members.

### Special Titles

| Email | Title | Emoji | Color |
|-------|-------|-------|-------|
| `evansthapit20@gmail.com` | Founder | 👑 | Gold |
| `e.ivanishcheva@yandex.ru` | Trailblazer | 🚀 | Purple |
| `beghettirocce@gmail.com` | Mafia Boss | 🤌 | Red |

Default members get the "Gopher" title with 🐹.

---

## 🔧 Members.tsx

User management page with access control (founder only).

### Tabs

| Tab | Access | Description |
|-----|--------|-------------|
| **Members** | All users | View/delete registered users |
| **Whitelist** | Founder only | Manage approved registration emails |
| **Blacklist** | Founder only | Manage blocked emails with reasons |

---

## 🔧 Settings.tsx

Profile and preferences page.

### Features

| Feature | Description |
|---------|-------------|
| **Avatar** | Pick from emoji avatars via AvatarPicker modal |
| **Change Password** | Old + new + confirm, min 6 chars |
| **Delete Account** | With confirmation modal |
| **Language** | Switch between English and Italian |
| **Currency** | Navigate to CurrencyPicker page |

---

## 🔧 CurrencyPicker.tsx

Full-page currency selection (25 currencies).

Displays all currencies in a grid. Selecting one updates the display currency app-wide and navigates back.

---

## 🔧 SecretSanta.tsx

Only for organizers: the menu item and the page need `user.can_secret_santa` (anyone else is sent to `/`), and the backend answers `404` to them anyway.

- **Years** (newest first) with a status badge: `draft`, `sent` or `recorded`. Each lists its participants; a sent year shows per person whether their email went out, with **Resend** (same name again).
- **New year** starts from the latest year's people, budget, wishlist link and email texts, one year later (the very first year starts from `GET /santa/defaults`). **Record a past year** adds a "gave to" picker per person, for a draw made outside the app (nothing is emailed; the next draw just avoids those pairs).
- **Email texts** (in the form, under ✉️ Email): subject, message, rules (one per line) and meme link, with the placeholders `{name}`, `{recipient}`, `{year}`, `{budget}`, `{wishlist}` explained above them. They lock with the year once it's sent.
- **Draft actions:** Edit, **Preview**, **Test send**, **Check addresses** and **Draw & send**.
- **Check addresses:** each person in a draft shows their address check: 📭 not checked, ⏳ checking, ✓ works, or ✗ bounced with the mail server's answer under their email. The button (with how many to check) asks first (`SantaConfirmModal`, listing who gets the short no-names notice), then sends it to the unchecked and bounced ones. While any address is ⏳, the page reads the inbox for bounces every 20 s (`scanSantaBounces`); an address shows ✓ once no bounce came for 2 minutes. If reading fails, polling stops and **Look for bounces** tries again. Checks are kept by email, so a new year starts with last year's (for 60 days).
- **Test send** (`SantaTestSendModal`): pick which organizer gets every letter (the logged-in one is picked first; the list comes from `GET /santa/organizers`). The letters are marked `[TEST]` and use a made-up draw; nothing is saved. Only organizers are offered, and the backend refuses anyone else. The form has its own **Preview** too, for texts not saved yet.
- **Confirm pop-up** (`SantaConfirmModal`): Draw & send, Resend and Check addresses only act after it. It shows the subject and everyone who gets an email, says the draw can't be redone, and its button names the count ("Send to 6 people"). For Draw & send it also lists bounced addresses (Send stays disabled until they're fixed) and ones not checked yet (a warning only). When a send or resend fails, the page reloads the years, since the server may have drawn the year anyway (e.g. the response was lost).
- **Preview** (`SantaPreviewModal`): pick whose email to look at; the server renders it with the code that sends it (`POST /santa/preview`) and the page shows From, To, Subject, the HTML in a frame (white page, no scripts, grown to fit) and the plain-text version. The recipient is another participant picked at random, labelled as a made-up pairing; with fewer than two named people it uses Alex and Sam.
- **Secrecy:** the API never sends the draw. `my_recipient` (the organizer's own person) stays hidden until **Show my person** is tapped.
- Styles: the `santa-*` classes at the end of `index.css`. On phones each participant row in the form stacks: name and ×, then email, then "gave to".
