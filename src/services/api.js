// Petit wrapper fetch pour appeler le backend
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Fonction utilitaire pour récupérer le token
const getAuthToken = () => {
  return localStorage.getItem('token');
};

// Fonction utilitaire pour les requêtes authentifiées
const authFetch = async (url, options = {}) => {
  const token = getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Ajouter le token d'authentification si disponible
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401) {
      // Token invalide ou expiré - déconnexion automatique
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }

    const errorData = await response.json().catch(() => ({ message: 'Erreur serveur' }));
    throw new Error(errorData.message || `Erreur ${response.status}`);
  }

  return response.json();
};

export async function getProprietes(loue) {
  const url = new URL(`${API_BASE}/proprietes`);
  if (loue !== undefined) url.searchParams.set('loue', loue ? 'true' : 'false');

  return authFetch(url.toString());
}

export async function createPropriete(payload) {
  return authFetch(`${API_BASE}/proprietes`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updatePropriete(id, payload) {
  return authFetch(`${API_BASE}/proprietes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export async function createCompteur(payload) {
  return authFetch(`${API_BASE}/compteurs`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateCompteur(id, payload) {
  return authFetch(`${API_BASE}/compteurs/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

// Gestion des factures
export async function createFacture(payload) {
  return authFetch(`${API_BASE}/factures`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function deleteFacture(id) {
  return authFetch(`${API_BASE}/factures/${id}`, {
    method: 'DELETE'
  });
}

// Supprimer un compteur
export async function deletePropriete(id) {
  return authFetch(`${API_BASE}/proprietes/${id}`, {
    method: 'DELETE'
  });
}

// Paiement
export async function payBatch(moisPaiement, anneePaiement) {
  return authFetch(`${API_BASE}/payment-batches`, {
    method: 'POST',
    body: JSON.stringify({
      moisPaiement: moisPaiement || new Date().getMonth() + 1,
      anneePaiement: anneePaiement || new Date().getFullYear()
    })
  });
}

// Historique
export async function getBatches() {
  return authFetch(`${API_BASE}/payment-batches`);
}

export async function getBatchDetails(id) {
  return authFetch(`${API_BASE}/payment-batches/${id}`);
}

export async function getAuditLogs(filters = {}) {
  const url = new URL(`${API_BASE}/audit-logs`);
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  return authFetch(url.toString());
}

// Téléchargement PDF du batch
export async function downloadBatchPdf(batchId) {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE}/payment-batches/${batchId}/pdf`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Erreur téléchargement PDF');
  }
  return response.blob();
}

// Téléchargement chèque
export async function downloadCheque(batchId) {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE}/payment-batches/${batchId}/cheque`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Erreur téléchargement chèque');
  }
  return response.blob();
}

// Téléchargement reçu
export async function downloadRecu(batchId) {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE}/payment-batches/${batchId}/recu`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Erreur téléchargement reçu');
  }
  return response.blob();
}

// Upload chèque
export async function uploadCheque(batchId, file) {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append('cheque', file);

  const response = await fetch(`${API_BASE}/payment-batches/${batchId}/cheque`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Erreur upload chèque');
  }
  return response.json();
}

// Upload reçu
export async function uploadRecu(batchId, file) {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append('recu', file);

  const response = await fetch(`${API_BASE}/payment-batches/${batchId}/recu`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Erreur upload reçu');
  }
  return response.json();
}

// Suppression chèque
export async function deleteCheque(batchId) {
  return authFetch(`${API_BASE}/payment-batches/${batchId}/cheque`, {
    method: 'DELETE'
  });
}

// Suppression reçu
export async function deleteRecu(batchId) {
  return authFetch(`${API_BASE}/payment-batches/${batchId}/recu`, {
    method: 'DELETE'
  });
}

// Auth services
export async function loginUser(email, password) {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Erreur de connexion');
  }

  return response.json();
}

export async function registerUser(userData) {
  const response = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(userData),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Erreur d\'inscription');
  }

  return response.json();
}

export async function getProfile() {
  return authFetch(`${API_BASE}/auth/profile`);
}

// Photo de profil
export async function uploadProfilePicture(profilePicture) {
  return authFetch(`${API_BASE}/auth/profile-picture`, {
    method: 'PUT',
    body: JSON.stringify({ profilePicture })
  });
}

export async function deleteProfilePicture() {
  return authFetch(`${API_BASE}/auth/profile-picture`, {
    method: 'DELETE'
  });
}

export async function changePassword(oldPassword, newPassword) {
  return authFetch(`${API_BASE}/auth/change-password`, {
    method: 'PUT',
    body: JSON.stringify({ oldPassword, newPassword })
  });
}

// Suppression batch
export async function deleteBatch(batchId) {
  return authFetch(`${API_BASE}/payment-batches/${batchId}`, {
    method: 'DELETE'
  });
}

// Mot de passe oublié
export async function forgotPassword(email) {
  const response = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Erreur lors de la demande de réinitialisation');
  }

  return response.json();
}

// Réinitialisation du mot de passe
export async function resetPassword(token, newPassword) {
  return authFetch(`${API_BASE}/auth/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ token, newPassword })
  });
}

// Vérification du token
export async function verifyResetToken(token) {
  const response = await fetch(`${API_BASE}/auth/verify-reset-token/${token}`);

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Token invalide');
  }

  return response.json();
}

export async function getStatistiquesEvolution(rg, annee) {
  const url = new URL(`${API_BASE}/statistiques/evolution`);
  url.searchParams.set('rg', rg);
  url.searchParams.set('annee', annee);

  return authFetch(url.toString());
}

export async function getEvolutionCounterOptions() {
  return authFetch(`${API_BASE}/statistiques/evolution/compteurs/options`);
}

export async function getStatistiquesEvolutionCompteur(compteurId, annee) {
  const url = new URL(`${API_BASE}/statistiques/evolution/compteurs`);
  url.searchParams.set('compteurId', compteurId);
  url.searchParams.set('annee', annee);

  return authFetch(url.toString());
}

export async function getStatistiquesGeneral(annee) {
  const url = new URL(`${API_BASE}/statistiques/general`);
  if (annee) {
    url.searchParams.set('annee', annee);
  }
  return authFetch(url.toString());
}

// Export Excel pour l'évolution
export async function exportEvolutionExcel(rg, annee) {
  const token = getAuthToken();
  const url = new URL(`${API_BASE}/statistiques/evolution/export-excel`);
  url.searchParams.set('rg', rg);
  url.searchParams.set('annee', annee);

  const response = await fetch(url.toString(), {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Erreur export Excel');
  }
  return response.blob();
}

// Export PDF pour l'évolution
export async function exportEvolutionPdf(rg, annee) {
  const token = getAuthToken();
  const url = new URL(`${API_BASE}/statistiques/evolution/export-pdf`);
  url.searchParams.set('rg', rg);
  url.searchParams.set('annee', annee);

  console.log('URL PDF appelée:', url.toString()); // Debug

  const response = await fetch(url.toString(), {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Erreur export PDF:', response.status, errorText);
    throw new Error(`Erreur export PDF: ${response.status}`);
  }
  return response.blob();
}

export async function exportEvolutionCompteurExcel(compteurId, annee) {
  const token = getAuthToken();
  const url = new URL(`${API_BASE}/statistiques/evolution/compteurs/export-excel`);
  url.searchParams.set('compteurId', compteurId);
  url.searchParams.set('annee', annee);

  const response = await fetch(url.toString(), {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (!response.ok) {
    throw new Error('Erreur export Excel par compteur');
  }
  return response.blob();
}

export async function exportEvolutionCompteurPdf(compteurId, annee) {
  const token = getAuthToken();
  const url = new URL(`${API_BASE}/statistiques/evolution/compteurs/export-pdf`);
  url.searchParams.set('compteurId', compteurId);
  url.searchParams.set('annee', annee);

  const response = await fetch(url.toString(), {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (!response.ok) {
    throw new Error('Erreur export PDF par compteur');
  }
  return response.blob();
}