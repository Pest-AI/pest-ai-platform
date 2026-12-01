"""Nettoyage des images avant tout envoi à un fournisseur d'IA (décision D-25).

Retire les métadonnées (EXIF, position GPS, XMP, commentaires) sans réencoder l'image, donc
sans dépendance : segments APP1 à APP15 et COM pour JPEG, blocs textuels et eXIf pour PNG,
blocs EXIF et XMP pour WebP. Une image illisible est refusée plutôt qu'envoyée telle quelle.
"""

import struct


class UnsupportedImage(ValueError):
    pass


def strip_metadata(content: bytes) -> tuple[bytes, str]:
    """(image sans métadonnées, type MIME). Lève UnsupportedImage si le format n'est pas géré."""
    if content.startswith(b"\xff\xd8"):
        return _jpeg(content), "image/jpeg"
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return _png(content), "image/png"
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return _webp(content), "image/webp"
    raise UnsupportedImage("Format d'image non pris en charge pour l'analyse.")


def _jpeg(data: bytes) -> bytes:
    out = bytearray(b"\xff\xd8")
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            raise UnsupportedImage("JPEG illisible.")
        marker = data[i + 1]
        if marker == 0xD8 or 0xD0 <= marker <= 0xD7 or marker == 0x01:
            out += data[i : i + 2]
            i += 2
            continue
        if marker == 0xDA:  # début des données de l'image : tout le reste est conservé
            out += data[i:]
            return bytes(out)
        if i + 4 > len(data):
            raise UnsupportedImage("JPEG tronqué.")
        (length,) = struct.unpack(">H", data[i + 2 : i + 4])
        segment = data[i : i + 2 + length]
        if not (0xE1 <= marker <= 0xEF or marker == 0xFE):  # APP1..APP15 et COM retirés
            out += segment
        i += 2 + length
    raise UnsupportedImage("JPEG incomplet.")


PNG_DROPPED = {b"tEXt", b"zTXt", b"iTXt", b"eXIf", b"tIME"}


def _png(data: bytes) -> bytes:
    out = bytearray(data[:8])
    i = 8
    while i + 8 <= len(data):
        (length,) = struct.unpack(">I", data[i : i + 4])
        kind = data[i + 4 : i + 8]
        end = i + 12 + length
        if end > len(data):
            raise UnsupportedImage("PNG tronqué.")
        if kind not in PNG_DROPPED:
            out += data[i:end]
        i = end
        if kind == b"IEND":
            return bytes(out)
    raise UnsupportedImage("PNG incomplet.")


def _webp(data: bytes) -> bytes:
    chunks = bytearray()
    i = 12
    while i + 8 <= len(data):
        kind = data[i : i + 4]
        (length,) = struct.unpack("<I", data[i + 4 : i + 8])
        end = i + 8 + length + (length & 1)
        if end > len(data):
            raise UnsupportedImage("WebP tronqué.")
        if kind == b"VP8X":
            flags = data[i + 8] & ~0x0C  # bits EXIF et XMP effacés
            chunks += data[i : i + 8] + bytes([flags]) + data[i + 9 : end]
        elif kind not in (b"EXIF", b"XMP "):
            chunks += data[i:end]
        i = end
    return b"RIFF" + struct.pack("<I", len(chunks) + 4) + b"WEBP" + bytes(chunks)
