# gen.py PAGES_DIR IDS_FILE > src/data.rs : numbers, names and types from the official card pages. No effect text is copied.
import html, re, sys
from pathlib import Path
print("// Made by gen.py from the official card list: id, name, category, cost, power, counter, life, colors, types, attributes, printed keywords are in cards.rs.")
print("pub type Row = (&'static str, &'static str, char, i32, i32, i32, u8, &'static str, &'static str, &'static str);")
print("pub const DATA: &[Row] = &[")
for c in Path(sys.argv[2]).read_text().split():
    s = Path(sys.argv[1], c + ".html").read_text(encoding="utf8", errors="replace")
    m = re.search(r'<dl class="modalCol" id="' + c + r'">(.*?)</dl>', s, re.S)[1]
    t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?i)<br\s*/?>", " // ", m))))
    name = html.unescape(re.sub(r"<[^>]+>", "", re.search(r'class="cardName">(.*?)</div>', m, re.S)[1])).strip()
    cat = re.search(r"\| (LEADER|CHARACTER|EVENT|STAGE) ", t)[1][0]
    g = lambda k, e: (re.search(k + r" (.*?) " + e, t) or [0, "-"])[1].strip()
    n = lambda x: int(x) if x.lstrip("-").isdigit() else 0
    f = [name, g(r"Attribute", "Power"), n(g("Power", "Counter")), n(g("Counter", "Color")), g("Color", "(?:Block|Type)"), g(r"Type", "Effect")]
    print(f'    ({c!r}, '.replace("'", '"') + ", ".join(['"' + name.replace('"', '\\"') + '"', f"'{cat}'", str(n(g("Cost", "Attribute")) if cat != "L" else 0), str(f[2]), str(f[3]), str(n(g("Life", "Attribute")) if cat == "L" else 0), f'"{f[4]}"', f'"{f[5]}"', f'"{"" if f[1] == "-" else f[1]}"']) + "),")
print("];")
