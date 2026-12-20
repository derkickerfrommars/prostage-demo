// Démonstration seulement : aucun secret à protéger, tout reste dans le navigateur du visiteur.
export const jeton = (n = 24) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export const empreinte = (s) => s;
export const hacher = async () => 'demonstration';
export const verifier = async (_, hash) => Boolean(hash);
