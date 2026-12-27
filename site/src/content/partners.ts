/** Partenaires, programmes et prix affichés sur le site (accueil et À propos). */
import heifer from "@/assets/site/partner_heifer.png.asset.json";
import ayute from "@/assets/site/partner_ayute.png.asset.json";
import afritech from "@/assets/site/partner_afritech.png.asset.json";
import ignite from "@/assets/site/partner_ignite.png.asset.json";
import hask from "@/assets/site/partner_hask.png.asset.json";
import puzzle from "@/assets/site/partner_puzzle.png.asset.json";
import cjhub from "@/assets/site/partner_cjhub.png.asset.json";
import gggi from "@/assets/site/partner_gggi.png.asset.json";
import pnud from "@/assets/site/partner_pnud.png.asset.json";
import unipod from "@/assets/site/partner_unipod.png.asset.json";
import kic from "@/assets/site/partner_kic.png.asset.json";
import hec from "@/assets/site/partner_hec.png.asset.json";

export const PARTNERS: { name: string; src: string; wide?: boolean }[] = [
  { name: "PNUD", src: pnud.url },
  { name: "Heifer International Sénégal", src: heifer.url },
  { name: "GGGI", src: gggi.url },
  { name: "AYuTe Africa Challenge", src: ayute.url },
  { name: "Afritech", src: afritech.url },
  { name: "UniPod, powered by Timbuktoo", src: unipod.url },
  { name: "Kosmos Innovation Center", src: kic.url },
  { name: "Ignite", src: ignite.url },
  { name: "CJ Hub Sénégal", src: cjhub.url },
  { name: "HASK", src: hask.url },
  { name: "Puzzle", src: puzzle.url },
  { name: "HEC Challenge+ Afrique", src: hec.url, wide: true },
];
