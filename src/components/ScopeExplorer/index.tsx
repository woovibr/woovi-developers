import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { usePluginData } from '@docusaurus/useGlobalData';

import { slugify } from '../ApiLink';
import { readQuery, readQueryOr, writeQuery } from '../../utils/queryState';

import { createMatcher, getEndpoints, getScopeGroups } from './scopeCatalog';
import type { Endpoint, Scope, Spec } from './scopeCatalog';
import styles from './ScopeExplorer.module.css';

type View = 'scope' | 'endpoint';

const isView = (value: string): value is View =>
  value === 'scope' || value === 'endpoint';

const messages = {
  pt: {
    viewLabel: 'Buscar por',
    byScope: 'Por escopo',
    byEndpoint: 'Por endpoint',
    searchScope: 'Buscar escopo, ex.: CHARGE_POST ou cobrança',
    searchEndpoint: 'Buscar endpoint, ex.: POST /api/v1/charge',
    clear: 'Limpar busca',
    scopes: (count: number) => (count === 1 ? '1 escopo' : `${count} escopos`),
    endpoints: (count: number) =>
      count === 1 ? '1 endpoint' : `${count} endpoints`,
    empty: 'Nada encontrado para essa busca.',
    tryOther: (count: string) => `Ver ${count} na outra busca`,
    noEndpoint: 'Sem endpoint na referência pública da API.',
    noScope: 'Não exige escopo',
    unknownScope: 'Escopo não documentado',
    requires: 'Escopo necessário',
    copy: 'Copiar',
    copied: 'Copiado',
    seeScope: 'Ver tudo que este escopo libera',
    seeReference: 'Abrir na referência da API',
  },
  en: {
    viewLabel: 'Search by',
    byScope: 'By scope',
    byEndpoint: 'By endpoint',
    searchScope: 'Search scopes, e.g. CHARGE_POST or refund',
    searchEndpoint: 'Search endpoints, e.g. POST /api/v1/charge',
    clear: 'Clear search',
    scopes: (count: number) => (count === 1 ? '1 scope' : `${count} scopes`),
    endpoints: (count: number) =>
      count === 1 ? '1 endpoint' : `${count} endpoints`,
    empty: 'Nothing matches this search.',
    tryOther: (count: string) => `See ${count} in the other search`,
    noEndpoint: 'No endpoint in the public API reference.',
    noScope: 'No scope required',
    unknownScope: 'Scope not documented',
    requires: 'Required scope',
    copy: 'Copy',
    copied: 'Copied',
    seeScope: 'See everything this scope allows',
    seeReference: 'Open in the API reference',
  },
};

type Messages = (typeof messages)['pt'];

const CopyButton = ({ value, t }: { value: string; t: Messages }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return undefined;
    }

    const timer = setTimeout(() => setCopied(false), 1500);

    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
  };

  return (
    <button
      type='button'
      className={styles.copy}
      onClick={copy}
      aria-label={`${t.copy} ${value}`}
    >
      {copied ? t.copied : t.copy}
    </button>
  );
};

const EndpointLink = ({ endpoint, t }: { endpoint: Endpoint; t: Messages }) => (
  // Scalar renders /api in the browser, so the anchor is never in the static HTML
  <Link
    to={useBaseUrl(
      `/api#tag/${slugify(endpoint.tag)}/${endpoint.method}${endpoint.path}`,
    )}
    data-noBrokenLinkCheck
    className={styles.endpoint}
    title={t.seeReference}
  >
    <span className={clsx(styles.method, styles[`method${endpoint.method}`])}>
      {endpoint.method}
    </span>
    <code className={styles.path}>{endpoint.path}</code>
  </Link>
);

const ScopeCard = ({ scope, t }: { scope: Scope; t: Messages }) => (
  <li className={styles.card}>
    <div className={styles.cardHeader}>
      <code className={styles.scopeName}>{scope.name}</code>
      <CopyButton value={scope.name} t={t} />
    </div>
    <p className={styles.description}>{scope.description}</p>
    {scope.endpoints.length ? (
      <ul className={styles.plainList}>
        {scope.endpoints.map((endpoint) => (
          <li key={endpoint.id}>
            <EndpointLink endpoint={endpoint} t={t} />
          </li>
        ))}
      </ul>
    ) : (
      <p className={styles.muted}>{t.noEndpoint}</p>
    )}
  </li>
);

const EndpointCard = ({
  endpoint,
  onSelectScope,
  t,
}: {
  endpoint: Endpoint;
  onSelectScope: (scope: string) => void;
  t: Messages;
}) => (
  <li className={clsx(styles.card, styles.endpointCard)}>
    <div className={styles.endpointInfo}>
      <EndpointLink endpoint={endpoint} t={t} />
      <p className={styles.description}>{endpoint.summary}</p>
    </div>
    <div className={styles.required}>
      {endpoint.scope ? (
        <>
          <span className={styles.requiredLabel}>{t.requires}</span>
          <span className={styles.cardHeader}>
            <button
              type='button'
              className={styles.scopeChip}
              title={t.seeScope}
              onClick={() => onSelectScope(endpoint.scope ?? '')}
            >
              {endpoint.scope}
            </button>
            <CopyButton value={endpoint.scope} t={t} />
          </span>
        </>
      ) : (
        <span className={styles.muted}>
          {endpoint.scope === null ? t.noScope : t.unknownScope}
        </span>
      )}
    </div>
  </li>
);

/**
 * AppID scopes, searchable from either side: what a scope allows, and which
 * scope an endpoint needs. Endpoints come from the served OpenAPI spec, so a new
 * one shows up on the next build.
 */
export default function ScopeExplorer() {
  const { i18n } = useDocusaurusContext();
  const lang = i18n.currentLocale === 'en' ? 'en' : 'pt';
  const t = messages[lang];

  const data = usePluginData('docusaurus-plugin-redoc', 'woovi') as
    { spec?: Spec } | undefined;
  const spec = data?.spec;

  if (!spec) {
    throw new Error(
      '<ScopeExplorer>: the woovi spec is not in the build. Does the redocusaurus entry still carry `id: woovi`?',
    );
  }

  const [view, setView] = useState<View>('scope');
  const [query, setQuery] = useState('');

  // the page is server-rendered so the site search can index it: the URL is
  // only read once mounted, or hydration would not match
  useEffect(() => {
    setView(readQueryOr('view', isView, 'scope'));
    setQuery(readQuery('q') ?? '');
  }, []);

  const change = (nextView: View, nextQuery: string) => {
    setView(nextView);
    setQuery(nextQuery);
    writeQuery({
      view: nextView === 'scope' ? null : nextView,
      q: nextQuery || null,
    });
  };

  const endpoints = useMemo(() => getEndpoints(spec), [spec]);
  const groups = useMemo(
    () => getScopeGroups(endpoints, lang),
    [endpoints, lang],
  );

  const matches = useMemo(() => createMatcher(query), [query]);

  // endpoint summaries are in English: the scope's own text makes the endpoint
  // findable in the reader's language too
  const scopeTexts = useMemo(
    () =>
      new Map(
        groups.flatMap((group) =>
          group.scopes.map((scope) => [
            scope.name,
            `${scope.name} ${group.label} ${scope.description}`,
          ]),
        ),
      ),
    [groups],
  );

  const scopeSections = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          scopes: group.scopes.filter((scope) =>
            matches([group.code, group.label, scope.name, scope.description]),
          ),
        }))
        .filter((group) => group.scopes.length),
    [groups, matches],
  );

  const endpointSections = useMemo(() => {
    const byTag = new Map<string, Endpoint[]>();

    for (const endpoint of endpoints) {
      const { method, path, tag, summary, scope } = endpoint;

      const scopeText = scopeTexts.get(scope ?? '') ?? '';

      if (matches([method, path, tag, summary, scopeText], path)) {
        byTag.set(tag, [...(byTag.get(tag) ?? []), endpoint]);
      }
    }

    return [...byTag].sort(([a], [b]) => a.localeCompare(b, 'en'));
  }, [endpoints, matches, scopeTexts]);

  const scopeCount = scopeSections.reduce(
    (total, group) => total + group.scopes.length,
    0,
  );
  const endpointCount = endpointSections.reduce(
    (total, [, list]) => total + list.length,
    0,
  );

  const isScopeView = view === 'scope';
  const count = isScopeView ? scopeCount : endpointCount;
  const otherCount = isScopeView ? endpointCount : scopeCount;
  const otherLabel = isScopeView
    ? t.endpoints(endpointCount)
    : t.scopes(scopeCount);
  const placeholder = isScopeView ? t.searchScope : t.searchEndpoint;

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toggle} role='group' aria-label={t.viewLabel}>
          <button
            type='button'
            aria-pressed={isScopeView}
            className={clsx(styles.toggleItem, isScopeView && styles.active)}
            onClick={() => change('scope', query)}
          >
            {t.byScope}
          </button>
          <button
            type='button'
            aria-pressed={!isScopeView}
            className={clsx(styles.toggleItem, !isScopeView && styles.active)}
            onClick={() => change('endpoint', query)}
          >
            {t.byEndpoint}
          </button>
        </div>
        <div className={styles.searchBox}>
          <input
            type='text'
            className={styles.search}
            value={query}
            placeholder={placeholder}
            aria-label={placeholder}
            spellCheck={false}
            autoComplete='off'
            onChange={(event) => change(view, event.target.value)}
          />
          {query && (
            <button
              type='button'
              className={styles.clear}
              aria-label={t.clear}
              onClick={() => change(view, '')}
            >
              ×
            </button>
          )}
        </div>
        <span className={styles.count} role='status'>
          {isScopeView ? t.scopes(count) : t.endpoints(count)}
        </span>
      </div>

      <div className={styles.results}>
        {count === 0 && (
          <div className={styles.empty}>
            <p>{t.empty}</p>
            {otherCount > 0 && (
              <button
                type='button'
                className={styles.scopeChip}
                onClick={() =>
                  change(isScopeView ? 'endpoint' : 'scope', query)
                }
              >
                {t.tryOther(otherLabel)}
              </button>
            )}
          </div>
        )}

        {isScopeView &&
          scopeSections.map((group) => (
            <section key={group.code}>
              <h3 className={styles.groupTitle}>{group.label}</h3>
              <ul className={styles.plainList}>
                {group.scopes.map((scope) => (
                  <ScopeCard key={scope.name} scope={scope} t={t} />
                ))}
              </ul>
            </section>
          ))}

        {!isScopeView &&
          endpointSections.map(([tag, list]) => (
            <section key={tag}>
              <h3 className={styles.groupTitle}>{tag}</h3>
              <ul className={styles.plainList}>
                {list.map((endpoint) => (
                  <EndpointCard
                    key={endpoint.id}
                    endpoint={endpoint}
                    onSelectScope={(scope) => change('scope', scope)}
                    t={t}
                  />
                ))}
              </ul>
            </section>
          ))}
      </div>
    </div>
  );
}
