import type { ReactNode } from 'react'

interface FormFieldProps {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
  className?: string
}

// Bloc label + champ + message d'erreur, réutilisé par tous les formulaires du module
// personnel (fiche personnel, mon profil). Styles : .ui-form-field (styles/layout/_ui-theme.scss).
export function FormField({ label, required, error, hint, children, className }: FormFieldProps) {
  return (
    <div className={`ui-form-field ${className ?? ''}`}>
      <label>
        {required && <span className="mr-1 text-red-600">*</span>}
        {label}
      </label>
      {children}
      {error ? <small className="p-error">{error}</small> : hint ? <small>{hint}</small> : null}
    </div>
  )
}

// Icône par défaut selon le titre de la section (même rendu que les cartes de formulaire du portail Acteur).
const ICONES_SECTION: Record<string, string> = {
  'Identité': 'pi-user',
  'Coordonnées bancaires': 'pi-credit-card',
  'Véhicule': 'pi-car',
  'Rattachement': 'pi-sitemap',
}

// Carte de section regroupant plusieurs FormField : en-tête avec pastille d'icône, fond blanc.
export function FormSection({ title, icon, children }: { title: string; icon?: string; children: ReactNode }) {
  const pi = icon ?? ICONES_SECTION[title] ?? 'pi-file-edit'
  return (
    <section className="ui-form-section">
      <h4>
        <span className="ui-form-section-icon"><i className={`pi ${pi}`} /></span>
        {title}
      </h4>
      {children}
    </section>
  )
}
