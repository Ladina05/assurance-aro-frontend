"use client"

import { useCallback, useEffect, useState } from "react"
import {
  getProprietes,
  payBatch,
  createFacture,
  deleteFacture
} from "../services/api"
import { Modal, Button, Form, OverlayTrigger, Tooltip, } from "react-bootstrap"
import {
  HouseSlashFill,
  Search,
  XCircleFill,
  PlusCircleFill,
  TrashFill,
  CashStack,
  Filter,
  EyeFill
} from "react-bootstrap-icons"
import ConfirmDialog from "../components/ConfirmDialog"
import { useToast } from "../hooks/useToast"
import ToastContainer from "../components/ToastContainer"
export default function NonLoues() {
  const [proprietes, setProprietes] = useState([])
  const [loading, setLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [currentPropriete, setCurrentPropriete] = useState(null)
  const [form, setForm] = useState({
    numeroFacture: "",
    montant: "",
    selectedCompteur: "",
    mois: (new Date().getMonth() + 1).toString(), // Convertir en string pour le select
    annee: new Date().getFullYear().toString() // Convertir en string pour l'input
  });
  const [searchText, setSearchText] = useState("")
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showPayConfirm, setShowPayConfirm] = useState(false)
  const [itemToDelete, setItemToDelete] = useState(null)
  const { toasts, addToast, removeToast } = useToast()
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({
    codeImmeuble: "",
    codeLocal: "",
    province: "",
    quartier: "",
    nomPropriete: "",
    rg: "",
    typeBien: "",
    adresse: "",
    localisation: "",
    numeroCompteur: "",
    numeroFacture: "",
    montant: ""
  })
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [proprieteDetail, setProprieteDetail] = useState(null);

  const [moisPaiement, setMoisPaiement] = useState(new Date().getMonth() + 1)
  const [anneePaiement, setAnneePaiement] = useState(new Date().getFullYear())

  const formatMontant = (montant) => {
    if (montant == null) return "-"
    return (
      montant
        .toLocaleString("fr-FR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
        .replace(/\u202F/g, "  ")
    )
  }

  const getUniteConsommation = (typeCompteur) =>
    String(typeCompteur || "").toLowerCase().includes("eau") ? "m³" : "kWh"

  const formatConsommation = (consommation, typeCompteur) => {
    if (consommation == null) return "-"
    return `${Number(consommation).toLocaleString("fr-FR", {
      maximumFractionDigits: 2,
    })} ${getUniteConsommation(typeCompteur)}`
  }

  const getLignesCompteurs = (compteurs = []) => {
    return compteurs.flatMap((compteur) => {
      const factures = compteur.factures || []
      if (factures.length === 0) {
        return [{ id: `compteur-${compteur.id}`, compteur, facture: null }]
      }

      return factures.map((facture) => ({
        id: `facture-${facture.id}`,
        compteur,
        facture,
      }))
    })
  }

  const getLignesFacturesAffichees = (lignesCompteurs, montantsAffiches) => {
    const clesFacturesGroupees = new Set(
      montantsAffiches.filter(({ estTotal }) => estTotal).map(({ cle }) => cle)
    )
    const clesFacturesAffichees = new Set()

    return lignesCompteurs.flatMap((ligne) => {
      const numeroFacture = ligne.facture?.numeroFacture?.trim()
      const cleFacture = numeroFacture
        ? JSON.stringify([numeroFacture, ligne.facture.mois, ligne.facture.annee])
        : null

      if (cleFacture && clesFacturesGroupees.has(cleFacture)) {
        if (clesFacturesAffichees.has(cleFacture)) return []
        clesFacturesAffichees.add(cleFacture)
        return [{ ...ligne, afficherFacture: true }]
      }

      const afficherFacture = !cleFacture || !clesFacturesAffichees.has(cleFacture)
      if (cleFacture) clesFacturesAffichees.add(cleFacture)
      return [{ ...ligne, afficherFacture }]
    })
  }

  const getMontantsAffiches = (compteurs, lignesCompteurs) => {
    const groupes = new Map()

    lignesCompteurs.forEach(({ compteur, facture }) => {
      const numeroFacture = facture?.numeroFacture?.trim()
      if (!numeroFacture) return

      const cle = JSON.stringify([numeroFacture, facture.mois, facture.annee])
      const groupe = groupes.get(cle) || { factures: [], compteurIds: new Set() }
      groupe.factures.push(facture)
      groupe.compteurIds.add(compteur.id)
      groupes.set(cle, groupe)
    })

    const groupesTousCompteurs = new Map(
      Array.from(groupes.entries()).filter(([, groupe]) =>
        groupe.factures.length === compteurs.length &&
        groupe.compteurIds.size === compteurs.length
      )
    )
    const groupesAffiches = new Set()

    return lignesCompteurs.flatMap(({ id, facture }) => {
      if (!facture) return [{ id, montant: null, estTotal: false }]

      const numeroFacture = facture.numeroFacture?.trim()
      const cle = numeroFacture
        ? JSON.stringify([numeroFacture, facture.mois, facture.annee])
        : null
      const groupe = cle ? groupesTousCompteurs.get(cle) : null

      if (!groupe) {
        return [{ id, montant: facture.montant, estTotal: false }]
      }

      if (groupesAffiches.has(cle)) return []
      groupesAffiches.add(cle)

      return [{
        id: `total-${cle}`,
        cle,
        montant: groupe.factures.reduce((total, item) => total + (Number(item.montant) || 0), 0),
        estTotal: true
      }]
    })
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getProprietes(false);

      const processedData = data.map((propriete) => ({
        id: propriete.id,
        codeImmeuble: propriete.codeImmeuble || "",
        codeLocal: propriete.codeLocal || "",
        nomPropriete: propriete.nomPropriete || "",
        rg: propriete.rg || "",
        typeBien: propriete.typeBien || "",
        province: propriete.province || "",
        adresse: propriete.adresse || "",
        quartier: propriete.quartier || "",
        localisation: propriete.localisation || "",
        loue: propriete.loue || false,
        compteurs: Array.isArray(propriete.compteurs)
          ? propriete.compteurs.map((compteur) => ({
            id: compteur.id,
            numeroCompteur: compteur.numeroCompteur || "",
            typeCompteur: compteur.typeCompteur || "eau",
            factures: compteur.factures || []
          }))
          : []
      }));

      setProprietes(processedData);
    } catch (err) {
      console.error('Erreur lors du chargement:', err);
      addToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [addToast])

  useEffect(() => {
    load()
  }, [load])

  const handleShowModal = (propriete) => {
    setCurrentPropriete(propriete)
    setForm({
      numeroFacture: "",
      montant: "",
      selectedCompteur: propriete.compteurs?.[0]?.id?.toString() || "",
      consommationsKwh: {},
      mois: (new Date().getMonth() + 1).toString(),
      annee: new Date().getFullYear().toString()
    })
    setShowModal(true)
  }

  const handleCloseModal = () => setShowModal(false)

  const handleSubmit = async () => {
    if (!form.numeroFacture || !form.montant || !form.mois || !form.annee) {
      addToast("Veuillez remplir tous les champs obligatoires", "warning")
      return
    }

    if (currentPropriete && currentPropriete.compteurs.length === 0) {
      addToast("Impossible d'ajouter une facture : cette propriété ne possède aucun compteur associé.", "error")
      return
    }

    const compteursSelectionnes = form.selectedCompteur === "tous"
      ? currentPropriete?.compteurs || []
      : (currentPropriete?.compteurs || []).filter(
        (compteur) => String(compteur.id) === form.selectedCompteur
      )

    if (compteursSelectionnes.length === 0) {
      addToast("Veuillez sélectionner au moins un compteur", "warning")
      return
    }

    const consommationInvalide = compteursSelectionnes.some((compteur) => {
      const value = form.consommationsKwh?.[compteur.id]
      return value === undefined || value === null || String(value).trim() === "" ||
        !Number.isFinite(Number(value)) || Number(value) < 0
    })
    if (consommationInvalide) {
      addToast("Veuillez saisir une consommation valide pour chaque compteur sélectionné", "warning")
      return
    }

    try {
      console.log('Début de la création des factures...', form);

      if (form.selectedCompteur === "tous") {
        const totalMontant = Number(form.montant)
        const nb = currentPropriete.compteurs.length
        if (nb === 0) return

        const montantParCompteur = Number((totalMontant / nb).toFixed(2))

        let sommeAttribuee = 0
        const updates = currentPropriete.compteurs.map((compteur, index) => {
          let montantFinal = montantParCompteur
          sommeAttribuee += montantFinal
          if (index === nb - 1) {
            montantFinal = Number((totalMontant - (sommeAttribuee - montantFinal)).toFixed(2))
          }

          const factureData = {
            compteurId: compteur.id,
            numeroFacture: form.numeroFacture,
            montant: montantFinal,
            consommationKwh: Number(form.consommationsKwh[compteur.id]),
            mois: parseInt(form.mois),
            annee: parseInt(form.annee)
          };

          console.log('Création facture pour compteur:', factureData);
          return createFacture(factureData);
        })

        const results = await Promise.all(updates);
        console.log('Résultats de la création:', results);
      } else {
        const compteurSelectionne = compteursSelectionnes[0]
        const factureData = {
          compteurId: compteurSelectionne.id,
          numeroFacture: form.numeroFacture,
          montant: Number(form.montant),
          consommationKwh: Number(form.consommationsKwh[compteurSelectionne.id]),
          mois: parseInt(form.mois),
          annee: parseInt(form.annee)
        };

        console.log('Création facture unique:', factureData);
        const result = await createFacture(factureData);
        console.log('Résultat création:', result);
      }

      addToast("Facture(s) ajoutée(s) avec succès", "success")
      load()
      handleCloseModal()
    } catch (err) {
      console.error('Erreur détaillée:', err);
      addToast(`Erreur: ${err.message}`, "error")
    }
  }

  const handleShowDetail = (propriete) => {
    setProprieteDetail(propriete);
    setShowDetailModal(true);
  };

  const handleCloseDetailModal = () => {
    setShowDetailModal(false);
    setProprieteDetail(null);
  };

  const handleDeleteSingleFacture = async (factureId) => {
    try {
      await deleteFacture(factureId);
      addToast("Facture supprimée avec succès", "success");
      load();
      // Recharger les détails si le modal est ouvert
      if (proprieteDetail) {
        const updatedPropriete = proprietes.find(propriete => propriete.id === proprieteDetail.id);
        setProprieteDetail(updatedPropriete);
      }
    } catch (err) {
      addToast(err.message, "error");
    }
  };

  const totalMontant = proprietes.reduce(
    (acc, propriete) => {
      const compteurs = propriete.compteurs || [];
      return acc + compteurs.reduce((sum, compteur) => {
        const factures = compteur.factures || [];
        return sum + factures.reduce((factureSum, f) => factureSum + (typeof f.montant === "number" ? f.montant : 0), 0);
      }, 0);
    },
    0
  );

  const handlePayBatch = async () => {
    // Récupérer toutes les factures non payées de tous les compteurs
    const facturesAPayer = proprietes.flatMap((propriete) =>
      propriete.compteurs.flatMap((compteur) =>
        (compteur.factures || []).filter((f) => typeof f.montant === "number" && f.montant > 0)
      )
    ).flat();

    console.log('Factures à payer:', facturesAPayer); // Debug

    if (facturesAPayer.length === 0) {
      addToast("Aucun montant à payer", "warning")
      return
    }

    try {
      await payBatch(moisPaiement, anneePaiement)
      addToast(`Paiement effectué avec succès pour ${getNomMois(moisPaiement)} ${anneePaiement}`, "success")
      load()
    } catch (err) {
      addToast(err.message, "error")
    } finally {
      setShowPayConfirm(false)
    }
  }
  // Fonction pour regrouper les paiements par numéro de facture (comme dans le PDF)
  const getGroupedPayments = () => {
    try {
      const allPayments = proprietes.flatMap(propriete => {
        if (!propriete.compteurs || !Array.isArray(propriete.compteurs)) {
          return [];
        }

        return propriete.compteurs
          .flatMap(compteur =>
            (compteur.factures || []).map(f => ({
              ...f,
              compteur,
              propriete: {
                nomPropriete: propriete.nomPropriete || 'N/A',
                quartier: propriete.quartier || 'N/A',
                adresse: propriete.adresse || '-',
                rg: propriete.rg || '-',
                codeImmeuble: propriete.codeImmeuble || '-'
              }
            }))
          )
          .filter(f => f && typeof f.montant === 'number' && f.montant > 0);
      });

      if (allPayments.length === 0) {
        return [];
      }

      // Regrouper par numeroFacture
      const groupedPayments = Object.values(
        allPayments.reduce((acc, p) => {
          const key = p.numeroFacture || `nofacture-${p.id}`;
          if (!acc[key]) {
            acc[key] = {
              ...p,
              typeCompteur: [p.compteur?.typeCompteur || 'eau'],
              numeroCompteur: [p.compteur?.numeroCompteur || ''],
              montant: p.montant || 0,
              nomPropriete: p.propriete?.nomPropriete || 'N/A',
              quartier: p.propriete?.quartier || 'N/A',
              adresse: p.propriete?.adresse || '-',
              rg: p.propriete?.rg || '-',
              codeImmeuble: p.propriete?.codeImmeuble || '-',
              mois: p.mois,
              annee: p.annee
            };
          } else {
            acc[key].typeCompteur.push(p.compteur?.typeCompteur || 'eau');
            acc[key].numeroCompteur.push(p.compteur?.numeroCompteur || '');
            acc[key].montant += p.montant || 0;
          }
          return acc;
        }, {})
      );

      return groupedPayments.sort((a, b) => {
        const q1 = a.quartier?.toLowerCase() || '';
        const q2 = b.quartier?.toLowerCase() || '';
        return q1.localeCompare(q2);
      });
    } catch (error) {
      console.error('Erreur dans getGroupedPayments:', error);
      return [];
    }
  };

  const getNomMois = (mois) => {
    const nomsMois = [
      'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
      'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
    ]
    return nomsMois[mois - 1] || 'Mois inconnu'
  }

  const handleDeleteClick = (compteur) => {
    if (!compteur || !compteur.id) {
      addToast("Impossible de supprimer : compteur invalide", "error");
      return;
    }
    setItemToDelete(compteur);
    setShowDeleteConfirm(true);
  }

  const handleDelete = async () => {
    try {
      if (!itemToDelete) return;

      // Récupère la propriété associée à ce compteur.
      const proprieteParent = proprietes.find(propriete =>
        propriete.compteurs.some(compteur => compteur.id === itemToDelete.id)
      );

      if (!proprieteParent) return;

      // Supprimer toutes les factures non payées des compteurs de la propriété
      const deletePromises = proprieteParent.compteurs.flatMap(compteur =>
        compteur.factures.map(facture => deleteFacture(facture.id))
      );

      await Promise.all(deletePromises);

      addToast("Toutes les factures de cette propriété ont été supprimées", "success");
      load();
    } catch (err) {
      addToast(err.message, "error");
    } finally {
      setShowDeleteConfirm(false);
      setItemToDelete(null);
    }
  };

  // Gestion des filtres individuels
  const handleFilterChange = (filterName, value) => {
    setFilters(prev => ({
      ...prev,
      [filterName]: value
    }))
  }

  const clearAllFilters = () => {
    setFilters({
      codeImmeuble: "",
      codeLocal: "",
      province: "",
      quartier: "",
      nomPropriete: "",
      rg: "",
      typeBien: "",
      adresse: "",
      localisation: "",
      numeroCompteur: "",
      numeroFacture: "",
      montant: ""
    })
  }

  // Filtrage combiné (recherche globale + filtres individuels)
  const filteredProprietes = proprietes
    .filter((c) => {
      // Filtre de recherche globale (existant)
      const text = searchText.toLowerCase()
      const mainFields = [
        c.codeImmeuble,
        c.codeLocal,
        c.nomPropriete,
        c.rg,
        c.typeBien,
        c.province,
        c.adresse,
        c.quartier,
        c.localisation,
      ]
      const mainMatch = mainFields.some((f) => f?.toLowerCase().includes(text))
      const compteurMatch = c.compteurs?.some((compteur) => compteur.numeroCompteur.toLowerCase().includes(text))
      const globalSearchMatch = searchText === "" || mainMatch || compteurMatch

      // Filtres individuels
      const individualFiltersMatch =
        (filters.codeImmeuble === "" || c.codeImmeuble?.toLowerCase().includes(filters.codeImmeuble.toLowerCase())) &&
        (filters.codeLocal === "" || c.codeLocal?.toLowerCase().includes(filters.codeLocal.toLowerCase())) &&
        (filters.province === "" || c.province?.toLowerCase().includes(filters.province.toLowerCase())) &&
        (filters.quartier === "" || c.quartier?.toLowerCase().includes(filters.quartier.toLowerCase())) &&
        (filters.nomPropriete === "" || c.nomPropriete?.toLowerCase().includes(filters.nomPropriete.toLowerCase())) &&
        (filters.rg === "" || c.rg?.toLowerCase().includes(filters.rg.toLowerCase())) &&
        (filters.typeBien === "" || c.typeBien?.toLowerCase().includes(filters.typeBien.toLowerCase())) &&
        (filters.adresse === "" || c.adresse?.toLowerCase().includes(filters.adresse.toLowerCase())) &&
        (filters.localisation === "" || c.localisation?.toLowerCase().includes(filters.localisation.toLowerCase())) &&
        (filters.numeroCompteur === "" || c.compteurs?.some(compteur => compteur.numeroCompteur.toLowerCase().includes(filters.numeroCompteur.toLowerCase()))) &&
        (filters.numeroFacture === "" || c.compteurs?.some(compteur => compteur.factures?.some(facture => facture.numeroFacture?.toLowerCase().includes(filters.numeroFacture.toLowerCase())))) &&
        (filters.montant === "" || c.compteurs?.some(compteur => compteur.factures?.some(facture => facture.montant?.toString().includes(filters.montant))))

      return globalSearchMatch && individualFiltersMatch
    })
    .sort((a, b) => a.quartier.localeCompare(b.quartier, undefined, { sensitivity: "base" }))

  // Vérifier s'il y a des filtres actifs
  const hasActiveFilters = Object.values(filters).some(filter => filter !== "")
  const compteursPourConsommation = currentPropriete?.compteurs?.filter(
    (compteur) => form.selectedCompteur === "tous" ||
      String(compteur.id) === form.selectedCompteur
  ) || []
  const consommationManquante = compteursPourConsommation.some((compteur) => {
    const value = form.consommationsKwh?.[compteur.id]
    return value === undefined || value === null || String(value).trim() === "" ||
      !Number.isFinite(Number(value)) || Number(value) < 0
  })

  return (
    <>
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      <ConfirmDialog
        show={showDeleteConfirm}
        onHide={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Supprimer les factures de la propriété"
        message="Êtes-vous sûr de vouloir supprimer toutes les factures impayées de cette propriété et les montants associés ?"
        confirmText="Supprimer"
        cancelText="Annuler"
        variant="danger"
      />

      <Modal
        show={showPayConfirm}
        onHide={() => setShowPayConfirm(false)}
        size="xl"
        dialogClassName="custom-payment-modal"
        centered
      >
        <Modal.Header closeButton style={{ background: "linear-gradient(135deg, #22c59fff 0%, #0790bdff 100%)" }}>
          <Modal.Title>Confirmer le paiement</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div>
            <p>Êtes-vous sûr de vouloir effectuer le paiement de <strong>{formatMontant(totalMontant)} Ar</strong> pour le mois de: <strong>{getNomMois(moisPaiement)} {anneePaiement}</strong> ?</p>

            {/* Tableau récapitulatif */}
            <div className="recap-table-container">
              <h6 className="recap-title">Détail des paiements</h6>
              <div className="table-responsive">
                <table className="recap-table">
                  <thead>
                    <tr>
                      <th>Propriété</th>
                      <th>Quartier</th>
                      <th>RG</th>
                      <th>Type</th>
                      <th>Mois et année</th>
                      <th>N° Facture</th>
                      <th>Montant (Ar)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getGroupedPayments().map((paiement, index) => (
                      <tr key={index}>
                        <td>{paiement.nomPropriete || 'N/A'}</td>
                        <td>{paiement.quartier}</td>
                        <td>{paiement.rg || '-'}</td>
                        <td>{paiement.typeCompteur.join(' / ')}</td>
                        <td>{paiement.mois && paiement.annee ? `${getNomMois(paiement.mois)} ${paiement.annee}` : '-'}</td>
                        <td>{paiement.numeroFacture || 'N/A'}</td>
                        <td className="text-end">{formatMontant(paiement.montant)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="recap-total">
                      <td colSpan="6" className="text-end"><strong>TOTAL GÉNÉRAL</strong></td>
                      <td className="text-end"><strong>{formatMontant(totalMontant)}</strong></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowPayConfirm(false)}>
            Annuler
          </Button>
          <Button variant="success" onClick={handlePayBatch}
            style={{ background: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}>
            Payer
          </Button>
        </Modal.Footer>
      </Modal>

      <div className="page-container animate-fadeInUp">
        <div className="page-header">
          <div className="page-header-content">
            <div className="page-icon" style={{ background: "linear-gradient(135deg, #0af392ff 0%, #04887fff 100%)" }}>
              <HouseSlashFill size={28} />
            </div>
            <div>
              <h2 className="page-title">Propriétés libres</h2>
              <p className="page-subtitle">Gérer les propriétés libres et leurs factures</p>
            </div>
          </div>
          <div className="total-card">
            <div className="total-label">Total à payer</div>
            <div className="total-amount"
              style={{ color: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}>
              {formatMontant(totalMontant)} Ar</div>
            {/* Sélecteurs pour le mois et l'année de paiement */}
            <div className="paiement-date-selectors">
              <div className="date-selector-group">
                <label className="date-label">Mois de paiement</label>
                <select
                  value={moisPaiement}
                  onChange={(e) => setMoisPaiement(parseInt(e.target.value))}
                  className="date-select"
                >
                  <option value={1}>Janvier</option>
                  <option value={2}>Février</option>
                  <option value={3}>Mars</option>
                  <option value={4}>Avril</option>
                  <option value={5}>Mai</option>
                  <option value={6}>Juin</option>
                  <option value={7}>Juillet</option>
                  <option value={8}>Août</option>
                  <option value={9}>Septembre</option>
                  <option value={10}>Octobre</option>
                  <option value={11}>Novembre</option>
                  <option value={12}>Décembre</option>
                </select>
              </div>

              <div className="date-selector-group">
                <label className="date-label">Année de paiement</label>
                <input
                  type="number"
                  value={anneePaiement}
                  placeholder="Ex: 2024"
                  onChange={(e) => setAnneePaiement(parseInt(e.target.value))}
                  className="date-select"
                />
              </div>
            </div>
            <Button
              variant="success"
              size="sm"
              onClick={() => setShowPayConfirm(true)}
              disabled={totalMontant === 0}
              className="mt-2"
              style={{ background: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}
            >
              <CashStack size={16} className="me-1" />
              Payer
            </Button>
          </div>
        </div>

        {/* Recherche globale existante */}
        <div className="search-bar">
          <Search size={20} className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher par code, propriété, adresse, compteur..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="search-input"
          />
          {searchText && (
            <button className="search-clear" onClick={() => setSearchText("")}>
              <XCircleFill size={18} />
            </button>
          )}
        </div>

        {/* Bouton pour afficher/masquer les filtres avancés */}
        <div className="filters-header">
          <Button
            variant="outline-secondary"
            onClick={() => setShowFilters(!showFilters)}
            className="filter-toggle-btn"
          >
            <Filter size={16} />
            Filtres avancés {hasActiveFilters && `(${Object.values(filters).filter(f => f !== "").length})`}
          </Button>

          {hasActiveFilters && (
            <Button
              variant="outline-danger"
              size="sm"
              onClick={clearAllFilters}
              className="clear-filters-btn"
            >
              <XCircleFill size={14} />
              Effacer tous les filtres
            </Button>
          )}
        </div>

        {/* Filtres avancés par colonne */}
        {showFilters && (
          <div className="advanced-filters animate-fadeInUp">
            <div className="filters-grid">
              <div className="filter-group">
                <label className="filter-label">Code Immeuble</label>
                <input
                  type="text"
                  placeholder="Filtrer par code..."
                  value={filters.codeImmeuble}
                  onChange={(e) => handleFilterChange('codeImmeuble', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Code Local</label>
                <input
                  type="text"
                  placeholder="Filtrer par code..."
                  value={filters.codeLocal}
                  onChange={(e) => handleFilterChange('codeImmeuble', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Province</label>
                <input
                  type="text"
                  placeholder="Filtrer par province..."
                  value={filters.province}
                  onChange={(e) => handleFilterChange('province', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Quartier</label>
                <input
                  type="text"
                  placeholder="Filtrer par quartier..."
                  value={filters.quartier}
                  onChange={(e) => handleFilterChange('quartier', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Propriété</label>
                <input
                  type="text"
                  placeholder="Filtrer par propriété..."
                  value={filters.nomPropriete}
                  onChange={(e) => handleFilterChange('nomPropriete', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">RG</label>
                <input
                  type="text"
                  placeholder="Filtrer par RG..."
                  value={filters.rg}
                  onChange={(e) => handleFilterChange('rg', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Type Bien</label>
                <select
                  value={filters.typeBien}
                  onChange={(e) => handleFilterChange('typeBien', e.target.value)}
                  className="filter-input"
                >
                  <option value="">Tous les types</option>
                  <option value="placement">Placement</option>
                  <option value="exploitation">Exploitation</option>
                </select>
              </div>

              <div className="filter-group">
                <label className="filter-label">Localisation</label>
                <input
                  type="text"
                  placeholder="Filtrer par localisation..."
                  value={filters.localisation}
                  onChange={(e) => handleFilterChange('localisation', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">N° Compteur</label>
                <input
                  type="text"
                  placeholder="Filtrer par compteur..."
                  value={filters.numeroCompteur}
                  onChange={(e) => handleFilterChange('numeroCompteur', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">N° Facture</label>
                <input
                  type="text"
                  placeholder="Filtrer par facture..."
                  value={filters.numeroFacture}
                  onChange={(e) => handleFilterChange('numeroFacture', e.target.value)}
                  className="filter-input"
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Montant</label>
                <input
                  type="text"
                  placeholder="Filtrer par montant..."
                  value={filters.montant}
                  onChange={(e) => handleFilterChange('montant', e.target.value)}
                  className="filter-input"
                />
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <div className="spinner-border text-success" />
            <p>Chargement des propriétés...</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table main-table">
              <thead>
                <tr>
                  <th>Code Immeuble</th>
                  <th>Code Local</th>
                  <th>Quartier</th>
                  <th>Propriété</th>
                  <th>RG</th>
                  <th>Compteurs associés</th>
                  <th>N° Facture</th>
                  <th>Consommation</th>
                  <th>Montant (Ar)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody className="table-body-scroll">
                {filteredProprietes.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="text-center py-5">
                      <div className="empty-state">
                        <HouseSlashFill size={48} className="text-muted mb-3" />
                        <p className="text-muted">Aucune propriété libre trouvée</p>
                        {(searchText || hasActiveFilters) && (
                          <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={() => {
                              setSearchText("")
                              clearAllFilters()
                            }}
                          >
                            Réinitialiser les filtres
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProprietes.map((c) => {
                    const hasCompteurs = c.compteurs && c.compteurs.length > 0;
                    const lignesCompteurs = getLignesCompteurs(c.compteurs);
                    const montantsAffiches = getMontantsAffiches(c.compteurs || [], lignesCompteurs);
                    const lignesFacturesAffichees = getLignesFacturesAffichees(lignesCompteurs, montantsAffiches);
                    const hasMontantGroupe = montantsAffiches.some(({ estTotal }) => estTotal);

                    return (
                      <tr key={c.id}>
                        <td><strong>{c.codeImmeuble}</strong></td>
                        <td><strong>{c.codeLocal}</strong></td>
                        <td>{c.quartier}</td>
                        <td>{c.nomPropriete}</td>
                        <td>{c.rg}</td>
                        <td>
                          <div className="lignes-compteurs">
                            {hasCompteurs ? (
                              lignesCompteurs.map(({ id, compteur }) => (
                                <div key={id} className="ligne-compteur-facture">
                                  {compteur.numeroCompteur} ({compteur.typeCompteur})
                                </div>
                              ))
                            ) : (
                              <div className="ligne-compteur-facture text-muted">Aucun numéro de compteur</div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div
                            className="lignes-compteurs"
                            style={hasMontantGroupe ? {
                              minHeight: `${Math.min(lignesCompteurs.length * 46, 200)}px`,
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "center",
                              alignItems: "center",
                              textAlign: "center"
                            } : undefined}
                          >
                            {hasCompteurs ? (
                              lignesFacturesAffichees.map(({ id, facture, afficherFacture }) => (
                                <div
                                  key={id}
                                  className="ligne-compteur-facture"
                                  style={hasMontantGroupe ? { width: "100%", textAlign: "center" } : undefined}
                                >
                                  {facture ? (
                                    afficherFacture ? (
                                      <>
                                        <div className="facture-numero">{facture.numeroFacture || 'N/A'}</div>
                                        <div className="facture-periode">
                                          {facture.mois && facture.annee ? `${getNomMois(facture.mois)} ${facture.annee}` : 'Période non spécifiée'}
                                        </div>
                                      </>
                                    ) : '\u00a0'
                                  ) : <span className="text-muted small">Aucune facture</span>}
                                </div>
                              ))
                            ) : (
                              <div className="ligne-compteur-facture text-muted small">Aucune facture</div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="lignes-compteurs">
                            {hasCompteurs ? (
                              lignesCompteurs.map(({ id, compteur, facture }) => (
                                <div key={id} className="ligne-compteur-facture">
                                  {facture ? formatConsommation(facture.consommationKwh, compteur.typeCompteur) : "-"}
                                </div>
                              ))
                            ) : (
                              <div className="ligne-compteur-facture">-</div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div
                            className="lignes-compteurs"
                            style={hasMontantGroupe ? {
                              minHeight: `${Math.min(lignesCompteurs.length * 46, 200)}px`,
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "center",
                              alignItems: "center"
                            } : undefined}
                          >
                            {hasCompteurs ? (
                              montantsAffiches.map(({ id, montant }) => (
                                <div key={id} className="ligne-compteur-facture" style={{ width: "100%" }}>
                                  {montant != null ? (
                                    <strong className="text-success" style={{ color: "#0d9488" }}>
                                      {formatMontant(montant)}
                                    </strong>
                                  ) : "-"}
                                </div>
                              ))
                            ) : (
                              <div className="ligne-compteur-facture">-</div>
                            )}
                          </div>
                        </td>
                        {/* Actions */}
                        <td>
                          <div className="action-buttons">
                            <OverlayTrigger placement="top" overlay={<Tooltip>Ajouter une facture</Tooltip>}>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleShowModal(c)}
                                style={{ background: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}
                                disabled={!hasCompteurs}
                              >
                                <PlusCircleFill size={16} />
                              </Button>
                            </OverlayTrigger>

                            {/* Afficher le bouton supprimer seulement s'il y a des factures */}
                            {hasCompteurs && c.compteurs.some(compteur => {
                              const factures = compteur.factures || [];
                              return factures.length > 0;
                            }) && (
                                <OverlayTrigger placement="top" overlay={<Tooltip>Supprimer toutes les factures impayées de cette propriété</Tooltip>}>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={() => handleDeleteClick(c.compteurs[0])}
                                  >
                                    <TrashFill size={16} />
                                  </Button>
                                </OverlayTrigger>
                              )}

                            {/* Bouton pour voir le détail des factures */}
                            {hasCompteurs && c.compteurs.some(compteur => {
                              const factures = compteur.factures || [];
                              return factures.length > 0;
                            }) && (
                                <OverlayTrigger placement="top" overlay={<Tooltip>Voir le détail des factures</Tooltip>}>
                                  <Button
                                    variant="info"
                                    size="sm"
                                    onClick={() => handleShowDetail(c)}
                                  >
                                    <EyeFill size={16} />
                                  </Button>
                                </OverlayTrigger>
                              )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <Modal show={showModal} onHide={handleCloseModal}>
          <Modal.Header closeButton style={{ background: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}>
            <Modal.Title>Ajouter une facture</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form>
              <Form.Group className="mb-3">
                <Form.Label>Attribuer à</Form.Label>
                <Form.Select
                  value={form.selectedCompteur}
                  onChange={(e) => setForm({ ...form, selectedCompteur: e.target.value })}
                >
                  {currentPropriete?.compteurs?.map((compteur) => (
                    <option key={compteur.id} value={compteur.id}>
                      {compteur.numeroCompteur} ({compteur.typeCompteur})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>N° Facture *</Form.Label>
                <Form.Control
                  type="text"
                  value={form.numeroFacture}
                  onChange={(e) => setForm({ ...form, numeroFacture: e.target.value })}
                  placeholder="Entrez le numéro de facture"
                  required
                />
              </Form.Group>

              <div className="row">
                <div className="col">
                  <Form.Group className="mb-3">
                    <Form.Label>Mois *</Form.Label>
                    <Form.Select
                      value={form.mois}
                      onChange={(e) => setForm({ ...form, mois: e.target.value })}
                      required
                    >
                      <option value="">Sélectionnez le mois</option>
                      <option value="1">Janvier</option>
                      <option value="2">Février</option>
                      <option value="3">Mars</option>
                      <option value="4">Avril</option>
                      <option value="5">Mai</option>
                      <option value="6">Juin</option>
                      <option value="7">Juillet</option>
                      <option value="8">Août</option>
                      <option value="9">Septembre</option>
                      <option value="10">Octobre</option>
                      <option value="11">Novembre</option>
                      <option value="12">Décembre</option>
                    </Form.Select>
                  </Form.Group>
                </div>
                <div className="col">
                  <Form.Group className="mb-3">
                    <Form.Label>Année *</Form.Label>
                    <Form.Control
                      type="number"
                      value={form.annee}
                      onChange={(e) => setForm({ ...form, annee: e.target.value })}
                      placeholder="Ex: 2024"
                      required
                    />
                  </Form.Group>
                </div>
              </div>

              {compteursPourConsommation.map((compteur) => (
                <Form.Group className="mb-3" key={compteur.id}>
                  <Form.Label>
                    Consommation en {getUniteConsommation(compteur.typeCompteur)} — {compteur.numeroCompteur} ({compteur.typeCompteur}) *
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.consommationsKwh?.[compteur.id] ?? ""}
                    onChange={(e) => setForm({
                      ...form,
                      consommationsKwh: {
                        ...form.consommationsKwh,
                        [compteur.id]: e.target.value
                      }
                    })}
                    placeholder="Entrez la consommation"
                    required
                  />
                </Form.Group>
              ))}

              <Form.Group className="mb-3">
                <Form.Label>Montant (Ar) *</Form.Label>
                <Form.Control
                  type="number"
                  value={form.montant}
                  onChange={(e) => setForm({ ...form, montant: e.target.value })}
                  placeholder="Entrez le montant"
                  required
                  step="0.01"
                />
              </Form.Group>
            </Form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={handleCloseModal}>
              Annuler
            </Button>
            <Button
              variant="primary"
              onClick={handleSubmit}
              style={{ background: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}
              disabled={!form.numeroFacture || !form.montant || !form.mois || !form.annee || consommationManquante}
            >
              Valider
            </Button>
          </Modal.Footer>
        </Modal>

        {/* Modal de détail des factures */}
        <Modal show={showDetailModal} onHide={handleCloseDetailModal} size="lg">
          <Modal.Header closeButton style={{ background: "linear-gradient(135deg, #22c55e 0%, #0790bdff 100%)" }}>
            <Modal.Title>Détail des factures - {proprieteDetail?.nomPropriete}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {proprieteDetail && proprieteDetail.compteurs.map((compteur, compteurIdx) => (
              <div key={compteurIdx} className="sous-compteur-detail mb-4">
                <h6 className="fw-bold">
                  {compteur.numeroCompteur} ({compteur.typeCompteur})
                </h6>
                {compteur.factures && compteur.factures.length > 0 ? (
                  <div className="table-responsive">
                    <table className="table table-sm">
                      <thead>
                        <tr>
                          <th>N° Facture</th>
                          <th>Période</th>
                          <th>Montant</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {compteur.factures.map((facture, fIdx) => (
                          <tr key={fIdx}>
                            <td>{facture.numeroFacture}</td>
                            <td>{getNomMois(facture.mois)} {facture.annee}</td>
                            <td className="text-success fw-bold">{formatMontant(facture.montant)}</td>
                            <td>
                              <Button
                                variant="outline-danger"
                                size="sm"
                                onClick={() => handleDeleteSingleFacture(facture.id)}
                              >
                                <TrashFill size={12} />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="fw-bold">
                          <td colSpan="2">Total {compteur.numeroCompteur}:</td>
                          <td className="text-success">
                            {formatMontant(compteur.factures.reduce((sum, f) => sum + f.montant, 0))}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <p className="text-muted">Aucune facture</p>
                )}
              </div>
            ))}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCloseDetailModal}>
              Fermer
            </Button>
          </Modal.Footer>
        </Modal>
      </div>
    </>
  )
}