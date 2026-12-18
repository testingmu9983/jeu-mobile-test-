// Les validations du navigateur améliorent l’interface. Le serveur les répète.
/** @param {string} nom */
export function pseudoValide(nom) {
  const propre = nom.trim();
  return propre.length >= 2 && propre.length <= 20 && !/[\x00-\x1F\x7F]/.test(propre);
}
/** @param {string} code */
export function codeValide(code) {
  return /^[A-Z]{4}$/.test(code);
}
/** @param {Array<{team: string, ready: boolean}>} membres @param {number} taille */
export function salleComplete(membres, taille) {
  return taille >= 1 && taille <= 5 && membres.length === taille * 2
    && membres.every(m => m.ready && (m.team === 'A' || m.team === 'B'))
    && membres.filter(m => m.team === 'A').length === taille;
}
