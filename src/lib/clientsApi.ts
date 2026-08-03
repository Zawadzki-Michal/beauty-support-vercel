export type Client = {
  id: number;
  name: string;
  phone: string;
  has_whatsapp: boolean;
  facebook_handle: string | null;
  preferred_channel: string;
  notes: string | null;
  created_at: string;
};

export type ClientAppointment = {
  id: number;
  treatment_name: string;
  scheduled_at: string;
  status: string;
  price_charged_pln: number | null;
  paid_via_voucher_id: number | null;
};

export type ClientDetail = Client & { appointments: ClientAppointment[] };

export type ClientForm = {
  name: string;
  phone: string;
  has_whatsapp: boolean;
  facebook_handle: string;
  preferred_channel: string;
  notes: string;
};

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export const clientsApi = {
  list(search?: string) {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return fetch(`/api/clients${qs}`).then((r) => json<Client[]>(r));
  },
  get(id: number) {
    return fetch(`/api/clients/${id}`).then((r) => json<ClientDetail>(r));
  },
  create(form: Partial<ClientForm>) {
    return fetch("/api/clients", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    }).then((r) => json<Client>(r));
  },
  update(id: number, form: Partial<ClientForm>) {
    return fetch(`/api/clients/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    }).then((r) => json<Client>(r));
  },
  remove(id: number) {
    return fetch(`/api/clients/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean }>(r));
  },
};
