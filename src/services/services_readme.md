# 🌐 Services (`src/services/`)

Services handle communication with external APIs (primarily our backend).

---

## 📚 Libraries Used

| Library | Import | Purpose |
|---------|--------|---------|
| `fetch` | Built-in | HTTP requests to backend |

---

## 📁 Files

| File | Purpose |
|------|---------|
| `api.ts` | TypeScript API client for all backend communication |

---

## 🔧 api.ts

A class-based TypeScript API client that handles all HTTP requests to the backend.

### Configuration

```javascript
const API_BASE = 'http://localhost:8080/api';
```

Change this URL when deploying to production.

---

### Core Methods

| Method | Description |
|--------|-------------|
| `getToken()` | Gets JWT token from localStorage |
| `setToken(token)` | Saves JWT token to localStorage |
| `clearToken()` | Removes JWT token from localStorage |
| `request(endpoint, options)` | Base method for all API calls |

### request() Method

The core method that all other methods use:

```javascript
async request(endpoint, options = {}) {
  // 1. Build full URL
  const url = `${this.baseUrl}${endpoint}`;
  
  // 2. Set headers (Content-Type, Authorization)
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  // 3. Make fetch request
  const response = await fetch(url, { ...options, headers });
  
  // 4. 401 = session expired → clear token, fire 'auth:expired', throw "Session expired"
  //    ...except on /login, /register and /profile/password (CREDENTIAL_ENDPOINTS), where 401
  //    means wrong email/password: those fall through so the server's message is shown
  if (response.status === 401 && token && !CREDENTIAL_ENDPOINTS.has(endpoint)) { ... }

  // 5. Parse JSON response (non-JSON, e.g. a proxy's HTML 502, becomes a friendly error)
  const data = await response.json();
  
  // 6. Throw error if not OK
  if (!response.ok) throw new Error(data.error);
  
  return data;
}
```

---

### Authentication & Profile Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `register` | `email, password, name` | POST | `/register` | Create new account |
| `login` | `email, password` | POST | `/login` | Login and store token |
| `logout` | - | - | - | Clear stored token (local only) |
| `getProfile` | - | GET | `/profile` | Get current user info |
| `updateTheme` | `theme` | PUT | `/profile/theme` | Update theme preference |
| `updateAvatar` | `avatar` | PUT | `/profile/avatar` | Update avatar |
| `updateLanguage` | `language` | PUT | `/profile/language` | Update language preference |
| `changePassword` | `oldPassword, newPassword, confirmPassword` | PUT | `/profile/password` | Change password; stores the new token the server returns (other devices are logged out) |

---

### User Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getAllUsers` | - | GET | `/users` | List all users |
| `deleteUser` | `userId` | DELETE | `/users/:id` | Delete a user |
| `getDebtOverview` | - | GET | `/debt-overview` | User's debts across groups |
| `getDebtDetails` | `userId` | GET | `/debt-overview/:id` | What you and that user owe each other, per group, with the open expenses behind each |
| `getPaymentHistory` | - | GET | `/payment-history` | User's payment history |
| `clearPaymentHistory` | - | DELETE | `/payment-history` | Clear payment history |

---

### Group Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `createGroup` | `name, description, emoji` | POST | `/groups` | Create new group |
| `getGroups` | - | GET | `/groups` | List user's groups (in their own order) |
| `reorderGroups` | `groupIds` | PUT | `/groups/order` | Save the user's own group order (first shows first) |
| `getGroup` | `groupId` | GET | `/groups/:id` | Get single group |
| `updateGroup` | `groupId, name, description` | PUT | `/groups/:id` | Update group details |
| `deleteGroup` | `groupId` | DELETE | `/groups/:id` | Delete group |
| `addMember` | `groupId, userId` | POST | `/groups/:id/members` | Add user to group |
| `removeMember` | `groupId, memberId` | DELETE | `/groups/:id/members/:id` | Remove user |

---

### Expense Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `createExpense` | `groupId, amount, description, splitType, splitWith` | POST | `/groups/:id/expenses` | Create expense |
| `getExpenses` | `groupId` | GET | `/groups/:id/expenses` | List group expenses |
| `getExpense` | `groupId, expenseId` | GET | `/groups/:id/expenses/:id` | Get single expense |
| `getUnpaidExpenses` | `groupId` | GET | `/groups/:id/expenses/unpaid` | Get unpaid expenses |
| `deleteExpense` | `groupId, expenseId` | DELETE | `/groups/:id/expenses/:id` | Delete expense |
| `clearAllExpenses` | `groupId` | DELETE | `/groups/:id/expenses` | Clear all group expenses |

### createExpense Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `groupId` | `number` | Group ID |
| `amount` | `number` | Expense amount (auto-parsed to float) |
| `description` | `string` | What the expense was for |
| `splitType` | `string` | 'equal', 'exact', or 'percentage' |
| `splitWith` | `array` | For custom splits: `[{user_id, amount}]` |

---

### Expense Payment Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getExpensePayments` | `expenseId` | GET | `/expenses/:id/payments` | List payments on expense |
| `createExpensePayment` | `expenseId, amount, note` | POST | `/expenses/:id/payments` | Record payment |
| `deleteExpensePayment` | `paymentId` | DELETE | `/payments/:id` | Delete payment |
| `getGroupExpensePaymentStatuses` | `groupId` | GET | `/groups/:id/expense-payment-statuses` | Batch: payment status for all expenses |

---

### Settlement Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `createSettlement` | `groupId, paidTo, amount` | POST | `/groups/:id/settlements` | Record direct payment |
| `getSettlements` | `groupId` | GET | `/groups/:id/settlements` | List group settlements |
| `deleteSettlement` | `groupId, settlementId` | DELETE | `/groups/:id/settlements/:id` | Delete settlement |

---

### Balance Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getGroupBalances` | `groupId` | GET | `/groups/:id/balances` | Who owes whom in group |
| `getMyBalance` | `groupId` | GET | `/groups/:id/my-balance` | User's balance in group |

---

### Activity Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getGroupActivities` | `groupId, limit=50` | GET | `/groups/:id/activities` | Group activity feed |

---

### Suggestion Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getSuggestions` | - | GET | `/suggestions` | List all suggestions |
| `createSuggestion` | `content` | POST | `/suggestions` | Submit suggestion |
| `editSuggestion` | `suggestionId, content, type` | PUT | `/suggestions/:id` | Edit own suggestion |
| `deleteSuggestion` | `suggestionId` | DELETE | `/suggestions/:id` | Delete own suggestion |
| `voteSuggestion` | `suggestionId, voteType` | POST | `/suggestions/:id/vote` | Vote on suggestion |
| `removeVote` | `suggestionId` | DELETE | `/suggestions/:id/vote` | Remove vote |
| `getSuggestionVoters` | `suggestionId` | GET | `/suggestions/:id/voters` | Get voter list |
| `updateSuggestionStatus` | `suggestionId, status` | PUT | `/suggestions/:id/status` | Update status (admin) |
| `getSuggestionComments` | `suggestionId` | GET | `/suggestions/:id/comments` | Get comments |
| `createSuggestionComment` | `suggestionId, content` | POST | `/suggestions/:id/comments` | Add comment |
| `editSuggestionComment` | `suggestionId, commentId, content` | PUT | `/suggestions/:id/comments/:id` | Edit comment |
| `deleteSuggestionComment` | `suggestionId, commentId` | DELETE | `/suggestions/:id/comments/:id` | Delete comment |

---

### Currency Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getCurrencyRates` | `base='USD'` | GET | `/currency/rates` | Get exchange rates |
| `convertCurrency` | `from, to, amount` | GET | `/currency/convert` | Convert amount |
| `getCurrencyHistory` | `from, to, days=7` | GET | `/currency/history` | Historical rates |

---

### GopherStash Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getStashExpenses` | - | GET | `/stash` | Get all personal expenses |
| `createStashExpense` | `amount, description, category` | POST | `/stash` | Add personal expense |
| `updateStashExpense` | `id, amount, description, category` | PUT | `/stash/:id` | Edit personal expense |
| `deleteStashExpense` | `id` | DELETE | `/stash/:id` | Delete personal expense |
| `getStashSummary` | - | GET | `/stash/summary` | Total spent + category breakdown |
| `clearStashExpenses` | - | DELETE | `/stash` | Clear all personal expenses |

### GoWish Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getWishItems` | - | GET | `/wish` | Get all wishlist items |
| `lookupWish` | `url` | POST | `/wish/lookup` | Read a product link → `{status, name, price, currency, source}` |
| `createWishItem` | `name, why, link, cost` | POST | `/wish` | Add wishlist item |
| `updateWishItem` | `id, name, why, link, cost` | PUT | `/wish/:id` | Edit wishlist item |
| `deleteWishItem` | `id` | DELETE | `/wish/:id` | Delete wishlist item |

### GoWish Shared Group Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getWishLists` | - | GET | `/wish-lists` | Groups I'm a member of |
| `createWishList` | `name, description, emoji, memberIds` | POST | `/wish-lists` | Create a group (same options as a debt group) |
| `getWishList` | `id` | GET | `/wish-lists/:id` | Group with members |
| `updateWishList` | `id, name, description, emoji` | PUT | `/wish-lists/:id` | Edit a group |
| `addWishListMember` | `id, userId` | POST | `/wish-lists/:id/members` | Add a member |
| `removeWishListMember` | `id, userId` | DELETE | `/wish-lists/:id/members/:userId` | Remove a member or leave; returns `list_deleted` |
| `getWishListItems` | `id` | GET | `/wish-lists/:id/items` | Wishes in a group |
| `createWishListItem` | `id, name, why, link, cost` | POST | `/wish-lists/:id/items` | Add a wish |
| `updateWishListItem` | `id, itemId, name, why, link, cost` | PUT | `/wish-lists/:id/items/:itemId` | Edit a wish |
| `deleteWishListItem` | `id, itemId` | DELETE | `/wish-lists/:id/items/:itemId` | Delete a wish |

### GoCrumbs Methods

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getGoCrumbsPages` | - | GET | `/gocrumbs/pages` | My pages (tabs) of both work types, oldest first: `id`, `name`, `work_type`, `updated_at` |
| `getGoCrumbsPage` | `id: number` | GET | `/gocrumbs/pages/:id` | One page with all its inputs |
| `createGoCrumbsPage` | `input: GoCrumbsPageInput` | POST | `/gocrumbs/pages` | Create a page (`name` + inputs). Fails with the server's message at 15 pages of that work type or for a name already used there |
| `saveGoCrumbsPage` | `id: number, input: GoCrumbsPageInput` | PUT | `/gocrumbs/pages/:id` | Save or rename a page (inputs only, including `extra_pay` lines); the work type can't change |
| `deleteGoCrumbsPage` | `id: number` | DELETE | `/gocrumbs/pages/:id` | Delete a page |
| `calculateGoCrumbs` | `input: GoCrumbsInput, signal?: AbortSignal` | POST | `/gocrumbs/calculate` | Net pay and what is left for the given inputs, nothing is saved. Pass a signal to cancel an outdated request |

---

### Secret Santa Methods (organizers only)

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getSantaDefaults` | - | GET | `/santa/defaults` | The default email texts a first year starts with |
| `previewSanta` | `input: SantaPreviewInput` | POST | `/santa/preview` | One letter exactly as it would be sent (`from`, `to`, `subject`, `html`, `text`), from unsaved texts; nothing is drawn, saved or sent |
| `getSantaEvents` | - | GET | `/santa/events` | Every year, newest first, with participants (each with `address_status`), email texts and `my_recipient` (the caller's own person) |
| `createSantaEvent` | `input: SantaEventInput` | POST | `/santa/events` | New draft year |
| `recordSantaEvent` | `input: SantaEventInput` | POST | `/santa/events/record` | A past year drawn elsewhere; each participant needs `gives_to` (an email) |
| `updateSantaEvent` | `id, input: SantaEventInput` | PUT | `/santa/events/:id` | Edit a draft |
| `deleteSantaEvent` | `id` | DELETE | `/santa/events/:id` | Delete a year |
| `getSantaOrganizers` | - | GET | `/santa/organizers` | Who a test send can go to: each organizer's `email` and `name` |
| `testSendSanta` | `id, to` | POST | `/santa/events/:id/test-send` | Every letter to the organizer `to`, marked `[TEST]`, from a made-up draw; nothing saved |
| `checkSantaAddresses` | `id` | POST | `/santa/events/:id/check-addresses` | A short notice with no names to each participant whose address is unchecked or bounced; returns the year, `sent` and `failed` |
| `scanSantaBounces` | - | POST | `/santa/bounces/scan` | Reads the sending account's inbox for bounces to checks still waiting; `{read, bounced}` |
| `sendSanta` | `id` | POST | `/santa/events/:id/send` | Draw, lock and email everyone; `failed` lists names whose email didn't go out |
| `resendSanta` | `id, participantId` | POST | `/santa/events/:id/participants/:participantId/resend` | Email one person again, same name |

---

### Access Control Methods (Founder Only)

| Method | Parameters | HTTP | Endpoint | Description |
|--------|------------|------|----------|-------------|
| `getWhitelist` | - | GET | `/whitelist` | List whitelisted emails |
| `addToWhitelist` | `email` | POST | `/whitelist` | Add email to whitelist |
| `removeFromWhitelist` | `id` | DELETE | `/whitelist/:id` | Remove from whitelist |
| `getBlacklist` | - | GET | `/blacklist` | List blacklisted emails |
| `addToBlacklist` | `email, reason?` | POST | `/blacklist` | Add email to blacklist |
| `removeFromBlacklist` | `id` | DELETE | `/blacklist/:id` | Remove from blacklist |

---

## 📤 Response Format

All API responses follow this structure:

```javascript
{
  success: true,          // or false
  data: { ... },          // response payload
  message: "Success!",    // optional success message
  error: "Error message"  // only if success is false
}
```

---

## 🔄 Usage Pattern

```javascript
import api from '../services/api';

// In a component:
const loadGroups = async () => {
  try {
    const response = await api.getGroups();
    setGroups(response.data || []);
  } catch (err) {
    setError(err.message);
  }
};
```

---

## 🔐 Authentication Flow

```
1. User logs in: api.login(email, password)
2. Token saved: localStorage.setItem('token', token)
3. All future requests: Authorization: Bearer <token>
4. On logout: api.logout() → clears token
```

---

## 🚨 Error Handling

The `request()` method throws errors for non-OK responses:

```javascript
if (!response.ok) {
  throw new Error(data.error || 'Something went wrong');
}
```

Callers should wrap API calls in try/catch:

```javascript
try {
  await api.createExpense(groupId, amount, desc, 'equal');
} catch (err) {
  // err.message contains the error from backend
  setError(err.message);
}
```

---

## 📦 Export

```javascript
export const api = new ApiService();
export default api;
```

Both named and default exports are available:

```javascript
import api from '../services/api';        // default
import { api } from '../services/api';    // named
```
