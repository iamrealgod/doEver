"""列出已打包的话题版本。仅写标准输出，不自动授予任何权限。"""

from knowledge import ROOT, digest


def inventory():
    base = ROOT.parent / "doever-server/src/main/resources"
    groups = {}
    for name in ("twin.tsv", "twin-details.tsv"):
        for row in (base / name).read_text().splitlines():
            groups.setdefault(row.split("\t")[0], []).append(row)
    return {key: digest("\n".join(lines)) for key, lines in groups.items()}


if __name__ == "__main__":
    for name, version in inventory().items():
        print(name, version, sep="\t")
