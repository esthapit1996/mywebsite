import type {
  ApiResponse,
  User,
  LoginResponse,
  Group,
  Expense,
  ExpensePayment,
  PaymentHistoryItem,
  Settlement,
  BalancesResponse,
  MyBalanceResponse,
  DebtOverviewItem,
  DebtDetailItem,
  Activity,
  Suggestion,
  SuggestionsResponse,
  Voter,
  SuggestionComment,
  CurrencyRatesResponse,
  CurrencyConvertResponse,
  CurrencyHistoryResponse,
  SplitWith,
  WhitelistEntry,
  BlacklistEntry,
  StashExpense,
  StashSummary,
  WishItem,
  WishLookupResult,
  WishList,
  GoCrumbsInput,
  GoCrumbsPage,
  GoCrumbsPageInput,
  GoCrumbsPageSummary,
  GoCrumbsResult,
  SantaEmailContent,
  SantaEvent,
  SantaEventInput,
  SantaCheckResult,
  SantaScanResult,
  SantaOrganizer,
  SantaPreview,
  SantaPreviewInput,
  SantaSendResult,
  SantaTestSendResult,
} from '../types';

// API Configuration
// Uses production URL on deployed site, localhost for development
const API_BASE = import.meta.env.PROD 
  ? 'https://gopherdebt-api.fly.dev/api'
  : 'http://localhost:8080/api';

interface RequestOptions extends RequestInit {
  headers?: Record<string, string>;
}

// Endpoints that answer 401 for wrong credentials rather than an expired session
const CREDENTIAL_ENDPOINTS = new Set(['/login', '/register', '/profile/password']);

class ApiService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE;
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  setToken(token: string): void {
    localStorage.setItem('token', token);
  }

  clearToken(): void {
    localStorage.removeItem('token');
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      ...options.headers,
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers,
        cache: 'no-store',
      });
    } catch (err) {
      // Network error — server unreachable, DNS failure, CORS blocked, etc.
      throw new Error('Unable to reach the server. Please check your connection and try again.');
    }

    // 401 means the session is gone, except on endpoints where it means "wrong email/password":
    // those fall through so the server's message ("Current password is incorrect") is shown
    if (response.status === 401 && token && !CREDENTIAL_ENDPOINTS.has(endpoint)) {
      this.clearToken();
      window.dispatchEvent(new CustomEvent('auth:expired'));
      throw new Error('Session expired. Please log in again.');
    }

    // Try to parse the response as JSON
    let data: ApiResponse<T>;
    try {
      data = await response.json();
    } catch {
      // Non-JSON response — Render 502/504 HTML pages, etc.
      if (response.status >= 500) {
        throw new Error('Server is temporarily unavailable. Please try again in a moment.');
      }
      throw new Error(`Unexpected response (${response.status}). Please try again.`);
    }

    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong');
    }

    return data;
  }

  // Auth
  async register(email: string, password: string, name: string): Promise<ApiResponse> {
    return this.request('/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
  }

  async login(email: string, password: string): Promise<ApiResponse<LoginResponse>> {
    const response = await this.request<LoginResponse>('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (response.data?.token) {
      this.setToken(response.data.token);
    }
    return response;
  }

  logout(): void {
    this.clearToken();
  }

  async getProfile(): Promise<ApiResponse<User>> {
    return this.request<User>('/profile');
  }

  async updateTheme(theme: string): Promise<ApiResponse> {
    return this.request('/profile/theme', {
      method: 'PUT',
      body: JSON.stringify({ theme }),
    });
  }

  async updateAvatar(avatar: string): Promise<ApiResponse> {
    return this.request('/profile/avatar', {
      method: 'PUT',
      body: JSON.stringify({ avatar }),
    });
  }

  async updateLanguage(language: string): Promise<ApiResponse> {
    return this.request('/profile/language', {
      method: 'PUT',
      body: JSON.stringify({ language }),
    });
  }

  // Changing the password logs out every other device; the server returns a new token for this one
  async changePassword(oldPassword: string, newPassword: string, confirmPassword: string): Promise<ApiResponse<{ token?: string }>> {
    const response = await this.request<{ token?: string }>('/profile/password', {
      method: 'PUT',
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword, confirm_password: confirmPassword }),
    });
    if (response.data?.token) {
      this.setToken(response.data.token);
    }
    return response;
  }

  async getAllUsers(): Promise<ApiResponse<User[]>> {
    return this.request<User[]>('/users');
  }

  async deleteUser(userId: number): Promise<ApiResponse> {
    return this.request(`/users/${userId}`, { method: 'DELETE' });
  }

  async getDebtOverview(): Promise<ApiResponse<DebtOverviewItem[]>> {
    return this.request<DebtOverviewItem[]>('/debt-overview');
  }

  async getDebtDetails(userId: number): Promise<ApiResponse<DebtDetailItem[]>> {
    return this.request<DebtDetailItem[]>(`/debt-overview/${userId}`);
  }

  async getPaymentHistory(): Promise<ApiResponse<PaymentHistoryItem[]>> {
    return this.request<PaymentHistoryItem[]>('/payment-history');
  }

  async clearPaymentHistory(): Promise<ApiResponse> {
    return this.request('/payment-history', { method: 'DELETE' });
  }

  // Groups
  async createGroup(name: string, description: string, emoji: string = '💰'): Promise<ApiResponse<Group>> {
    return this.request<Group>('/groups', {
      method: 'POST',
      body: JSON.stringify({ name, description, emoji }),
    });
  }

  async getGroups(): Promise<ApiResponse<Group[]>> {
    return this.request<Group[]>('/groups');
  }

  // Saves the caller's own order of their groups (first id shows first); others keep theirs
  async reorderGroups(groupIds: number[]): Promise<ApiResponse> {
    return this.request('/groups/order', {
      method: 'PUT',
      body: JSON.stringify({ group_ids: groupIds }),
    });
  }

  async getGroup(groupId: number | string): Promise<ApiResponse<Group>> {
    return this.request<Group>(`/groups/${groupId}`);
  }

  async deleteGroup(groupId: number | string): Promise<ApiResponse> {
    return this.request(`/groups/${groupId}`, {
      method: 'DELETE',
    });
  }

  async updateGroup(groupId: number | string, name: string, description: string): Promise<ApiResponse<Group>> {
    return this.request<Group>(`/groups/${groupId}`, {
      method: 'PUT',
      body: JSON.stringify({ name, description }),
    });
  }

  async addMember(groupId: number | string, userId: number): Promise<ApiResponse> {
    return this.request(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    });
  }

  async removeMember(groupId: number | string, memberId: number): Promise<ApiResponse> {
    return this.request(`/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
    });
  }

  // Expenses
  async createExpense(
    groupId: number | string,
    amount: number | string,
    description: string,
    splitType: string,
    splitWith: SplitWith[] = [],
    paidBy?: number
  ): Promise<ApiResponse<Expense>> {
    const body: Record<string, unknown> = {
      amount: parseFloat(String(amount)),
      description,
      split_type: splitType,
      split_with: splitWith,
    };
    if (paidBy) {
      body.paid_by = paidBy;
    }
    return this.request<Expense>(`/groups/${groupId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getExpenses(groupId: number | string): Promise<ApiResponse<Expense[]>> {
    return this.request<Expense[]>(`/groups/${groupId}/expenses`);
  }

  async getUnpaidExpenses(groupId: number | string): Promise<ApiResponse<Expense[]>> {
    return this.request<Expense[]>(`/groups/${groupId}/expenses/unpaid`);
  }

  async getExpense(groupId: number | string, expenseId: number | string): Promise<ApiResponse<Expense>> {
    return this.request<Expense>(`/groups/${groupId}/expenses/${expenseId}`);
  }

  async updateExpense(
    groupId: number | string,
    expenseId: number | string,
    amount: number | string,
    description: string,
    splitType: string,
    splitWith: SplitWith[] = [],
    paidBy?: number
  ): Promise<ApiResponse<Expense>> {
    const body: Record<string, unknown> = {
      amount: parseFloat(String(amount)),
      description,
      split_type: splitType,
      split_with: splitWith,
    };
    if (paidBy) body.paid_by = paidBy;
    return this.request<Expense>(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async deleteExpense(groupId: number | string, expenseId: number | string): Promise<ApiResponse> {
    return this.request(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  }

  async markExpensePaid(groupId: number | string, expenseId: number | string, isPaid: boolean): Promise<ApiResponse<Expense>> {
    return this.request<Expense>(`/groups/${groupId}/expenses/${expenseId}/paid`, {
      method: 'PUT',
      body: JSON.stringify({ is_paid: isPaid }),
    });
  }

  async clearAllExpenses(groupId: number | string): Promise<ApiResponse> {
    return this.request(`/groups/${groupId}/expenses`, {
      method: 'DELETE',
    });
  }

  // Expense Payments (partial repayments)
  async getExpensePayments(expenseId: number | string): Promise<ApiResponse<ExpensePayment[]>> {
    return this.request<ExpensePayment[]>(`/expenses/${expenseId}/payments`);
  }

  async getGroupExpensePaymentStatuses(groupId: number | string): Promise<ApiResponse<Record<number, { total_owed: number; total_paid: number }>>> {
    return this.request<Record<number, { total_owed: number; total_paid: number }>>(`/groups/${groupId}/expense-payment-statuses`);
  }

  async createExpensePayment(expenseId: number | string, amount: number | string, note: string = ''): Promise<ApiResponse<ExpensePayment>> {
    return this.request<ExpensePayment>(`/expenses/${expenseId}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        amount: parseFloat(String(amount)),
        note,
      }),
    });
  }

  async deleteExpensePayment(paymentId: number | string): Promise<ApiResponse> {
    return this.request(`/payments/${paymentId}`, {
      method: 'DELETE',
    });
  }

  // Settlements
  async createSettlement(groupId: number | string, paidTo: number, amount: number | string): Promise<ApiResponse<Settlement>> {
    return this.request<Settlement>(`/groups/${groupId}/settlements`, {
      method: 'POST',
      body: JSON.stringify({
        paid_to: paidTo,
        amount: parseFloat(String(amount)),
      }),
    });
  }

  async getSettlements(groupId: number | string): Promise<ApiResponse<Settlement[]>> {
    return this.request<Settlement[]>(`/groups/${groupId}/settlements`);
  }

  async deleteSettlement(groupId: number | string, settlementId: number | string): Promise<ApiResponse> {
    return this.request(`/groups/${groupId}/settlements/${settlementId}`, {
      method: 'DELETE',
    });
  }

  // Balances
  async getGroupBalances(groupId: number | string): Promise<ApiResponse<BalancesResponse>> {
    return this.request<BalancesResponse>(`/groups/${groupId}/balances`);
  }

  async getMyBalance(groupId: number | string): Promise<ApiResponse<MyBalanceResponse>> {
    return this.request<MyBalanceResponse>(`/groups/${groupId}/my-balance`);
  }

  // Activity history
  async getGroupActivities(groupId: number | string, limit: number = 50): Promise<ApiResponse<Activity[]>> {
    return this.request<Activity[]>(`/groups/${groupId}/activities?limit=${limit}`);
  }

  // Suggestions
  async getSuggestions(): Promise<ApiResponse<SuggestionsResponse>> {
    return this.request<SuggestionsResponse>('/suggestions');
  }

  async createSuggestion(content: string, type: string = 'other'): Promise<ApiResponse<Suggestion>> {
    return this.request<Suggestion>('/suggestions', {
      method: 'POST',
      body: JSON.stringify({ content, type }),
    });
  }

  async deleteSuggestion(suggestionId: number | string): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}`, {
      method: 'DELETE',
    });
  }

  async editSuggestion(suggestionId: number | string, content: string, type: string): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}`, {
      method: 'PUT',
      body: JSON.stringify({ content, type }),
    });
  }

  async voteSuggestion(suggestionId: number | string, voteType: 'like' | 'dislike'): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ vote_type: voteType }),
    });
  }

  async removeVote(suggestionId: number | string): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}/vote`, {
      method: 'DELETE',
    });
  }

  async getSuggestionVoters(suggestionId: number | string): Promise<ApiResponse<Voter[]>> {
    return this.request<Voter[]>(`/suggestions/${suggestionId}/voters`);
  }

  async updateSuggestionStatus(suggestionId: number | string, status: string): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async getSuggestionComments(suggestionId: number | string): Promise<ApiResponse<SuggestionComment[]>> {
    return this.request<SuggestionComment[]>(`/suggestions/${suggestionId}/comments`);
  }

  async createSuggestionComment(suggestionId: number | string, content: string): Promise<ApiResponse<SuggestionComment>> {
    return this.request<SuggestionComment>(`/suggestions/${suggestionId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async deleteSuggestionComment(suggestionId: number | string, commentId: number): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}/comments/${commentId}`, {
      method: 'DELETE',
    });
  }

  async editSuggestionComment(suggestionId: number | string, commentId: number, content: string): Promise<ApiResponse> {
    return this.request(`/suggestions/${suggestionId}/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  // Currency
  async getCurrencyRates(base: string = 'USD'): Promise<ApiResponse<CurrencyRatesResponse>> {
    return this.request<CurrencyRatesResponse>(`/currency/rates?base=${base}`);
  }

  async convertCurrency(from: string, to: string, amount: number | string): Promise<CurrencyConvertResponse> {
    const response = await this.request<CurrencyConvertResponse>(`/currency/convert?from=${from}&to=${to}&amount=${amount}`);
    return response as unknown as CurrencyConvertResponse;
  }

  async getCurrencyHistory(from: string, to: string, days: number = 7): Promise<CurrencyHistoryResponse> {
    const response = await this.request<CurrencyHistoryResponse>(`/currency/history?from=${from}&to=${to}&days=${days}`);
    return response as unknown as CurrencyHistoryResponse;
  }

  // Access Control (Whitelist/Blacklist)
  async getWhitelist(): Promise<ApiResponse<WhitelistEntry[]>> {
    return this.request<WhitelistEntry[]>('/whitelist');
  }

  async addToWhitelist(email: string): Promise<ApiResponse<WhitelistEntry>> {
    return this.request<WhitelistEntry>('/whitelist', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async removeFromWhitelist(id: number): Promise<ApiResponse> {
    return this.request(`/whitelist/${id}`, { method: 'DELETE' });
  }

  async getBlacklist(): Promise<ApiResponse<BlacklistEntry[]>> {
    return this.request<BlacklistEntry[]>('/blacklist');
  }

  async addToBlacklist(email: string, reason?: string): Promise<ApiResponse<BlacklistEntry>> {
    return this.request<BlacklistEntry>('/blacklist', {
      method: 'POST',
      body: JSON.stringify({ email, reason: reason || '' }),
    });
  }

  async removeFromBlacklist(id: number): Promise<ApiResponse> {
    return this.request(`/blacklist/${id}`, { method: 'DELETE' });
  }

  // GopherStash (personal expense tracker)
  async getStashExpenses(): Promise<ApiResponse<StashExpense[]>> {
    return this.request<StashExpense[]>('/stash');
  }

  async createStashExpense(amount: number, description: string, category: string = ''): Promise<ApiResponse<StashExpense>> {
    return this.request<StashExpense>('/stash', {
      method: 'POST',
      body: JSON.stringify({ amount, description, category }),
    });
  }

  async updateStashExpense(id: number | string, amount: number, description: string, category: string = ''): Promise<ApiResponse<StashExpense>> {
    return this.request<StashExpense>(`/stash/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ amount, description, category }),
    });
  }

  async deleteStashExpense(id: number): Promise<ApiResponse> {
    return this.request(`/stash/${id}`, { method: 'DELETE' });
  }

  async getStashSummary(): Promise<ApiResponse<StashSummary>> {
    return this.request<StashSummary>('/stash/summary');
  }

  async clearStashExpenses(): Promise<ApiResponse> {
    return this.request('/stash', { method: 'DELETE' });
  }

  // GoWish (personal wishlist)
  // Read a product page (shop data first, AI fallback) to fill in the Add wish form
  async lookupWish(url: string): Promise<ApiResponse<WishLookupResult>> {
    return this.request<WishLookupResult>('/wish/lookup', { method: 'POST', body: JSON.stringify({ url }) });
  }

  async getWishItems(): Promise<ApiResponse<WishItem[]>> {
    return this.request<WishItem[]>('/wish');
  }

  async createWishItem(name: string, why: string, link: string, cost: number | null): Promise<ApiResponse<WishItem>> {
    return this.request<WishItem>('/wish', {
      method: 'POST',
      body: JSON.stringify({ name, why, link, cost }),
    });
  }

  async updateWishItem(id: number, name: string, why: string, link: string, cost: number | null): Promise<ApiResponse<WishItem>> {
    return this.request<WishItem>(`/wish/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name, why, link, cost }),
    });
  }

  async deleteWishItem(id: number): Promise<ApiResponse> {
    return this.request(`/wish/${id}`, { method: 'DELETE' });
  }

  // GoWish shared groups (every member can manage wishes and members)
  async getWishLists(): Promise<ApiResponse<WishList[]>> {
    return this.request<WishList[]>('/wish-lists');
  }

  // Same options as a debt group; memberIds are added alongside the creator
  async createWishList(name: string, description: string, emoji: string, memberIds: number[]): Promise<ApiResponse<WishList>> {
    return this.request<WishList>('/wish-lists', {
      method: 'POST',
      body: JSON.stringify({ name, description, emoji, member_ids: memberIds }),
    });
  }

  async getWishList(id: number): Promise<ApiResponse<WishList>> {
    return this.request<WishList>(`/wish-lists/${id}`);
  }

  async updateWishList(id: number, name: string, description: string, emoji: string): Promise<ApiResponse<WishList>> {
    return this.request<WishList>(`/wish-lists/${id}`, { method: 'PUT', body: JSON.stringify({ name, description, emoji }) });
  }

  async addWishListMember(id: number, userId: number): Promise<ApiResponse<WishList>> {
    return this.request<WishList>(`/wish-lists/${id}/members`, { method: 'POST', body: JSON.stringify({ user_id: userId }) });
  }

  // Removing yourself = leave. list_deleted is true when the last member left.
  async removeWishListMember(id: number, userId: number): Promise<ApiResponse<{ list_deleted: boolean }>> {
    return this.request<{ list_deleted: boolean }>(`/wish-lists/${id}/members/${userId}`, { method: 'DELETE' });
  }

  async getWishListItems(id: number): Promise<ApiResponse<WishItem[]>> {
    return this.request<WishItem[]>(`/wish-lists/${id}/items`);
  }

  async createWishListItem(id: number, name: string, why: string, link: string, cost: number | null): Promise<ApiResponse<WishItem>> {
    return this.request<WishItem>(`/wish-lists/${id}/items`, { method: 'POST', body: JSON.stringify({ name, why, link, cost }) });
  }

  async updateWishListItem(id: number, itemId: number, name: string, why: string, link: string, cost: number | null): Promise<ApiResponse<WishItem>> {
    return this.request<WishItem>(`/wish-lists/${id}/items/${itemId}`, { method: 'PUT', body: JSON.stringify({ name, why, link, cost }) });
  }

  async deleteWishListItem(id: number, itemId: number): Promise<ApiResponse> {
    return this.request(`/wish-lists/${id}/items/${itemId}`, { method: 'DELETE' });
  }

  // GoCrumbs (monthly budget calculator, German tax). Budgets are named pages, up to 15 per work type.
  async getGoCrumbsPages(): Promise<ApiResponse<GoCrumbsPageSummary[]>> {
    return this.request<GoCrumbsPageSummary[]>('/gocrumbs/pages');
  }

  async getGoCrumbsPage(id: number): Promise<ApiResponse<GoCrumbsPage>> {
    return this.request<GoCrumbsPage>(`/gocrumbs/pages/${id}`);
  }

  // Fails with the server's message at 15 pages of that work type or for a name already used there
  async createGoCrumbsPage(input: GoCrumbsPageInput): Promise<ApiResponse<GoCrumbsPage>> {
    return this.request<GoCrumbsPage>('/gocrumbs/pages', { method: 'POST', body: JSON.stringify(input) });
  }

  // Saves and renames; the work type can't change
  async saveGoCrumbsPage(id: number, input: GoCrumbsPageInput): Promise<ApiResponse<GoCrumbsPage>> {
    return this.request<GoCrumbsPage>(`/gocrumbs/pages/${id}`, { method: 'PUT', body: JSON.stringify(input) });
  }

  async deleteGoCrumbsPage(id: number): Promise<ApiResponse> {
    return this.request(`/gocrumbs/pages/${id}`, { method: 'DELETE' });
  }

  // Stateless: nothing is saved. Pass a signal to cancel a request that a newer edit makes obsolete.
  async calculateGoCrumbs(input: GoCrumbsInput, signal?: AbortSignal): Promise<ApiResponse<GoCrumbsResult>> {
    return this.request<GoCrumbsResult>('/gocrumbs/calculate', { method: 'POST', body: JSON.stringify(input), signal });
  }

  // Secret Santa (organizers only; everyone else gets 404)
  // The email texts a first year starts with
  async getSantaDefaults(): Promise<ApiResponse<SantaEmailContent>> {
    return this.request<SantaEmailContent>('/santa/defaults');
  }

  // One letter exactly as Send would send it, from unsaved texts; nothing is drawn, saved or sent
  async previewSanta(input: SantaPreviewInput): Promise<ApiResponse<SantaPreview>> {
    return this.request<SantaPreview>('/santa/preview', { method: 'POST', body: JSON.stringify(input) });
  }

  async getSantaEvents(): Promise<ApiResponse<SantaEvent[]>> {
    return this.request<SantaEvent[]>('/santa/events');
  }

  async createSantaEvent(input: SantaEventInput): Promise<ApiResponse<SantaEvent>> {
    return this.request<SantaEvent>('/santa/events', { method: 'POST', body: JSON.stringify(input) });
  }

  // A past year drawn outside the app, with each participant's gives_to, so the next draw avoids it
  async recordSantaEvent(input: SantaEventInput): Promise<ApiResponse<SantaEvent>> {
    return this.request<SantaEvent>('/santa/events/record', { method: 'POST', body: JSON.stringify(input) });
  }

  async updateSantaEvent(id: number, input: SantaEventInput): Promise<ApiResponse<SantaEvent>> {
    return this.request<SantaEvent>(`/santa/events/${id}`, { method: 'PUT', body: JSON.stringify(input) });
  }

  async deleteSantaEvent(id: number): Promise<ApiResponse> {
    return this.request(`/santa/events/${id}`, { method: 'DELETE' });
  }

  // Throwaway draw, every letter goes to one organizer marked [TEST]; nothing is saved
  // to: an organizer's email (only organizers can get test letters)
  async testSendSanta(id: number, to: string): Promise<ApiResponse<SantaTestSendResult>> {
    return this.request<SantaTestSendResult>(`/santa/events/${id}/test-send`, { method: 'POST', body: JSON.stringify({ to }) });
  }

  // Who a test send can go to
  async getSantaOrganizers(): Promise<ApiResponse<SantaOrganizer[]>> {
    return this.request<SantaOrganizer[]>('/santa/organizers');
  }

  // Emails a short notice with no names to each participant whose address isn't checked yet (or bounced)
  async checkSantaAddresses(id: number): Promise<ApiResponse<SantaCheckResult>> {
    return this.request<SantaCheckResult>(`/santa/events/${id}/check-addresses`, { method: 'POST' });
  }

  // Reads the sending account's inbox for bounces to the checks still waiting
  async scanSantaBounces(): Promise<ApiResponse<SantaScanResult>> {
    return this.request<SantaScanResult>('/santa/bounces/scan', { method: 'POST' });
  }

  // Draws, locks the year and emails everyone
  async sendSanta(id: number): Promise<ApiResponse<SantaSendResult>> {
    return this.request<SantaSendResult>(`/santa/events/${id}/send`, { method: 'POST' });
  }

  async resendSanta(id: number, participantId: number): Promise<ApiResponse<SantaEvent>> {
    return this.request<SantaEvent>(`/santa/events/${id}/participants/${participantId}/resend`, { method: 'POST' });
  }
}

export const api = new ApiService();
export default api;
