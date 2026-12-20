"""Makes fredoka.woff2 and rubik.woff2 from the original files; see README.md.

Usage: python -I make_fonts.py <folder with the originals> <output folder>
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont

# Latin letters and digits, the separate marks, and the signs of texts.
KEPT = [
    *range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x218, 0x21C), *range(0x2BB, 0x2BD), *range(0x300, 0x329),
    *range(0x2010, 0x2027), 0x2032, 0x2033, 0x2039, 0x203A, 0x2044, 0x20AC, 0x2116, 0x2122, 0x2212,
]
ACUTE, DOT, OGONEK = 0x301, 0x307, 0x328
# Fredoka has no ready letters for these, only the letter and the mark.
READY = {
    **{letter: (base, ACUTE) for letter, base in zip("ĆŃŚŹćńśź", "CNSZcnsz")},
    **{"Ż": ("Z", DOT), "ż": ("z", DOT)},
    **{letter: (base, OGONEK) for letter, base in zip("ĄĘąę", "AEae")},
}


def cut(path, **axes):
    """Only the kept letters, and only these weights. The default features stay: ccmp, kern, liga, mark, mkmk."""
    font = TTFont(path, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=KEPT)
    subsetter.subset(font)
    return instantiateVariableFont(font, axes)


def mark_place(font, base, mark):
    """Where the font itself puts this mark on this letter."""
    for lookup in font["GPOS"].table.LookupList.Lookup:
        for table in lookup.SubTable:
            if lookup.LookupType != 4 or base not in table.BaseCoverage.glyphs or mark not in table.MarkCoverage.glyphs:
                continue
            record = table.MarkArray.MarkRecord[table.MarkCoverage.glyphs.index(mark)]
            anchor = table.BaseArray.BaseRecord[table.BaseCoverage.glyphs.index(base)].BaseAnchor[record.Class]
            if anchor is not None:
                own = record.MarkAnchor
                return round(anchor.XCoordinate - own.XCoordinate), round(anchor.YCoordinate - own.YCoordinate)
    raise ValueError(f"no place for {mark} on {base}")


def component(name, x, y):
    part = GlyphComponent()
    part.glyphName, part.x, part.y, part.flags = name, x, y, 0x0004  # ROUND_XY_TO_GRID
    return part


def add_ready_letters(font, light, heavy):
    """`light` and `heavy` are the same font at both ends of its weights."""
    cmap, glyf, widths = font.getBestCmap(), font["glyf"], font["hmtx"]
    order = font.getGlyphOrder()
    for letter, (base_letter, mark_code) in READY.items():
        name, base, mark = f"uni{ord(letter):04X}", cmap[ord(base_letter)], cmap[mark_code]
        (x, y), (x2, y2) = mark_place(light, base, mark), mark_place(heavy, base, mark)
        glyph = Glyph()
        glyph.numberOfContours = -1
        glyph.components = [component(base, 0, 0), component(mark, x, y)]
        glyph.components[0].flags |= 0x0200  # USE_MY_METRICS
        order.append(name)
        glyf.glyphs[name] = glyph
        width = light["hmtx"][base][0]
        wider = heavy["hmtx"][base][0] - width
        # The two parts, then the left, right, top and bottom edge.
        moves = [(0, 0), (x2 - x, y2 - y), (0, 0), (wider, 0), (0, 0), (0, 0)]
        font["gvar"].variations[name] = [TupleVariation({"wght": (0, 1, 1)}, moves)]
        widths[name] = (width, 0)
        font["GDEF"].table.GlyphClassDef.classDefs[name] = 1
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[ord(letter)] = name
    font.setGlyphOrder(order)
    glyf.glyphOrder = order
    for letter in READY:
        name = f"uni{ord(letter):04X}"
        glyf[name].recalcBounds(glyf)
        widths[name] = (widths[name][0], glyf[name].xMin)
    del font["HVAR"]  # It does not know the new letters; the widths are in gvar, too.


def save(font, path):
    font.flavor = "woff2"
    font.save(path)
    print(path.name, path.stat().st_size)


source, target = Path(sys.argv[1]), Path(sys.argv[2])
fredoka = source / "Fredoka[wdth,wght].ttf"
game_fredoka = cut(fredoka, wdth=100, wght=(600, 700))
add_ready_letters(game_fredoka, cut(fredoka, wdth=100, wght=600), cut(fredoka, wdth=100, wght=700))
save(game_fredoka, target / "fredoka.woff2")
save(cut(source / "Rubik[wght].ttf", wght=(400, 600)), target / "rubik.woff2")
