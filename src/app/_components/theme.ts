export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "42leets:theme";

/**
 * Script exécuté avant le premier affichage : applique le thème mémorisé
 * pour éviter un flash du mauvais thème. Sans choix, la préférence système
 * s'applique via la media query CSS.
 */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
