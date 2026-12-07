"""The course's poem corpus: every five-character quatrain and regulated verse in 《全唐诗》, in simplified characters.

  scripts/data/corpus/fetch.sh                                   (downloads into .cache/datasets/, once)
  .venv/bin/python -I scripts/data/corpus/tang_wuyan.py          (writes public/data/corpus/)

Reads    .cache/datasets/chinese-poetry-tang/poet.tang.*.json   chinese-poetry/chinese-poetry @ SOURCE_COMMIT,
                                                                traditional characters, 1000 poems a file
Writes   public/data/corpus/tang-wujue.json   五言绝句: 2 couplets, 20 characters
         public/data/corpus/tang-wulv.json    五言律诗: 4 couplets, 40 characters
         each {source, commit, license, form, count, chars, poems: [[author, title, text], …]},
         text like 「秦川雄帝宅，函谷壮皇居。绮殿千寻起，离宫百雉余。」

What counts as a poem of the form, decided by its text alone (no metre check): every line of `paragraphs` is a
couplet of two five-character halves, 「XXXXX，XXXXX。」 (。？！ at the end), all of them Han characters, and there
are exactly 2 (绝句) or 4 (律诗) of them. A poem whose text appears twice (the collection has duplicates) is kept
once, the first time. Traditional → simplified by OpenCC's t2s table (opencc-python-reimplemented); the source
notes that conversion picks the wrong character in places, and the collection itself still has errors.
Order is the collection's: file by file, poem by poem. Same input, same output, byte for byte.
"""
import glob, json, os, re

from opencc import OpenCC

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
SRC = os.path.join(ROOT, ".cache", "datasets", "chinese-poetry-tang")
OUT = os.path.join(ROOT, "public", "data", "corpus")
COUPLET = re.compile(r"^[一-鿿]{5}，[一-鿿]{5}[。？！]$")
FORMS = {2: ("tang-wujue", "五言绝句"), 4: ("tang-wulv", "五言律诗")}


def files():
    def n(p):
        return int(re.search(r"poet\.tang\.(\d+)\.json$", p).group(1))

    return sorted(glob.glob(os.path.join(SRC, "poet.tang.*.json")), key=n)


def main():
    commit = open(os.path.join(SRC, "SOURCE_COMMIT")).read().strip()
    cc = OpenCC("t2s")
    out = {k: [] for k in FORMS}
    seen = set()
    total = 0
    for path in files():
        for poem in json.load(open(path, encoding="utf-8")):
            total += 1
            lines = [p.strip() for p in poem.get("paragraphs", []) if p.strip()]
            if len(lines) not in FORMS:
                continue
            text = cc.convert("".join(lines))
            couplets = re.findall(r"[^。？！]+[。？！]", text)
            if len(couplets) != len(lines) or not all(COUPLET.match(c) for c in couplets):
                continue
            if text in seen:
                continue
            seen.add(text)
            out[len(lines)].append([cc.convert(poem.get("author", "")), cc.convert(poem.get("title", "")), text])
    os.makedirs(OUT, exist_ok=True)
    for n, (name, form) in FORMS.items():
        poems = out[n]
        chars = sorted({c for _, _, t in poems for c in t if "一" <= c <= "鿿"})
        doc = {
            "source": "《全唐诗》，chinese-poetry/chinese-poetry 仓库的 全唐诗/poet.tang.*.json，繁体转简体（OpenCC t2s）",
            "commit": commit,
            "license": "仓库 MIT 许可；诗作本身是公有领域",
            "form": form,
            "count": len(poems),
            "chars": len(chars),
            "poems": poems,
        }
        path = os.path.join(OUT, name + ".json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        print(f"{path}: {form} {len(poems)} 首，{len(chars)} 个不同的字，{os.path.getsize(path) // 1024} KB")
    print(f"读了 {total} 首")


if __name__ == "__main__":
    main()
