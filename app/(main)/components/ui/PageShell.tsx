'use client';

import React from 'react';

// =====================================================================
// Composants communs des pages (repris du portail Acteur).
// Styles : ./ui.css (chargé par app/(main)/layout.tsx, confiné
// sous .etp-root). Une page type :
//
//   <PageShell icon="pi-users" title="Examinateurs" subtitle="…" actions={…}>
//       <div className="etp-card">
//           <DataTable className="etp-list"
//               header={<TableToolbar title="Liste" search={q} onSearch={setQ}>…actions…</TableToolbar>}
//               footer={<ServerPagination page={page} rows={rows} totalElements={total}
//                                         onPage={goToPage} onRows={changePageSize} />} />
//       </div>
//   </PageShell>
// =====================================================================

export interface PageShellProps {
    /** Icône PrimeIcons, ex. "pi-users". */
    icon?: string;
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    /** Pastilles d'information sous le titre (session, compteurs…). */
    chips?: React.ReactNode;
    /** Boutons à droite du bandeau ; className "etp-hero-primary" = action principale (bouton blanc). */
    actions?: React.ReactNode;
    children?: React.ReactNode;
    className?: string;
    /** Bandeau plus bas (pages établissement). */
    compact?: boolean;
}

export function PageShell({ icon, title, subtitle, chips, actions, children, className, compact = false }: PageShellProps) {
    return (
        <div className={`etp-root${className ? ` ${className}` : ''}`}>
            <header className={`etp-hero${compact ? ' etp-hero--compact' : ''}`}>
                <div className="etp-hero-main">
                    {icon && (
                        <span className="etp-hero-icon" aria-hidden="true">
                            <i className={`pi ${icon}`} />
                        </span>
                    )}
                    <div style={{ minWidth: 0 }}>
                        <h1 className="etp-hero-title">{title}</h1>
                        {subtitle && <p className="etp-hero-subtitle">{subtitle}</p>}
                        {chips && <div className="etp-hero-chips">{chips}</div>}
                    </div>
                </div>
                {actions && <div className="etp-hero-actions">{actions}</div>}
            </header>
            {children}
        </div>
    );
}

export function HeroChip({ icon, children }: { icon?: string; children: React.ReactNode }) {
    return (
        <span className="etp-hero-chip">
            {icon && <i className={`pi ${icon}`} aria-hidden="true" />}
            {children}
        </span>
    );
}

export interface TableToolbarProps {
    icon?: string;
    title?: React.ReactNode;
    subtitle?: React.ReactNode;
    /** Recherche (affichée si onSearch est fourni). */
    search?: string;
    onSearch?: (value: string) => void;
    searchPlaceholder?: string;
    /** Actions à droite (exports, ajout…). */
    children?: React.ReactNode;
}

export function TableToolbar({ icon = 'pi-list', title, subtitle, search, onSearch, searchPlaceholder = 'Rechercher…', children }: TableToolbarProps) {
    return (
        <div className="etp-toolbar is-in-table">
            <div className="etp-toolbar-left">
                {title && (
                    <div className="etp-toolbar-title">
                        <span className="etp-toolbar-title-icon" aria-hidden="true">
                            <i className={`pi ${icon}`} />
                        </span>
                        <div>
                            <h3>{title}</h3>
                            {subtitle && <p>{subtitle}</p>}
                        </div>
                    </div>
                )}
            </div>
            <div className="etp-toolbar-right">
                {onSearch && (
                    <span className="etp-searchbox">
                        <i className="pi pi-search" aria-hidden="true" />
                        <input
                            type="search"
                            className="p-inputtext p-component"
                            value={search ?? ''}
                            onChange={(e) => onSearch(e.target.value)}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                        />
                    </span>
                )}
                {children}
            </div>
        </div>
    );
}

// Ligne de filtres dédiés sous la barre d'outils : champs uniformes (icône à l'intérieur),
// grille responsive, bouton "Effacer" quand au moins un filtre est rempli.
//   <ToolbarFilters onEffacer={...} actifs={n}>
//       <FiltreChamp icon="pi-phone" value={tel} onChange={setTel} placeholder="Téléphone" />
//   </ToolbarFilters>
export function ToolbarFilters({ children, actifs = 0, onEffacer }: { children: React.ReactNode; actifs?: number; onEffacer?: () => void }) {
    return (
        <div className="etp-filtres" role="search">
            {children}
            {onEffacer && actifs > 0 && (
                <button type="button" className="etp-filtres-effacer" onClick={onEffacer} title="Effacer les filtres">
                    <i className="pi pi-filter-slash" aria-hidden="true" />
                    Effacer <span className="etp-filtres-compte">{actifs}</span>
                </button>
            )}
        </div>
    );
}

export function FiltreChamp({
    icon,
    value,
    onChange,
    placeholder,
    type = 'text',
    large = false
}: {
    icon: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    type?: string;
    /** Occupe deux colonnes (ex. recherche générale en tête de la ligne de filtres). */
    large?: boolean;
}) {
    return (
        <span className={`etp-filtre${large ? ' etp-filtre--large' : ''}${value ? ' is-rempli' : ''}`}>
            <i className={`pi ${icon}`} aria-hidden="true" />
            <input type={type} className="p-inputtext p-component" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        </span>
    );
}

export interface ServerPaginationProps {
    /** Page courante (0-indexée). */
    page: number;
    rows: number;
    totalElements: number;
    onPage: (page: number) => void;
    onRows?: (rows: number) => void;
    sizes?: number[];
}

export function ServerPagination({ page, rows, totalElements, onPage, onRows, sizes = [10, 20, 50, 100] }: ServerPaginationProps) {
    const totalPages = rows > 0 ? Math.ceil(totalElements / rows) : 0;
    const debut = Math.max(0, Math.min(totalPages - 5, page - 2));
    return (
        <div className="etp-pagination">
            <div className="etp-pagination-info">
                <span>
                    {totalElements === 0 ? 0 : page * rows + 1} – {Math.min((page + 1) * rows, totalElements)} sur <strong>{totalElements.toLocaleString('fr-FR')}</strong>
                </span>
                {onRows && (
                    <select value={rows} onChange={(e) => onRows(Number(e.target.value))} className="etp-page-size" aria-label="Lignes par page">
                        {sizes.map((size) => (
                            <option key={size} value={size}>
                                {size} / page
                            </option>
                        ))}
                    </select>
                )}
            </div>
            <div className="etp-pagination-pages">
                <button type="button" className="etp-page-btn" onClick={() => onPage(page - 1)} disabled={page <= 0} aria-label="Page précédente">
                    <i className="pi pi-angle-left" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const p = i + debut;
                    return (
                        <button type="button" key={p} className={`etp-page-btn${page === p ? ' is-active' : ''}`} onClick={() => onPage(p)} aria-current={page === p ? 'page' : undefined}>
                            {p + 1}
                        </button>
                    );
                })}
                <button type="button" className="etp-page-btn" onClick={() => onPage(page + 1)} disabled={page >= totalPages - 1} aria-label="Page suivante">
                    <i className="pi pi-angle-right" />
                </button>
            </div>
        </div>
    );
}

export type StatusTone = 'ok' | 'ko' | 'warn' | 'info' | 'neutral';

export function StatusBadge({ tone, icon, children }: { tone: StatusTone; icon?: string; children: React.ReactNode }) {
    return (
        <span className={`etp-status is-${tone}`}>
            {icon && <i className={`pi ${icon}`} style={{ fontSize: 10 }} aria-hidden="true" />}
            {children}
        </span>
    );
}

export interface Segment<K extends string> {
    key: K;
    label: React.ReactNode;
    count?: number;
}

export function Segments<K extends string>({ value, onChange, segments, ariaLabel }: { value: K; onChange: (k: K) => void; segments: Segment<K>[]; ariaLabel?: string }) {
    return (
        <div className="etp-segments" role="tablist" aria-label={ariaLabel}>
            {segments.map((s) => (
                <button key={s.key} type="button" role="tab" aria-selected={value === s.key} className={`etp-segment${value === s.key ? ' is-active' : ''}`} onClick={() => onChange(s.key)}>
                    {s.label}
                    {s.count !== undefined && <span className="etp-segment-count">{s.count}</span>}
                </button>
            ))}
        </div>
    );
}
