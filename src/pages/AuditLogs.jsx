import { useCallback, useEffect, useState } from "react"
import { Button, Form, Spinner, Table } from "react-bootstrap"
import { getAuditLogs } from "../services/api"

const PAGE_SIZE = 50

const actionLabels = {
  CREATE: "Ajout",
  UPDATE: "Modification",
  DELETE: "Suppression",
}

const entityLabels = {
  PROPRIETE: "Propriété",
  COMPTEUR: "Compteur",
  LOT_PAIEMENT: "Lot de paiement",
  DOCUMENT_LOT: "Document de paiement",
  UTILISATEUR: "Utilisateur",
}

const propertyActionSummaries = {
  CREATE: "Création de la propriété",
  UPDATE: "Modification de la propriété",
  DELETE: "Suppression de la propriété",
}

function formatDate(value) {
  return new Date(value).toLocaleString("fr-FR")
}

function getSummaryLabel(log) {
  if (log.entity === "PROPRIETE") {
    const rg = log.after?.rg || log.before?.rg
    const actionSummary = propertyActionSummaries[log.action]
    if (rg && actionSummary) return `${actionSummary} — RG ${rg}`
  }

  return log.summary
}

function formatSnapshot(value) {
  if (!value) return null
  return JSON.stringify(value, null, 2)
}

function getChangedFields(before, after) {
  const beforeFields = before && typeof before === "object" ? before : {}
  const afterFields = after && typeof after === "object" ? after : {}

  return new Set(
    [...new Set([...Object.keys(beforeFields), ...Object.keys(afterFields)])]
      .filter((field) => JSON.stringify(beforeFields[field]) !== JSON.stringify(afterFields[field]))
  )
}

function getElementLabel(log) {
  const snapshot = log.after || log.before || {}

  if (log.entity === "PROPRIETE") {
    const rg = log.after?.rg || log.before?.rg
    return rg ? `Propriété — RG ${rg}` : `Propriété${log.entityId ? ` #${log.entityId}` : ""}`
  }

  if (log.entity === "COMPTEUR") {
    const numero = snapshot.numeroCompteur || log.elementDetails?.numeroCompteur
    const type = snapshot.typeCompteur || log.elementDetails?.typeCompteur
    const rg = snapshot.rgPropriete || log.before?.rgPropriete || log.relatedProprieteRG
    const compteur = numero
      ? `Compteur ${numero}${type ? ` (${type})` : ""}`
      : `Compteur #${log.entityId}`
    const propriete = rg
      ? `RG ${rg}`
      : snapshot.propriete
        ? `Propriété ${snapshot.propriete}`
        : null

    return [compteur, propriete].filter(Boolean).join(" — ")
  }

  return `${entityLabels[log.entity] || log.entity}${log.entityId ? ` #${log.entityId}` : ""}`
}

function AuditSnapshot({ title, value, changedFields }) {
  if (changedFields === null) {
    return <pre className="audit-snapshot"><strong>{title}</strong>{"\n"}{formatSnapshot(value)}</pre>
  }

  return (
    <pre className="audit-snapshot">
      <strong>{title}</strong>{"\n"}
      {Object.entries(value || {}).map(([field, fieldValue]) => (
        <span
          key={field}
          className={`audit-snapshot-field${changedFields.has(field) ? " audit-changed-field" : ""}`}
        >
          <strong>{JSON.stringify(field)}: </strong>{JSON.stringify(fieldValue, null, 2)}
        </span>
      ))}
    </pre>
  )
}

export default function AuditLogs() {
  const [logs, setLogs] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [filters, setFilters] = useState({
    user: "",
    action: "",
    entity: "",
    from: "",
    to: "",
  })

  const loadLogs = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const result = await getAuditLogs({ ...filters, page })
      setLogs(result.items)
      setTotal(result.total)
      setTotalPages(result.totalPages)
    } catch (err) {
      setError(err.message || "Impossible de charger le journal d’audit.")
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  const updateFilter = (event) => {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters({ user: "", action: "", entity: "", from: "", to: "" })
    setPage(1)
  }

  return (
    <div className="page-container audit-page animate-fadeInUp">
      <header className="page-header">
        <div>
          <h2 className="page-title">Journal des actions</h2>
          <p className="page-subtitle">Historique des opérations effectuées dans l’application</p>
        </div>
        <strong>{total.toLocaleString("fr-FR")} action(s)</strong>
      </header>

      <section className="audit-filters" aria-label="Filtres du journal">
        <Form.Group>
          <Form.Label>Utilisateur</Form.Label>
          <Form.Control
            name="user"
            value={filters.user}
            onChange={updateFilter}
            placeholder="Nom ou email"
          />
        </Form.Group>
        <Form.Group>
          <Form.Label>Action</Form.Label>
          <Form.Select name="action" value={filters.action} onChange={updateFilter}>
            <option value="">Toutes</option>
            <option value="CREATE">Ajout</option>
            <option value="UPDATE">Modification</option>
            <option value="DELETE">Suppression</option>
          </Form.Select>
        </Form.Group>
        <Form.Group>
          <Form.Label>Élément</Form.Label>
          <Form.Select name="entity" value={filters.entity} onChange={updateFilter}>
            <option value="">Tous</option>
            {Object.entries(entityLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Form.Select>
        </Form.Group>
        <Form.Group>
          <Form.Label>Du</Form.Label>
          <Form.Control type="date" name="from" value={filters.from} onChange={updateFilter} />
        </Form.Group>
        <Form.Group>
          <Form.Label>Au</Form.Label>
          <Form.Control type="date" name="to" value={filters.to} onChange={updateFilter} />
        </Form.Group>
        <Button variant="outline-secondary" onClick={clearFilters}>Effacer les filtres</Button>
      </section>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <div className="table-responsive audit-table-wrapper">
        <Table striped bordered hover responsive className="align-middle mb-0">
          <thead>
            <tr>
              <th>Date et heure</th>
              <th>Utilisateur</th>
              <th>Action</th>
              <th>Élément</th>
              <th>Détails</th>
              <th>Changements</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="text-center py-4"><Spinner animation="border" size="sm" /> Chargement…</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan="6" className="text-center text-muted py-4">Aucune action enregistrée pour ces filtres.</td></tr>
            ) : logs.map((log) => {
              const changedFields = log.action === "UPDATE"
                ? getChangedFields(log.before, log.after)
                : null

              return (
                <tr key={log.id}>
                <td>{formatDate(log.createdAt)}</td>
                <td>
                  <div>{log.actorName}</div>
                  {log.actorEmail && <small className="text-muted">{log.actorEmail}</small>}
                  <div><small className="text-muted">{log.actorRole}</small></div>
                </td>
                <td>{actionLabels[log.action] || log.action}</td>
                <td>{getElementLabel(log)}</td>
                <td>{getSummaryLabel(log)}</td>
                <td>
                  {(log.before || log.after) && (
                    <details>
                      <summary>Voir</summary>
                      {log.before && <AuditSnapshot title="Avant" value={log.before} changedFields={changedFields} />}
                      {log.after && <AuditSnapshot title="Après" value={log.after} changedFields={changedFields} />}
                    </details>
                  )}
                </td>
                </tr>
              )
            })}
          </tbody>
        </Table>
      </div>

      <footer className="audit-pagination">
        <span>Page {page} sur {Math.max(totalPages, 1)}</span>
        <div className="d-flex gap-2">
          <Button variant="outline-primary" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
            Précédent
          </Button>
          <Button variant="outline-primary" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>
            Suivant
          </Button>
        </div>
      </footer>
      <small className="text-muted">Affichage de {PAGE_SIZE} actions maximum par page. L’historique débute à l’activation du journal.</small>
    </div>
  )
}
