"use client"

import { useEffect, useRef, useState } from "react"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
} from "chart.js"
import { Line } from "react-chartjs-2"
import {
  getStatistiquesEvolution,
  getEvolutionCounterOptions,
  getStatistiquesEvolutionCompteur,
  exportEvolutionExcel,
  exportEvolutionPdf,
  exportEvolutionCompteurExcel,
  exportEvolutionCompteurPdf
} from "../services/api"
import { BarChart, Filter, Search, Calendar, CurrencyDollar, FileEarmarkExcel, FileEarmarkPdf, CaretDownFill } from "react-bootstrap-icons"
import { Button } from "react-bootstrap"
import { useToast } from "../hooks/useToast"
import ToastContainer from "../components/ToastContainer"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

const formatSubtitle = (...values) =>
  values.filter((value) => value != null && String(value).trim() !== "").join(" - ")

const formatConsommation = (value, unit) =>
  value == null
    ? "-"
    : `${Number(value).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${unit}`

export default function Evolution() {
  const [mode, setMode] = useState("propriete")
  const [rg, setRg] = useState("")
  const [compteurs, setCompteurs] = useState([])
  const [compteursLoading, setCompteursLoading] = useState(true)
  const [compteursError, setCompteursError] = useState("")
  const [compteurId, setCompteurId] = useState("")
  const [compteurSearch, setCompteurSearch] = useState("")
  const [compteurSelectOpen, setCompteurSelectOpen] = useState(false)
  const compteurSelectRef = useRef(null)
  const compteurSearchInputRef = useRef(null)
  const [annee, setAnnee] = useState(new Date().getFullYear().toString())
  const [statistiques, setStatistiques] = useState(null)
  const [loading, setLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState({ excel: false, pdf: false })
  const { toasts, addToast, removeToast } = useToast()

  const nomsMois = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ]

  useEffect(() => {
    let active = true
    getEvolutionCounterOptions()
      .then((options) => {
        if (active) setCompteurs(options)
      })
      .catch((err) => {
        if (active) setCompteursError(err.message)
      })
      .finally(() => {
        if (active) setCompteursLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (compteurSelectOpen) compteurSearchInputRef.current?.focus()
  }, [compteurSelectOpen])

  useEffect(() => {
    if (!compteurSelectOpen) return undefined

    const closeOnOutsideClick = (event) => {
      if (!compteurSelectRef.current?.contains(event.target)) {
        setCompteurSelectOpen(false)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setCompteurSelectOpen(false)
    }

    document.addEventListener("mousedown", closeOnOutsideClick)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [compteurSelectOpen])

  const compteurSelectionne = compteurs.find(
    (compteur) => String(compteur.compteurId) === compteurId
  )
  const compteursFiltres = compteurs.filter((compteur) =>
    `RG ${compteur.proprieteRg} ${compteur.numeroCompteur} ${compteur.typeCompteur} ${compteur.proprieteNom || ""}`
      .toLocaleLowerCase()
      .includes(compteurSearch.trim().toLocaleLowerCase())
  )

  const handleFiltrer = async () => {
    if (!annee.trim() || (mode === "propriete" && !rg.trim()) || (mode === "compteur" && !compteurId)) {
      addToast(mode === "propriete"
        ? "Veuillez remplir le RG de la propriété et l'année"
        : "Veuillez sélectionner un compteur et une année", "warning")
      return
    }

    setLoading(true)
    try {
      const data = mode === "propriete"
        ? await getStatistiquesEvolution(rg.trim(), annee.trim())
        : await getStatistiquesEvolutionCompteur(compteurId, annee.trim())
      setStatistiques(data)
      addToast(mode === "propriete"
        ? `Statistiques chargées pour la propriété RG ${rg} - ${annee}`
        : `Statistiques chargées pour le compteur sélectionné - ${annee}`, "success")
    } catch (err) {
      addToast(err.message, "error")
      setStatistiques(null)
    } finally {
      setLoading(false)
    }
  }

  const handleExportExcel = async () => {
    if (!statistiques) return

    setExportLoading(prev => ({ ...prev, excel: true }))
    try {
      const blob = mode === "propriete"
        ? await exportEvolutionExcel(statistiques.propriete.rg, statistiques.annee)
        : await exportEvolutionCompteurExcel(statistiques.compteur.id, statistiques.annee)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = mode === "propriete"
        ? `evolution_paiements_${statistiques.propriete.rg}_${annee}.xlsx`
        : `evolution_compteur_${statistiques.compteur.id}_${annee}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      addToast("Fichier Excel téléchargé avec succès", "success")
    } catch (err) {
      addToast(err.message, "error")
    } finally {
      setExportLoading(prev => ({ ...prev, excel: false }))
    }
  }

  const handleExportPdf = async () => {
    if (!statistiques) return

    setExportLoading(prev => ({ ...prev, pdf: true }))
    try {
      const blob = mode === "propriete"
        ? await exportEvolutionPdf(statistiques.propriete.rg, statistiques.annee)
        : await exportEvolutionCompteurPdf(statistiques.compteur.id, statistiques.annee)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = mode === "propriete"
        ? `evolution_paiements_${statistiques.propriete.rg}_${annee}.pdf`
        : `evolution_compteur_${statistiques.compteur.id}_${annee}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      addToast("Fichier PDF téléchargé avec succès", "success")
    } catch (err) {
      addToast(err.message, "error")
    } finally {
      setExportLoading(prev => ({ ...prev, pdf: false }))
    }
  }

  const formatMontantFR = (montant) => {
    if (montant == null) return "-"
    return (
      montant
        .toLocaleString("fr-FR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
        .replace(/\u202F/g, " ") + " Ar"
    )
  }

  const consommationUnit = String(statistiques?.compteur?.typeCompteur || "").toLowerCase().includes("eau")
    ? "m³"
    : "kWh"
  const chartLabels = statistiques?.statistiques.map((stat) => stat.nomMois) || []
  const montantChartData = statistiques ? {
    labels: chartLabels,
    datasets: [{
        label: "Montant",
        data: statistiques.statistiques.map((stat) => stat.montant),
        borderColor: "#0d9488",
        backgroundColor: "rgba(13, 148, 136, 0.12)",
        borderWidth: 3,
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 7,
        pointBackgroundColor: "#ffffff",
        pointBorderColor: "#0d9488",
        pointBorderWidth: 3,
    }]
  } : null
  const consommationChartData = statistiques && mode === "compteur" ? {
    labels: chartLabels,
    datasets: [{
          label: "Consommation",
          data: statistiques.statistiques.map((stat) => stat.consommationKwh),
          borderColor: "#7c3aed",
          backgroundColor: "rgba(124, 58, 237, 0.1)",
          borderWidth: 3,
          fill: true,
          tension: 0.35,
          spanGaps: false,
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: "#ffffff",
          pointBorderColor: "#7c3aed",
          pointBorderWidth: 3,
    }]
  } : null

  const montantChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: "index" },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => `Montant : ${formatMontantFR(context.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Mois",
        },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        title: { display: true, text: "Montant (Ar)" },
        ticks: { callback: (value) => Number(value).toLocaleString("fr-FR") },
        grid: { color: "rgba(148, 163, 184, 0.18)" },
      },
    }
  }

  const consommationChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: "index" },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => `Consommation : ${formatConsommation(context.parsed.y, consommationUnit)}`,
        },
      },
    },
    scales: {
      x: {
        title: { display: true, text: "Mois" },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        title: { display: true, text: `Consommation (${consommationUnit})` },
        ticks: { callback: (value) => Number(value).toLocaleString("fr-FR") },
        grid: { color: "rgba(148, 163, 184, 0.18)" },
      },
    },
  }
  const hasConsumptionData = statistiques?.statistiques.some((stat) => stat.consommationKwh != null)

  return (
    <>
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      <div className="page-container">
        <div className="page-header animate-fade-in-down">
          <div className="page-header-content animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
            <div className="page-icon" style={{ background: "linear-gradient(135deg, #0ee2f5ff 0%, #7c3aed 100%)" }}>
              <BarChart size={28} />
            </div>
            <div>
              <h2 className="page-title">Évolution des paiements</h2>
              <p className="page-subtitle">Suivez l'évolution des paiements par propriété ou par compteur et par année</p>
            </div>
          </div>
        </div>

        {/* Formulaire de filtrage */}
        <div
          className={`evolution-form animate-fade-in-up${mode === "compteur" && compteurSelectOpen ? " counter-select-open" : ""}`}
          style={{ animationDelay: "0.2s" }}
        >
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">
                Mode d’évolution
              </label>
              <select
                value={mode}
                onChange={(event) => {
                  setMode(event.target.value)
                  setStatistiques(null)
                }}
                className="form-input"
              >
                <option value="propriete">Par propriété</option>
                <option value="compteur">Par compteur</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                <Search size={16} />
                {mode === "propriete" ? "RG de la propriété" : "Compteur (RG — numéro — type)"}
              </label>
              {mode === "propriete" ? (
                <input
                  type="text"
                  placeholder="Entrez le RG de la propriété..."
                  value={rg}
                  onChange={(e) => setRg(e.target.value)}
                  className="form-input"
                />
              ) : (
                <div className={`counter-select${compteurSelectOpen ? " is-open" : ""}`} ref={compteurSelectRef}>
                  <div className="counter-select-control">
                    <input
                      ref={compteurSearchInputRef}
                      type="text"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-haspopup="listbox"
                      aria-expanded={compteurSelectOpen}
                      aria-controls="evolution-counter-options"
                      value={compteurSelectOpen
                        ? compteurSearch
                        : compteurSelectionne
                          ? `RG ${compteurSelectionne.proprieteRg} — ${compteurSelectionne.numeroCompteur} (${compteurSelectionne.typeCompteur})`
                          : ""}
                      onFocus={() => {
                        setCompteurSearch("")
                        setCompteurSelectOpen(true)
                      }}
                      onChange={(event) => {
                        setCompteurSearch(event.target.value)
                        setCompteurId("")
                        setCompteurSelectOpen(true)
                      }}
                      placeholder={compteursLoading ? "Chargement des compteurs..." : "Rechercher ou sélectionner un compteur"}
                      className="form-input counter-select-input"
                      disabled={compteursLoading || compteurs.length === 0}
                    />
                    <CaretDownFill size={12} aria-hidden="true" className="counter-select-caret" />
                  </div>
                  {compteurSelectOpen && (
                    <div className="counter-select-menu">
                      <div id="evolution-counter-options" className="counter-select-options" role="listbox" aria-label="Compteurs">
                        {compteursFiltres.length > 0 ? compteursFiltres.map((compteur) => {
                          const label = `RG ${compteur.proprieteRg} — ${compteur.numeroCompteur} (${compteur.typeCompteur})`
                          const isSelected = String(compteur.compteurId) === compteurId
                          return (
                            <button
                              key={compteur.compteurId}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              className={`counter-select-option${isSelected ? " selected" : ""}`}
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => {
                                setCompteurId(String(compteur.compteurId))
                                setCompteurSearch("")
                                setCompteurSelectOpen(false)
                              }}
                            >
                              {label}
                            </button>
                          )
                        }) : (
                          <div className="counter-select-empty">Aucun compteur correspondant.</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                <Calendar size={16} />
                Année
              </label>
              <input
                type="number"
                placeholder="Ex: 2024"
                value={annee}
                onChange={(e) => setAnnee(e.target.value)}
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Action</label>
              <Button
                onClick={handleFiltrer}
                disabled={loading || (mode === "compteur" && (compteursLoading || !compteurId))}
                className="filter-btn"
                style={{ background: "linear-gradient(135deg, #0ee2f5ff 0%, #7c3aed 100%)" }}
              >
                <Filter size={18} />
                {loading ? "Chargement..." : "Filtrer"}
              </Button>
            </div>
          </div>
          {mode === "compteur" && compteursError && (
            <div className="alert alert-danger mt-3 mb-0" role="alert">{compteursError}</div>
          )}
          {mode === "compteur" && !compteursLoading && !compteursError && compteurs.length === 0 && (
            <div className="alert alert-info mt-3 mb-0" role="status">
              Aucun compteur avec un historique de paiement n’est disponible.
            </div>
          )}
        </div>

        {loading && (
          <div className="loading-state animate-fade-in">
            <div className="spinner-border text-primary" />
            <p>Calcul des statistiques en cours...</p>
          </div>
        )}

        {statistiques && !loading && (
          <div className="results-container animate-fade-in-up" style={{ animationDelay: "0.3s" }}>
            {/* En-tête des résultats */}
            <div className="results-header">
              <div className="compteur-info">
                {mode === "propriete" ? (
                  <>
                    <h3>Propriété — RG : {statistiques.propriete.rg}</h3>
                    <p>
                      {formatSubtitle(
                        statistiques.propriete.nomPropriete,
                        statistiques.propriete.quartier,
                        statistiques.propriete.adresse,
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <h3>Compteur — {statistiques.compteur.numeroCompteur} ({statistiques.compteur.typeCompteur})</h3>
                    <p>
                      {formatSubtitle(
                        statistiques.compteur.rg,
                        statistiques.compteur.quartier,
                        statistiques.compteur.adresse,
                      )}
                    </p>
                  </>
                )}
              </div>
              <div className="total-annuel">
                <div className="total-icon">
                  <CurrencyDollar size={24} />
                </div>
                <div>
                  <div className="total-label">Total annuel {statistiques.annee}</div>
                  <div className="total-value">{formatMontantFR(statistiques.totalAnnuel)}</div>
                </div>
              </div>
            </div>
            {/* Tableau des statistiques avec boutons d'export */}
            <div className="table-section">
              <div className="table-header">
                <h4 className="section-title">Détails par mois</h4>
                <div className="export-buttons">
                  <Button
                    onClick={handleExportExcel}
                    disabled={exportLoading.excel}
                    className="export-btn excel-btn"
                    size="sm"
                  >
                    <FileEarmarkExcel size={16} />
                    {exportLoading.excel ? "..." : "Excel"}
                  </Button>
                  <Button
                    onClick={handleExportPdf}
                    disabled={exportLoading.pdf}
                    className="export-btn pdf-btn"
                    size="sm"
                  >
                    <FileEarmarkPdf size={16} />
                    {exportLoading.pdf ? "..." : "PDF"}
                  </Button>
                </div>
              </div>
              <div className="table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mois</th>
                      {mode === "compteur" && <th>N° Facture</th>}
                      {mode === "compteur" && <th>Consommation ({consommationUnit})</th>}
                      <th>Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mode === "compteur"
                      ? statistiques.lignes.map((ligne, index) => (
                        <tr key={ligne.id} className="animate-fade-in-up" style={{ animationDelay: `${0.4 + index * 0.05}s` }}>
                          <td><strong>{ligne.nomMois}</strong></td>
                          <td>{ligne.numeroFacture}</td>
                          <td>{formatConsommation(ligne.consommationKwh, consommationUnit)}</td>
                          <td>
                            <span className={`montant ${ligne.montant > 0 ? 'text-success' : 'text-muted'}`}>
                              {formatMontantFR(ligne.montant)}
                            </span>
                          </td>
                        </tr>
                      ))
                      : statistiques.statistiques.map((stat, index) => (
                        <tr key={stat.mois} className="animate-fade-in-up" style={{ animationDelay: `${0.4 + index * 0.05}s` }}>
                          <td><strong>{stat.nomMois}</strong></td>
                          <td>
                            <span className={`montant ${stat.montant > 0 ? 'text-success' : 'text-muted'}`}>
                              {formatMontantFR(stat.montant)}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Graphiques d'évolution */}
            <div className="chart-section">
              <h4 className="section-title">
                {mode === "propriete" ? "Évolution des montants" : "Évolution du compteur"}
              </h4>
              <div className={`evolution-chart-grid${mode === "compteur" ? " evolution-chart-grid--split" : ""}`}>
                <div className="evolution-chart-card">
                  {mode === "compteur" && <h5 className="evolution-chart-title">Montant (Ar)</h5>}
                  <div className="chart-container">
                    <div className="chart-wrapper">
                      <Line data={montantChartData} options={montantChartOptions} />
                    </div>
                  </div>
                </div>
                {mode === "compteur" && (
                  <div className="evolution-chart-card">
                    <h5 className="evolution-chart-title">Consommation ({consommationUnit})</h5>
                    <div className="chart-container">
                      {hasConsumptionData ? (
                        <div className="chart-wrapper">
                          <Line data={consommationChartData} options={consommationChartOptions} />
                        </div>
                      ) : (
                        <div className="no-chart-data">
                          <p className="text-muted">Aucune donnée de consommation disponible pour cette année</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {!statistiques && !loading && (
          <div className="empty-state animate-fade-in">
            <BarChart size={64} className="text-muted mb-4" />
            <h3 className="empty-title">Aucune statistique affichée</h3>
            <p className="empty-subtitle">
              {mode === "propriete"
                ? 'Veuillez saisir le RG d’une propriété et une année, puis cliquer sur « Filtrer » pour voir son évolution.'
                : 'Veuillez sélectionner un compteur et une année, puis cliquer sur « Filtrer » pour voir son évolution.'}
            </p>
          </div>
        )}
      </div>
    </>
  )
}