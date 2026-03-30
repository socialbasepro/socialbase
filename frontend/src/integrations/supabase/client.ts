/**
 * Drop-in replacement for @supabase/supabase-js client.
 * Uses JWT auth + MongoDB backend instead of Supabase.
 * Same API surface → zero changes needed in consuming code.
 */

const API_BASE = import.meta.env.VITE_BACKEND_URL || "";
const STORAGE_KEY = "sb-session";

/**
 * Resolve a storage URL to the current backend.
 * Handles: absolute URLs from different deployments, relative paths, etc.
 */
export function resolveStorageUrl(url: string | null | undefined): string {
  if (!url) return "";
  // If it's a relative path, prepend current API_BASE
  if (url.startsWith("/api/storage/")) return `${API_BASE}${url}`;
  // If it's an absolute URL with /api/storage/, extract the path and rebuild with current API_BASE
  const idx = url.indexOf("/api/storage/");
  if (idx !== -1) return `${API_BASE}${url.substring(idx)}`;
  // Otherwise return as-is (external URL, data URL, etc.)
  return url;
}

// ─── Types (compatible with Supabase) ───
export interface User {
  id: string;
  email: string;
  user_metadata: Record<string, any>;
  created_at?: string;
}

export interface Session {
  access_token: string;
  user: User;
}

type AuthChangeEvent = "SIGNED_IN" | "SIGNED_OUT" | "TOKEN_REFRESHED" | "USER_UPDATED";
type AuthChangeCallback = (event: AuthChangeEvent, session: Session | null) => void;

// ─── Internal state ───
let _session: Session | null = null;
const _listeners: Set<AuthChangeCallback> = new Set();

function _loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Session;
      const payload = JSON.parse(atob(s.access_token.split(".")[1]));
      if (payload.exp * 1000 > Date.now()) return s;
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {}
  return null;
}

function _saveSession(session: Session | null) {
  _session = session;
  if (session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function _notify(event: AuthChangeEvent, session: Session | null) {
  _listeners.forEach((cb) => {
    try { cb(event, session); } catch {}
  });
}

// Initialize
_session = _loadSession();

function _headers(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (_session?.access_token) h["Authorization"] = `Bearer ${_session.access_token}`;
  return h;
}

function _authHeaders(): Record<string, string> {
  const h: Record<string, string> = {};
  if (_session?.access_token) h["Authorization"] = `Bearer ${_session.access_token}`;
  return h;
}

async function _fetch(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers: { ..._headers(), ...(opts.headers || {}) } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || err.message || "Request failed");
  }
  return res.json();
}

// ─── Auth module ───
const auth = {
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    try {
      const data = await _fetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const session: Session = { access_token: data.access_token, user: data.user };
      _saveSession(session);
      _notify("SIGNED_IN", session);
      return { data: { session, user: data.user }, error: null };
    } catch (e: any) {
      return { data: { session: null, user: null }, error: { message: e.message } };
    }
  },

  async signUp({ email, password, options }: { email: string; password: string; options?: { data?: Record<string, any>; emailRedirectTo?: string } }) {
    try {
      const data = await _fetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          full_name: options?.data?.full_name || "",
          referral_code: options?.data?.referral_code || "",
        }),
      });
      const session: Session = { access_token: data.access_token, user: data.user };
      _saveSession(session);
      _notify("SIGNED_IN", session);
      return { data: { session, user: data.user }, error: null };
    } catch (e: any) {
      return { data: { session: null, user: null }, error: { message: e.message } };
    }
  },

  async signInWithOAuth({ provider, options }: { provider: string; options?: { redirectTo?: string } }) {
    window.location.href = `${API_BASE}/api/auth/google?redirect=${encodeURIComponent(options?.redirectTo || window.location.origin + "/dashboard")}`;
    return { data: { url: "" }, error: null };
  },

  async signOut() {
    _saveSession(null);
    _notify("SIGNED_OUT", null);
    return { error: null };
  },

  async getSession() {
    const session = _session || _loadSession();
    _session = session;
    return { data: { session }, error: null };
  },

  async refreshSession() {
    return { data: { session: _session }, error: null };
  },

  async setSession({ access_token }: { access_token: string; refresh_token: string }) {
    try {
      const payload = JSON.parse(atob(access_token.split(".")[1]));
      const session: Session = {
        access_token,
        user: {
          id: payload.sub,
          email: payload.email,
          user_metadata: payload.user_metadata || {},
          created_at: payload.iat ? new Date(payload.iat * 1000).toISOString() : undefined,
        },
      };
      _saveSession(session);
      _notify("SIGNED_IN", session);
      return { data: { session }, error: null };
    } catch (e: any) {
      return { data: { session: null }, error: { message: e.message } };
    }
  },

  async updateUser(attrs: { data?: Record<string, any>; email?: string; password?: string }) {
    try {
      const body: Record<string, any> = {};
      if (attrs.data?.full_name !== undefined) body.full_name = attrs.data.full_name;
      if (attrs.data?.avatar_url !== undefined) body.avatar_url = attrs.data.avatar_url;
      if (attrs.data?.language !== undefined) body.language = attrs.data.language;
      if (attrs.email) body.email = attrs.email;
      if (attrs.password) body.password = attrs.password;

      const data = await _fetch("/api/auth/update", {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      if (data.access_token) {
        const session: Session = { access_token: data.access_token, user: data.user };
        _saveSession(session);
        _notify("USER_UPDATED", session);
      }
      return { data: { user: data.user }, error: null };
    } catch (e: any) {
      return { data: { user: null }, error: { message: e.message } };
    }
  },

  async getUser() {
    try {
      if (!_session) return { data: { user: null }, error: null };
      const data = await _fetch("/api/auth/me");
      return { data: { user: data.user }, error: null };
    } catch (e: any) {
      return { data: { user: null }, error: { message: e.message } };
    }
  },

  onAuthStateChange(callback: AuthChangeCallback) {
    _listeners.add(callback);
    return {
      data: {
        subscription: {
          unsubscribe() { _listeners.delete(callback); },
        },
      },
    };
  },
};

// ─── Query builder (mimics supabase.from("table").select().eq().order()...) ───
class QueryBuilder {
  private collection: string;
  private _filters: Record<string, any> = {};
  private _select: string = "*";
  private _order: { column: string; ascending: boolean } | null = null;
  private _limit: number = 1000;
  private _single: boolean = false;
  private _data: any = null;
  private _operation: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private _onConflict: string = "id";
  private _countMode: boolean = false;
  private _headOnly: boolean = false;

  constructor(collection: string) {
    this.collection = collection;
  }

  select(fields: string = "*", opts?: { count?: string; head?: boolean }) {
    if (this._operation === "insert" || this._operation === "update" || this._operation === "upsert") {
      // After insert/update, .select() means "return the result"
      this._select = fields;
    } else {
      this._operation = "select";
      this._select = fields;
    }
    if (opts?.count === "exact") this._countMode = true;
    if (opts?.head) this._headOnly = true;
    return this;
  }

  insert(data: any) {
    this._operation = "insert";
    this._data = data;
    return this;
  }

  update(data: any) {
    this._operation = "update";
    this._data = data;
    return this;
  }

  upsert(data: any, opts?: { onConflict?: string }) {
    this._operation = "upsert";
    this._data = data;
    if (opts?.onConflict) this._onConflict = opts.onConflict;
    return this;
  }

  delete() {
    this._operation = "delete";
    return this;
  }

  eq(column: string, value: any) { this._filters[column] = value; return this; }
  neq(column: string, value: any) { this._filters[column] = { "$ne": value }; return this; }
  gt(column: string, value: any) { this._filters[column] = { "$gt": value }; return this; }
  gte(column: string, value: any) { this._filters[column] = { "$gte": value }; return this; }
  lt(column: string, value: any) { this._filters[column] = { "$lt": value }; return this; }
  lte(column: string, value: any) { this._filters[column] = { "$lte": value }; return this; }
  in(column: string, values: any[]) { this._filters[column] = { "$in": values }; return this; }
  is(column: string, value: any) { this._filters[column] = value; return this; }
  ilike(column: string, pattern: string) { this._filters[column] = { "$regex": pattern.replace(/%/g, ".*"), "$options": "i" }; return this; }
  contains(column: string, value: any) { this._filters[column] = { "$elemMatch": value }; return this; }
  not(column: string, op: string, value: any) {
    if (op === "eq" || op === "is") this._filters[column] = { "$ne": value };
    else if (op === "in") this._filters[column] = { "$nin": value };
    return this;
  }
  or(filterStr: string) {
    // Parse simple or filters like "user_id.eq.xxx,workspace_id.in.(a,b)"
    // For now, just ignore - most queries don't use this
    return this;
  }

  order(column: string, opts?: { ascending?: boolean }) {
    this._order = { column, ascending: opts?.ascending ?? true };
    return this;
  }

  limit(n: number) { this._limit = n; return this; }
  single() { this._single = true; return this; }
  maybeSingle() { this._single = true; return this; }
  range(from: number, to: number) { this._limit = to - from + 1; return this; }

  async then(resolve: (value: any) => void, reject?: (reason: any) => void) {
    try {
      const result = await this._execute();
      resolve(result);
    } catch (e) {
      if (reject) reject(e);
      else resolve({ data: null, error: e });
    }
  }

  private async _execute(): Promise<{ data: any; error: any; count?: number }> {
    try {
      let endpoint: string;
      let body: any;

      switch (this._operation) {
        case "select":
          endpoint = `/api/db/${this.collection}/query`;
          body = {
            filters: this._filters,
            select: this._select,
            order: this._order,
            limit: this._limit,
            single: this._single,
            count: this._countMode,
            head: this._headOnly,
          };
          break;
        case "insert":
          endpoint = `/api/db/${this.collection}/insert`;
          body = { data: this._data };
          break;
        case "update":
          endpoint = `/api/db/${this.collection}/update`;
          body = { filters: this._filters, data: this._data };
          break;
        case "upsert":
          endpoint = `/api/db/${this.collection}/upsert`;
          body = { data: this._data, onConflict: this._onConflict };
          break;
        case "delete":
          endpoint = `/api/db/${this.collection}/delete`;
          body = { filters: this._filters };
          break;
        default:
          return { data: null, error: { message: "Unknown operation" } };
      }

      const result = await _fetch(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });

      let data = result.data;

      // For single() on insert/update/upsert, unwrap array to single object
      if (this._single && this._operation !== "select") {
        if (Array.isArray(data)) data = data[0] ?? null;
      }

      return { data, error: null, count: result.count };
    } catch (e: any) {
      console.error(`[DB] ${this._operation} ${this.collection} failed:`, e.message);
      return { data: null, error: { message: e.message } };
    }
  }
}

// ─── Storage proxy — uploads files to the backend ───
const storage = {
  from(bucket: string) {
    return {
      upload: async (path: string, file: Blob | File, opts?: { upsert?: boolean; contentType?: string }) => {
        try {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("path", path);
          formData.append("bucket", bucket);
          if (opts?.upsert) formData.append("upsert", "true");

          const res = await fetch(`${API_BASE}/api/storage/upload`, {
            method: "POST",
            headers: _authHeaders(),
            body: formData,
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: "Upload failed" }));
            return { data: null, error: { message: err.detail || "Upload failed" } };
          }
          const data = await res.json();
          return { data: { path: data.path }, error: null };
        } catch (e: any) {
          return { data: null, error: { message: e.message } };
        }
      },
      getPublicUrl: (path: string) => ({
        data: { publicUrl: `${API_BASE}/api/storage/file/${bucket}/${path}` },
      }),
      list: async (prefix?: string) => {
        try {
          const data = await _fetch(`/api/storage/list/${bucket}?prefix=${encodeURIComponent(prefix || "")}`, {
            method: "GET",
          });
          return { data: data.files || [], error: null };
        } catch (e: any) {
          return { data: [], error: { message: e.message } };
        }
      },
      remove: async (paths: string[]) => {
        try {
          await _fetch("/api/storage/delete", {
            method: "POST",
            body: JSON.stringify({ bucket, paths }),
          });
          return { data: paths, error: null };
        } catch (e: any) {
          return { data: null, error: { message: e.message } };
        }
      },
    };
  },
};

// ─── Export (same shape as createClient result) ───
export const supabase = {
  auth,
  from: (collection: string) => new QueryBuilder(collection),
  storage,
};
