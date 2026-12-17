"""Texte d'un SMS en alphabet GSM (lot 17).

Un SMS en alphabet GSM tient en 160 caractères. Un seul caractère hors de cet alphabet
(« ê », « ô », « œ », « ë »…) fait passer tout le message en Unicode : 70 caractères par
SMS, donc deux ou trois SMS facturés. On remplace ces lettres par la plus proche de
l'alphabet GSM (« ê » → « e ») et on coupe le message à 160 caractères.
"""

from __future__ import annotations

import re
import unicodedata

LIMIT = 160

# Alphabet GSM 03.38, table de base.
BASIC = set(
    "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?"
    "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
)
# Table d'extension : chaque caractère compte pour deux.
EXTENDED = set("^{}\\[~]|€")

REPLACE = {
    "â": "a",
    "á": "a",
    "ã": "a",
    "Â": "A",
    "À": "A",
    "Á": "A",
    "ê": "e",
    "ë": "e",
    "Ê": "E",
    "Ë": "E",
    "È": "E",
    "î": "i",
    "ï": "i",
    "í": "i",
    "Î": "I",
    "Ï": "I",
    "ô": "o",
    "ó": "o",
    "õ": "o",
    "Ô": "O",
    "Ó": "O",
    "û": "u",
    "ú": "u",
    "Û": "U",
    "Ù": "U",
    "ç": "c",
    "ÿ": "y",
    "ŋ": "n",
    "Ŋ": "N",
    "œ": "oe",
    "Œ": "OE",
    "’": "'",
    "‘": "'",
    "ʼ": "'",
    "“": '"',
    "”": '"',
    "«": '"',
    "»": '"',
    "–": "-",
    "—": "-",
    "…": "...",
    "·": "-",
    "°": " degres",
    " ": " ",
    " ": " ",
    " ": " ",
    "\t": " ",
}


def to_gsm(text: str) -> str:
    out = []
    text = re.sub(r"«\s*", '"', text or "")
    text = re.sub(r"\s*»", '"', text)
    for ch in text:
        if ch in BASIC or ch in EXTENDED:
            out.append(ch)
        elif ch in REPLACE:
            out.append(REPLACE[ch])
        else:
            plain = unicodedata.normalize("NFKD", ch).encode("ascii", "ignore").decode()
            out.append(plain if plain and all(c in BASIC for c in plain) else "")
    return " ".join("".join(out).split())


def length(text: str) -> int:
    return sum(2 if ch in EXTENDED else 1 for ch in text)


def fit(text: str, limit: int = LIMIT) -> str:
    """Texte GSM d'un seul SMS : coupé à un espace, terminé par « ... » s'il est trop long."""
    text = to_gsm(text)
    if length(text) <= limit:
        return text
    cut = text
    while length(cut) > limit - 3:
        cut = cut[: len(cut) - 1]
    if " " in cut[-20:]:
        cut = cut[: cut.rfind(" ")]
    return cut.rstrip(" ,;:.-") + "..."


def is_single_sms(text: str) -> bool:
    return all(ch in BASIC or ch in EXTENDED for ch in text) and length(text) <= LIMIT
