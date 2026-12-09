import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse, HttpResponse, type HttpInterceptorFn, type HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { defer } from 'rxjs';

type RecordRow = Record<string, unknown> & { id: string };

const templateApi = 'https://REPLACE_ME.mockapi.io/api/v1';
const collections = new Map<string, Promise<RecordRow[]>>();
const listOptions = new Set(['search', 'sortBy', 'order', 'page', 'limit']);

function loadCollection(resource: string, asset: URL): Promise<RecordRow[]> {
  const existing = collections.get(resource);
  if (existing) return existing;

  // Keep demo edits in memory for this browser tab. A reload restores the bundled fixtures.
  const loading = fetch(asset)
    .then(response => {
      if (response.status === 404) return [];
      if (!response.ok) throw new Error(`Could not load the ${resource} fixture.`);
      return response.json() as Promise<RecordRow[]>;
    })
    .catch(error => {
      collections.delete(resource);
      throw error;
    });

  collections.set(resource, loading);
  return loading;
}

function listRows(rows: RecordRow[], query: URLSearchParams): RecordRow[] {
  const search = query.get('search')?.trim().toLowerCase();
  const filters = [...query].filter(([key]) => !listOptions.has(key));
  const matches = rows.filter(row =>
    filters.every(([key, value]) => String(row[key]) === value) &&
    (!search || Object.values(row).some(value =>
      typeof value === 'string' && value.toLowerCase().includes(search),
    )),
  );

  const sortBy = query.get('sortBy');
  if (sortBy) {
    const direction = query.get('order') === 'desc' ? -1 : 1;
    matches.sort((first, second) =>
      direction * String(first[sortBy] ?? '').localeCompare(String(second[sortBy] ?? ''), undefined, { numeric: true }),
    );
  }

  const limit = Math.trunc(Number(query.get('limit')));
  if (!Number.isFinite(limit) || limit < 1) return matches;
  const page = Math.max(1, Math.trunc(Number(query.get('page')) || 1));
  return matches.slice((page - 1) * limit, page * limit);
}

async function respond(request: HttpRequest<unknown>, document: Document): Promise<HttpResponse<unknown>> {
  const url = new URL(request.urlWithParams);
  const [, resource, id] = url.pathname.slice('/api/v1'.length).split('/');
  if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(resource ?? '')) {
    throw new HttpErrorResponse({ status: 404, url: request.url });
  }

  const rows = await loadCollection(resource, new URL(`mock-data/${resource}.json`, document.baseURI));
  const index = id ? rows.findIndex(row => row.id === decodeURIComponent(id)) : -1;
  const reply = (body: unknown, status = 200) => new HttpResponse({ body: structuredClone(body), status, url: request.url });

  if (request.method === 'GET' && !id) return reply(listRows(rows, url.searchParams));
  if (request.method === 'POST' && !id) {
    const created = { ...structuredClone(request.body as Record<string, unknown>), id: crypto.randomUUID() };
    rows.push(created);
    return reply(created, 201);
  }

  if (index < 0) throw new HttpErrorResponse({ status: 404, url: request.url });
  if (request.method === 'GET') return reply(rows[index]);
  if (request.method === 'DELETE') return reply(rows.splice(index, 1)[0]);
  if (request.method === 'PUT' || request.method === 'PATCH') {
    const updated = { ...rows[index], ...structuredClone(request.body as Record<string, unknown>), id: rows[index].id };
    rows[index] = updated;
    return reply(updated);
  }

  throw new HttpErrorResponse({ status: 405, url: request.url });
}

// The Angular development entry point registers this interceptor. A configured MockAPI goes through unchanged.
export const localMockApi: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${templateApi}/`)) return next(request);
  const document = inject(DOCUMENT);
  return defer(() => respond(request, document));
};
