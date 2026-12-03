"""Generate the checked-in contest Latin font subsets.

Run after installing FontTools 4.59.2 with WOFF2 support
(`python -m pip install 'fonttools[woff]==4.59.2'`). The site build itself
does not require FontTools. Original Fontsource faces stay available for
other scripts and weights; OFL notices are in contest/public/licenses.
"""
from pathlib import Path
import re
import subprocess

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
output = root / 'contest/src/fonts'
output.mkdir(parents=True, exist_ok=True)
points = set(range(0x20, 0x7F)) | set(range(0x2000, 0x2070)) | {
    0xA0, 0xA9, 0xAE, 0xB7, 0xD7, 0xF7, 0x20AC, 0x2122,
    0x2191, 0x2193, 0x2212, 0x2215, 0xFEFF, 0xFFFD,
}


def unicode_ranges(codepoints):
    """Declare only the codepoints actually present in each subset."""
    ranges = []
    for cp in sorted(codepoints):
        if ranges and cp == ranges[-1][1] + 1:
            ranges[-1][1] = cp
        else:
            ranges.append([cp, cp])
    return ','.join(
        f'U+{start:04X}' + (f'-{end:04X}' if end != start else '')
        for start, end in ranges
    )


def make_face(source, codepoints, maximum, dest):
    font = TTFont(source, recalcTimestamp=False)
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.name_legacy = True
    options.notdef_outline = True
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes=codepoints)
    sub.subset(font)
    # Restrict the variation axis to the range used by the initial screen,
    # while maintaining the interpolation at these weights.
    instantiateVariableFont(font, {'wght': (400, maximum)}, inplace=True)
    font.flavor = 'woff2'
    font.save(dest)
    return TTFont(dest)


def verify_metrics(original, optimized, maximum):
    """Check outlines and advances at the normal design weights.

    Instancing may round variable deltas by up to one font unit. Geometry,
    axes and glyph coverage must otherwise match the upstream face.
    """
    for weight in sorted({400, 500, 550, 600, 650, 700, maximum}):
        if weight > maximum:
            continue
        source = original.getGlyphSet(location={'wght': weight})
        target = optimized.getGlyphSet(location={'wght': weight})
        for cp, name in optimized.getBestCmap().items():
            original_name = original.getBestCmap()[cp]
            assert abs(source[original_name].width - target[name].width) <= 1
            a, b = DecomposingRecordingPen(source), DecomposingRecordingPen(target)
            source[original_name].draw(a)
            target[name].draw(b)
            assert len(a.value) == len(b.value)
            for (op_a, path_a), (op_b, path_b) in zip(a.value, b.value):
                assert op_a == op_b and len(path_a) == len(path_b)
                for xy_a, xy_b in zip(path_a, path_b):
                    if xy_a is None or xy_b is None:
                        assert xy_a == xy_b
                    else:
                        assert max(abs(x-y) for x, y in zip(xy_a, xy_b)) <= 1.01


rules = []
for package, family, compact_family, maximum in (
    ('onest', 'Onest Variable', 'Onest Compact', 750),
    ('jetbrains-mono', 'JetBrains Mono Variable', 'JetBrains Mono Compact', 700),
):
    source = (root / 'node_modules/@fontsource-variable' / package / 'files'
              / f'{package}-latin-wght-normal.woff2')
    original = TTFont(source)
    # Separate characters needed immediately from Latin accents/symbols that
    # only some catalogues use. This avoids downloading the same outlines
    # twice when a longer replacement catalogue mixes scripts.
    core_path = output / f'{package}-core.woff2'
    core = make_face(source, points, maximum, core_path)
    extra_path = output / f'{package}-extra.woff2'
    extra = make_face(source, set(original.getBestCmap()) - set(core.getBestCmap()),
                      maximum, extra_path)
    assert set(core.getBestCmap()).isdisjoint(extra.getBestCmap())
    assert set(core.getBestCmap()) | set(extra.getBestCmap()) == set(original.getBestCmap())
    verify_metrics(original, core, maximum)
    verify_metrics(original, extra, maximum)

    original_css = (source.parent.parent / 'index.css').read_text().replace(
        'url(./files/', f'url(../../../node_modules/@fontsource-variable/{package}/files/'
    )
    latin_rule = re.search(
        rf'/\* {package}-latin-wght-normal \*/\s*(@font-face\s*{{.*?}})',
        original_css, re.S,
    )
    assert latin_rule, f'Missing original Latin face for {package}'
    latin = latin_rule.group(1)
    original_weight = re.search(r'font-weight:\s*(.*?);', latin).group(1)
    highest = int(original_weight.split()[-1])
    # Original face is used at any other design weight. The two subset faces
    # have disjoint codepoint ranges, with no competing face at the same weight.
    # Keep the original family intact for the published expanded experience.
    # Strict mode alone selects the compact family first.
    fallback = latin.replace(f"font-family: '{family}'", f"font-family: '{compact_family}'")
    replacement = [
        fallback.replace(f'font-weight: {original_weight}', 'font-weight: 100 399.99'),
        fallback.replace(f'font-weight: {original_weight}', f'font-weight: {maximum + 0.01:g} {highest}'),
    ]
    rules.append(original_css + '\n\n' + '\n\n'.join(replacement))
    for path, face in ((core_path, core), (extra_path, extra)):
        rules.append(f"""@font-face {{
  font-family: '{compact_family}';
  font-style: normal;
  font-display: swap;
  font-weight: 400 {maximum};
  src: url('./{path.name}') format('woff2');
  unicode-range: {unicode_ranges(face.getBestCmap())};
}}""")
    print(package, source.stat().st_size, '->', core_path.stat().st_size,
          '+ on demand', extra_path.stat().st_size)

rules.append("""/* Preserve the expanded site's original fonts and rasterization. */
:root[data-catalogue-mode='strict'] {
  --font-sans: 'Onest Compact', 'Onest Variable', 'Segoe UI', sans-serif;
  --font-mono: 'JetBrains Mono Compact', 'JetBrains Mono Variable', 'Cascadia Mono', monospace;
}""")

css = output / 'core.css'
css.write_text(
    '/* Generated by scripts/subset-contest-fonts.py from Fontsource. */\n'
    + '\n\n'.join(rules) + '\n'
)
subprocess.run([str(root / 'node_modules/.bin/prettier'), '--write', str(css)], check=True)
