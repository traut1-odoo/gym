import { xmlrpcCall } from "./xmlrpc";

export interface OdooClientConfig {
  url: string;
  database: string;
  username: string;
  /** Odoo API key (generated in Odoo Settings → Technical → API Keys) or user password */
  apiKey: string;
}

export type OdooRecord = Record<string, unknown>;

export class OdooClient {
  private url: string;
  private database: string;
  private username: string;
  private apiKey: string;
  private uid: number | null = null;

  constructor(config: OdooClientConfig) {
    // Normalise URL — strip trailing slash, ensure https/http
    this.url = config.url.replace(/\/$/, "");
    this.database = config.database;
    this.username = config.username;
    this.apiKey = config.apiKey;
  }

  // ─── Authentication ──────────────────────────────────────────────────────

  async authenticate(): Promise<number> {
    const result = await xmlrpcCall(
      `${this.url}/xmlrpc/2/common`,
      "authenticate",
      [this.database, this.username, this.apiKey, {}]
    );

    // Odoo returns the UID (integer > 0) on success, or false/0 on failure
    if (!result || result === false || result === 0) {
      throw new Error(
        "Odoo authentication failed — check URL, database, username, and API key."
      );
    }

    this.uid = result as number;
    return this.uid;
  }

  private async getUid(): Promise<number> {
    if (!this.uid) await this.authenticate();
    return this.uid!;
  }

  // ─── Version / ping ──────────────────────────────────────────────────────

  async getVersion(): Promise<OdooRecord> {
    return (await xmlrpcCall(
      `${this.url}/xmlrpc/2/common`,
      "version",
      []
    )) as OdooRecord;
  }

  // ─── Model existence check ────────────────────────────────────────────────

  async hasModel(model: string): Promise<boolean> {
    try {
      const uid = await this.getUid();
      const count = (await xmlrpcCall(`${this.url}/xmlrpc/2/object`, "execute_kw", [
        this.database,
        uid,
        this.apiKey,
        "ir.model",
        "search_count",
        [[["model", "=", model]]],
        {},
      ])) as number;
      return count > 0;
    } catch {
      return false;
    }
  }

  // ─── Data access ─────────────────────────────────────────────────────────

  async searchRead(
    model: string,
    domain: unknown[],
    fields: string[],
    opts: { limit?: number; offset?: number; order?: string } = {}
  ): Promise<OdooRecord[]> {
    const uid = await this.getUid();
    return (await xmlrpcCall(`${this.url}/xmlrpc/2/object`, "execute_kw", [
      this.database,
      uid,
      this.apiKey,
      model,
      "search_read",
      [domain],
      {
        fields,
        limit: opts.limit ?? 500,
        offset: opts.offset ?? 0,
        ...(opts.order ? { order: opts.order } : {}),
      },
    ])) as OdooRecord[];
  }

  async searchCount(model: string, domain: unknown[]): Promise<number> {
    const uid = await this.getUid();
    return (await xmlrpcCall(`${this.url}/xmlrpc/2/object`, "execute_kw", [
      this.database,
      uid,
      this.apiKey,
      model,
      "search_count",
      [domain],
      {},
    ])) as number;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Safely read a field from an Odoo record.
 * Handles many2one fields (returned as [id, name] tuples) and false values.
 */
export function odooField(record: OdooRecord, field: string): string {
  const val = record[field];
  if (val === false || val === null || val === undefined) return "";
  if (Array.isArray(val)) return String(val[1] ?? ""); // many2one display name
  return String(val);
}

/** Try multiple field names, return the first non-empty value */
export function odooFieldOr(record: OdooRecord, ...fields: string[]): string {
  for (const f of fields) {
    const v = odooField(record, f);
    if (v) return v;
  }
  return "";
}

/** Get the numeric ID from a many2one field (returned as [id, name]) */
export function odooM2oId(record: OdooRecord, field: string): number | null {
  const val = record[field];
  if (!val || val === false) return null;
  if (Array.isArray(val)) return Number(val[0]);
  return Number(val);
}
