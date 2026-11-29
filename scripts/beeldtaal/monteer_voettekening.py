"""Monteer de drie bestaande tekeningen met zachte randen (Pillow en NumPy)."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps


def verloop(positie, midden, breedte):
    t = np.clip((positie - midden) / breedte + .5, 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


def naad(links, rechts, breedte):
    """Meng grote kleurvlakken ruimer dan scherpe lijnen, alleen in de overlap."""
    rand_a = links.crop((links.width - breedte, 0, links.width, links.height))
    rand_b = rechts.crop((0, 0, breedte, rechts.height))
    y, x = np.mgrid[:links.height, :breedte]
    y = y / max(1, links.height - 1)
    midden = breedte * (.48 + .11 * np.sin(5.4 * y) + .055 * np.sin(14 * y + .5))
    breed = verloop(x, midden, breedte * .66)
    fijn = verloop(x, midden, breedte * (.18 + .25 * (1 - y)))
    a, b = (np.asarray(im, dtype=float) for im in (rand_a, rand_b))
    laag_a, laag_b = (np.asarray(im.filter(ImageFilter.GaussianBlur(10)), dtype=float)
                      for im in (rand_a, rand_b))
    mix = (1 - breed) * laag_a + breed * laag_b + (1 - fijn) * (a - laag_a) + fijn * (b - laag_b)
    nieuw = Image.new("RGB", (links.width + rechts.width - breedte, links.height))
    nieuw.paste(links)
    nieuw.paste(rechts, (links.width - breedte, 0))
    nieuw.paste(Image.fromarray(np.clip(mix, 0, 255).astype("uint8")), (links.width - breedte, 0))
    return nieuw


def monteer(bron, doel):
    beelden = [Image.open(bron / f"{naam}.webp").convert("RGB") for naam in ("kerk", "vaart", "vijver")]
    if any(im.size != (1180, 664) for im in beelden):
        raise ValueError("Gebruik de oorspronkelijke drie panelen van 1180 bij 664 pixels.")
    breed = naad(naad(beelden[0], beelden[1], 175), beelden[2], 175)
    breed.save(doel / "dorpsgezichten-toekomst.webp", quality=88, method=6)
    gedraaid = [ImageOps.fit(im, (850, 370)).transpose(Image.Transpose.ROTATE_90) for im in beelden]
    klein = naad(naad(gedraaid[0], gedraaid[1], 58), gedraaid[2], 58)
    klein.transpose(Image.Transpose.ROTATE_270).save(doel / "dorpsgezichten-toekomst-mobiel.webp", quality=87, method=6)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bron", type=Path)
    parser.add_argument("doel", type=Path)
    args = parser.parse_args()
    monteer(args.bron, args.doel)
