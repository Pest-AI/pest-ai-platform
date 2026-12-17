import React from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";

import styles from "./Accueil.module.css";

/** Bandeau d'accueil : photo de terrain, symbole PEST AI, accès directs. */
export function Bandeau() {
  const photo = useBaseUrl("/img/champ-panorama.jpg");
  const symbole = useBaseUrl("/img/pest-ai-mark.png");
  return (
    <header className={styles.bandeau} style={{ backgroundImage: `url(${photo})` }}>
      <div className={styles.voile} />
      <div className={styles.bandeauContenu}>
        <span className={styles.symbole}>
          <img src={symbole} alt="" width="40" height="44" />
        </span>
        <h1 className={styles.titre}>Documentation développeurs</h1>
        <p className={styles.accroche}>
          Tout ce qu'il faut pour construire le Web OS, l'app terrain ou une intégration sur
          l'API de PEST AI OS : producteurs, parcelles, cultures, diagnostics, hors ligne.
        </p>
        <div className={styles.actions}>
          <Link className={styles.boutonPrincipal} to="/premiers-pas">
            Premiers pas
          </Link>
          <Link className={styles.boutonSecondaire} to="pathname:///reference">
            Référence API
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Carte d'un guide : titre, une phrase, lien sur toute la carte. */
export function Carte({ to, titre, children }) {
  return (
    <Link className={styles.carte} to={to}>
      <span className={styles.carteTitre}>{titre}</span>
      <span className={styles.carteTexte}>{children}</span>
    </Link>
  );
}

export function Cartes({ children }) {
  return <div className={styles.cartes}>{children}</div>;
}
