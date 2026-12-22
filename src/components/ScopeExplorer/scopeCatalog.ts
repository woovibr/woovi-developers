import scopeGroups from './scopes.json';
import { scopeOverrides } from './scopeOverrides';

export type Lang = 'pt' | 'en';

type SpecOperation = {
  tags?: string[];
  summary?: string;
  security?: Record<string, string[]>[];
  'x-required-scope'?: string;
};

export type Spec = {
  paths?: Record<string, Record<string, SpecOperation>>;
};

export type Endpoint = {
  id: string;
  method: string;
  path: string;
  tag: string;
  summary: string;
  /** null: no scope needed. undefined: the scope is not documented. */
  scope: string | null | undefined;
};

export type Scope = {
  name: string;
  description: string;
  endpoints: Endpoint[];
};

export type ScopeGroup = {
  code: string;
  label: string;
  scopes: Scope[];
};

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

const getRequiredScope = (
  id: string,
  operation: SpecOperation,
): Endpoint['scope'] => {
  if (id in scopeOverrides) {
    return scopeOverrides[id];
  }

  const declared =
    operation['x-required-scope'] ??
    operation.security?.flatMap((item) => Object.values(item).flat())[0];

  if (declared) {
    return declared;
  }

  // `security: []` is how the spec marks an operation as public
  return operation.security?.length === 0 ? null : undefined;
};

export const getEndpoints = (spec: Spec): Endpoint[] =>
  Object.entries(spec.paths ?? {})
    .flatMap(([path, operations]) =>
      METHODS.filter((method) => operations[method]).map((method) => {
        const operation = operations[method];
        const id = `${method.toUpperCase()} ${path}`;

        return {
          id,
          method: method.toUpperCase(),
          path,
          tag: operation.tags?.[0] ?? '',
          summary: operation.summary ?? '',
          scope: getRequiredScope(id, operation),
        };
      }),
    )
    .sort((a, b) => a.path.localeCompare(b.path, 'en'));

export const getScopeGroups = (
  endpoints: Endpoint[],
  lang: Lang,
): ScopeGroup[] => {
  const byScope = new Map<string, Endpoint[]>();

  for (const endpoint of endpoints) {
    if (endpoint.scope) {
      byScope.set(endpoint.scope, [
        ...(byScope.get(endpoint.scope) ?? []),
        endpoint,
      ]);
    }
  }

  const groups = scopeGroups.map((group) => ({
    code: group.code,
    label: group[lang],
    scopes: group.scopes.map((scope) => ({
      name: scope.name,
      description: scope[lang],
      endpoints: byScope.get(scope.name) ?? [],
    })),
  }));

  // a scope the spec already uses and the catalog does not know yet still shows
  const known = new Set(
    groups.flatMap((group) => group.scopes.map((scope) => scope.name)),
  );
  const unknown = [...byScope]
    .filter(([name]) => !known.has(name))
    .map(([name, scopeEndpoints]) => ({
      name,
      description: '',
      endpoints: scopeEndpoints,
    }));

  if (unknown.length) {
    groups.push({
      code: 'OTHER',
      label: lang === 'pt' ? 'Outros' : 'Other',
      scopes: unknown,
    });
  }

  return groups.sort((a, b) => a.label.localeCompare(b.label, lang));
};

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const ORIGIN = /^https?:\/\/[^/]+/;

/** `/api/v1/charge/abc` is a call to `/api/v1/charge/{id}` */
const isCallTo = (template: string, path: string): boolean => {
  const templateParts = template.toLowerCase().split('/');
  const pathParts = path.split('/');

  return (
    templateParts.length === pathParts.length &&
    templateParts.every(
      (part, index) =>
        (part.startsWith('{') && pathParts[index] !== '') ||
        part === pathParts[index],
    )
  );
};

/**
 * Every word of the search must match. A path pasted from a real request
 * (`https://api.woovi.com/api/v1/charge/abc?x=1`) also finds its endpoint.
 */
export const createMatcher = (query: string) => {
  const words = normalize(query).split(/\s+/).filter(Boolean);

  return (texts: string[], path?: string): boolean => {
    const haystack = normalize(texts.join(' '));

    return words.every((word) => {
      if (haystack.includes(word)) {
        return true;
      }

      const called = word.replace(ORIGIN, '').replace(/[?#].*$/, '');

      return (
        !!path &&
        called.startsWith('/') &&
        (normalize(path).includes(called) || isCallTo(path, called))
      );
    });
  };
};
