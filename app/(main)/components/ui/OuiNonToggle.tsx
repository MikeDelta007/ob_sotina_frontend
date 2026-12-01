'use client';

// Interrupteur pilule vert (oui) / rouge (non) avec libellé, repris du portail Acteur (AvisToggle).
// Pour afficher ou basculer un booléen dans une liste : Actif / Inactif, Validé / Rejeté, Oui / Non...
//   <OuiNonToggle value={row.actif} onChange={() => basculer(row)} ouiLabel="Actif" nonLabel="Inactif" />
// Sans onChange (ou readOnly), c'est un simple affichage d'état.

interface OuiNonToggleProps {
    value: boolean;
    onChange?: () => void;
    ouiLabel?: string;
    nonLabel?: string;
    disabled?: boolean;
    readOnly?: boolean;
    /** Info-bulle native ; le libellé de l'état est utilisé par défaut. */
    title?: string;
    /** Largeur en pixels (s'adapte aux libellés longs). */
    width?: number;
}

const OuiNonToggle = ({ value, onChange, ouiLabel = 'Oui', nonLabel = 'Non', disabled = false, readOnly = false, title, width = 104 }: OuiNonToggleProps) => {
    const label = value ? ouiLabel : nonLabel;
    const lectureSeule = readOnly || !onChange;
    const inactif = disabled || lectureSeule;

    return (
        <div
            role={lectureSeule ? 'status' : 'switch'}
            aria-checked={lectureSeule ? undefined : value}
            aria-disabled={lectureSeule ? undefined : disabled}
            aria-label={label}
            tabIndex={inactif ? -1 : 0}
            onClick={inactif ? undefined : onChange}
            onKeyDown={(e) => {
                if (!inactif && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onChange?.();
                }
            }}
            title={title ?? label}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                width: `${width}px`,
                height: '26px',
                borderRadius: '9999px',
                border: `1px solid ${value ? '#2f9e44' : '#c92a2a'}`,
                background: value ? 'linear-gradient(180deg, #51cf66, #2f9e44)' : 'linear-gradient(180deg, #ff8787, #c92a2a)',
                padding: '2px',
                cursor: lectureSeule ? 'default' : disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.6 : 1,
                userSelect: 'none',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.15)',
                transition: 'background 0.2s ease, border-color 0.2s ease'
            }}
        >
            <span
                style={{
                    flex: 1,
                    textAlign: value ? 'left' : 'right',
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    padding: value ? '0 6px 0 10px' : '0 10px 0 6px',
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                }}
            >
                {label}
            </span>
            <span
                style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    background: '#fff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
                    flexShrink: 0,
                    // Bouton à droite quand c'est "oui", à gauche quand c'est "non".
                    order: value ? 2 : -1
                }}
            />
        </div>
    );
};

export default OuiNonToggle;
