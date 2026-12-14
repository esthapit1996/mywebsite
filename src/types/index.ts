// ============================================
// API Types
// ============================================

export interface ApiResponse<T = unknown> {
  data?: T;
  message?: string;
  error?: string;
}

// ============================================
// User Types
// ============================================

export interface User {
  id: number;
  email: string;
  name: string;
  avatar?: string;
  theme_preference?: string;
  language?: string;
  created_at?: string;
  can_secret_santa?: boolean; // Secret Santa organizer: only then is it in the menu
}

export interface LoginResponse {
  token: string;
  user: User;
}

// ============================================
// Group Types
// ============================================

export interface Group {
  id: number;
  name: string;
  description?: string;
  emoji?: string;
  created_by: number;
  members?: GroupMember[];
  created_at?: string;
}

export interface GroupMember {
  id: number;
  user_id: number;
  group_id: number;
  name: string;
  email: string;
  avatar?: string;
}

// ============================================
// Expense Types
// ============================================

export interface Expense {
  id: number;
  group_id: number;
  paid_by: number;
  paid_by_name?: string;
  amount: number;
  description: string;
  split_type: 'equal' | 'exact' | 'percentage';
  is_paid: boolean;
  created_at: string;
  splits?: ExpenseSplit[];
}

export interface ExpenseSplit {
  user_id: number;
  user_name?: string;
  amount: number;
}

export interface SplitWith {
  user_id: number;
  amount: number;
}

// ============================================
// Payment Types
// ============================================

export interface ExpensePayment {
  id: number;
  expense_id: number;
  paid_by: number;
  paid_by_name?: string;
  paid_to: number;
  paid_to_name?: string;
  amount: number;
  note?: string;
  created_at: string;
}

export interface PaymentStatus {
  totalOwed: number;
  totalPaid: number;
}

export interface PaymentStatusMap {
  [expenseId: number]: PaymentStatus;
}

export interface PaymentHistoryItem {
  id: number;
  type: 'settlement' | 'expense_payment';
  is_payer: boolean;
  other_user?: User;
  amount: number;
  group_name?: string;
  description?: string;
  created_at: string;
}

// ============================================
// Settlement Types
// ============================================

export interface Settlement {
  id: number;
  group_id: number;
  paid_by: number;
  paid_by_name?: string;
  paid_to: number;
  paid_to_name?: string;
  amount: number;
  created_at: string;
}

// ============================================
// Balance Types
// ============================================

export interface Balance {
  from_user: User;
  to_user: User;
  amount: number;
}

export interface BalancesResponse {
  balances: Balance[];
}

export interface MyBalanceResponse {
  balance: number;
}

export interface DebtOverviewItem {
  user: User;
  amount: number;
}

// What you and another user owe each other in one group, as that group's balances show it
export interface DebtDetailItem {
  type: 'group';
  group_id: number;
  group_name: string;
  amount: number; // positive = they owe you, negative = you owe them
  expenses: DebtExpense[]; // open expenses between you two in this group, newest first
}

// One expense between you and another user with a share not yet paid back
export interface DebtExpense {
  expense_id: number;
  description: string;
  amount: number; // what is left of the share: positive = they owe you, negative = you owe them
  created_at: string;
}

// ============================================
// Activity Types
// ============================================

export interface Activity {
  id: number;
  group_id: number;
  user_id: number;
  user_name?: string;
  action_type: string;
  description: string;
  created_at: string;
}

// ============================================
// Suggestion Types
// ============================================

export interface Suggestion {
  id: number;
  user_id: number;
  user_name: string;
  content: string;
  type: string;
  status?: 'open' | 'wip' | 'done' | 'denied';
  likes: number;
  dislikes: number;
  user_vote?: 'like' | 'dislike' | null;
  comment_count: number;
  created_at: string;
}

export interface SuggestionsResponse {
  suggestions: Suggestion[];
  count: number;
  max: number;
}

export interface Voter {
  id: number;
  user_name: string;
  vote_type: 'like' | 'dislike';
}

export interface SuggestionComment {
  id: number;
  suggestion_id: number;
  user_id: number;
  user_name: string;
  content: string;
  created_at: string;
}

// ============================================
// Currency Types
// ============================================

export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

export interface CurrencyRatesResponse {
  base: string;
  rates: Record<string, number>;
}

export interface CurrencyConvertResponse {
  from: string;
  to: string;
  amount: number;
  converted: number;
  rate: number;
}

export interface CurrencyHistoryResponse {
  from: string;
  to: string;
  history: CurrencyHistoryPoint[];
}

export interface CurrencyHistoryPoint {
  date: string;
  rate: number;
}

// ============================================
// Theme Types
// ============================================

export interface Theme {
  id: string;
  name: string;
  icon: string;
  category: 'dark' | 'light';
}

// ============================================
// Context Types
// ============================================

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  // Couldn't reach the server to check the saved login (still logged in, can retry)
  connectionError: boolean;
  retryAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<ApiResponse<LoginResponse>>;
  register: (email: string, password: string, name: string) => Promise<ApiResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

export interface ThemeContextType {
  theme: string;
  setTheme: (theme: string, syncToBackend?: boolean) => Promise<void>;
  loadUserTheme: (userTheme: string) => void;
  currentTheme: Theme;
  themes: Theme[];
}

export interface CurrencyContextType {
  displayCurrency: string;
  setDisplayCurrency: (currency: string) => void;
  currentCurrency: CurrencyInfo;
  currencies: CurrencyInfo[];
  convertAmount: (eurAmount: number) => number;
  formatAmount: (eurAmount: number, options?: FormatOptions) => string;
  ratesLoading: boolean;
  hasRate: boolean;
}

export interface FormatOptions {
  showCode?: boolean;
  decimals?: number;
}

// ============================================
// Access Control Types
// ============================================

export interface WhitelistEntry {
  id: number;
  email: string;
  added_by?: number;
  created_at: string;
}

export interface BlacklistEntry {
  id: number;
  email: string;
  reason: string;
  added_by?: number;
  created_at: string;
}

// ============================================
// GopherStash Types
// ============================================

export interface StashExpense {
  id: number;
  user_id: number;
  amount: number;
  description: string;
  category: string;
  created_at: string;
}

export interface StashSummary {
  total_spent: number;
  expense_count: number;
  by_category: Record<string, number>;
}

// ============================================
// GoWish Types
// ============================================

export interface WishItem {
  id: number;
  user_id: number;
  name: string;
  why: string;
  link: string;
  cost: number | null;
  created_at: string;
  // Set only for items in a shared wish group
  list_id?: number;
  added_by?: WishMember;
}

// POST /api/wish/lookup: product info read from a pasted link
export interface WishLookupResult {
  status: 'ok' | 'blocked' | 'not_found' | 'unreachable' | 'limit';
  name?: string;
  price?: number;
  currency?: string; // ISO 4217
  source?: 'page' | 'ai';
  ai_limit?: boolean; // the AI was needed (e.g. for the price) but today's AI allowance is used up
  price_in_cart?: boolean; // the shop only shows the price in the cart (Amazon for some brands)
}

export interface WishMember {
  id: number;
  name: string;
  avatar: string;
}

export interface WishList {
  id: number;
  name: string;
  description: string;
  emoji: string;
  created_at: string;
  members: WishMember[];
  item_count: number;
  total_cost: number;
}

// ============================================
// GoCrumbs Types (monthly budget calculator)
// ============================================

export interface GoCrumbsExpenseLine {
  name: string;
  amount: number; // EUR per month
  category: string;
}

// Flat monthly pay on top of the salary, e.g. on-call. Taxable unless tax_free (e.g. Sunday surcharges).
export interface GoCrumbsExtraPayLine {
  name: string;
  amount: number; // EUR per month
  tax_free: boolean;
}

// A budget's inputs. Gross amounts are per gross_period, everything else EUR per month.
export interface GoCrumbsInput {
  work_type: 'fte' | 'werkstudent';
  gross_amount: number;
  gross_period: 'month' | 'year';
  side_gross: number;
  // Werkstudent income (own fields, apart from the employee's gross; work_type decides which one counts)
  ws_hourly_wage: number;
  ws_hours: number;
  ws_hours_period: 'week' | 'month';
  steuerklasse: number; // 1-6
  church_tax: boolean;
  bundesland: string; // two-letter code
  children: number;
  under_23: boolean;
  zusatzbeitrag: number; // % of the health insurer
  rent: number;
  savings: number;
  subscriptions: GoCrumbsExpenseLine[];
  custom_expenses: GoCrumbsExpenseLine[];
  extra_pay: GoCrumbsExtraPayLine[];
}

// A saved page: a named budget. Its work_type is fixed when it is created.
export interface GoCrumbsPageInput extends GoCrumbsInput {
  name: string; // chosen by the user, 1-40 characters, unique per work type (ignoring case)
}

export interface GoCrumbsPage extends GoCrumbsPageInput {
  id: number;
  created_at: string;
  updated_at: string;
}

// One entry of GET /gocrumbs/pages (one tab)
export interface GoCrumbsPageSummary {
  id: number;
  name: string;
  work_type: GoCrumbsInput['work_type'];
  updated_at: string;
}

export interface GoCrumbsExpenseTotals {
  rent: number;
  savings: number;
  subscriptions: number;
  custom: number;
  total: number;
}

// POST /api/gocrumbs/calculate: monthly breakdown in EUR, rates are fractions (0.25 = 25%)
export interface GoCrumbsResult {
  tax_year: number;
  gross: number; // everything paid out before deductions, tax-free extra pay included
  extra_taxable: number; // taxable extra pay (part of the taxed gross)
  extra_free: number; // tax-free extra pay
  rv: number;
  av: number;
  kv: number;
  pv: number;
  lohnsteuer: number;
  soli: number;
  kirchensteuer: number;
  total_deductions: number;
  net: number;
  expenses: GoCrumbsExpenseTotals;
  left: number;
  savings_rate: number;
  expense_rate: number;
  tax_rate: number;
  notes: string[] | null; // warning codes, translated under gocrumbs.notes.* (older API versions sent null for none)
}

// ============================================
// Secret Santa (organizers only)
// ============================================

export type SantaStatus = 'draft' | 'sent' | 'recorded';

// The address check ("Check addresses"), kept by email across years: unchecked, pending (notice
// sent, no bounce read yet), ok (no bounce came back) or bounced
export type SantaAddressStatus = 'unchecked' | 'pending' | 'ok' | 'bounced';

export interface SantaParticipant {
  id: number;
  name: string;
  email: string;
  emailed_at: string | null;
  address_status: SantaAddressStatus;
  address_checked_at: string | null;
  address_bounce?: string; // the mail server's answer, when it bounced
}

// A year's editable email. Placeholders: {name} (the giver), {recipient}, {year}, {budget},
// {wishlist}. Rules hold one rule per line; meme_url empty means no image.
export interface SantaEmailContent {
  subject: string;
  message: string;
  rules: string;
  meme_url: string;
}

// The draw itself is never sent: my_recipient is only the logged-in organizer's own receiver
export interface SantaEvent extends SantaEmailContent {
  id: number;
  year: number;
  budget: number;
  wishlist_url: string;
  status: SantaStatus;
  created_at: string;
  sent_at: string | null;
  participants: SantaParticipant[];
  my_recipient?: string;
}

export interface SantaParticipantInput {
  name: string;
  email: string;
  gives_to?: string; // email of who they gave to, only when recording a past year
}

export interface SantaEventInput extends SantaEmailContent {
  year: number;
  budget: number;
  wishlist_url: string;
  participants: SantaParticipantInput[];
}

// One letter rendered without drawing, saving or sending anything
export interface SantaPreviewInput extends SantaEmailContent {
  year: number;
  budget: number;
  wishlist_url: string;
  giver_name: string;
  giver_email: string;
  recipient_name: string;
}

export interface SantaPreview {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SantaCheckResult {
  event: SantaEvent;
  sent: number;
  failed: string[];
}

export interface SantaScanResult {
  read: boolean; // false when no check was waiting, so the inbox wasn't read
  bounced: number;
}

export interface SantaSendResult {
  event: SantaEvent;
  failed: string[];
}

// Who a test send can go to: an organizer, named after their account if they have one
export interface SantaOrganizer {
  email: string;
  name: string;
}

export interface SantaTestSendResult {
  sent_to: string;
  sent: number;
  failed: string[];
}
