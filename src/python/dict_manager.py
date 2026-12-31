import argparse
from pathlib import Path
import os
import sys
import json
from tempfile import TemporaryDirectory

def parse_args(sys_args) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="dictionary-manager",
        description="Add words to a json dictionary.",
    )
    parser.add_argument("dictionary", type=Path, help="Path to the json dictionary file.")
    parser.add_argument(
        "word",
        type=str,
        nargs=3,
        help='Word to add with format "[actual word]    [word key]  [flags]"\nExemple: pour ajouter "chats" comme pluriel (masculin) du mot "chat"\n"chats chat :N:m:p"',
    )

    parser.add_argument(
        "--grammalecte-dir",
        "-gd",
        type=Path,
        default=Path(Path(os.getenv("GRAMMALECTE_DIR", ""))),
        help="Path to Grammalecte. Default uses $GRAMMALECTE_DIR",
    )

    args = parser.parse_args(sys_args)
    if args.grammalecte_dir == Path(""):
        parser.error(
            "The environnement variable $GRAMMALECTE_DIR is not defined and you did not specify --grammalecte-dir"
        )

    return args


def main() -> int:
    args = parse_args(sys.argv[1:])

    sys.path.insert(0,str(args.grammalecte_dir))
    from grammalecte.graphspell.dawg import DAWG  # ty: ignore
    from grammalecte.graphspell.ibdawg import IBDAWG  # ty: ignore

    if os.path.exists(args.dictionary):
        with args.dictionary.open("r", encoding="utf-8") as d:
            data = json.load(d)
        dictionary = IBDAWG(data)
        entries = list(dictionary.select())
    else:
        entries = []

    if args.word in entries: # pas de doublets
        return 0

    entries.append(args.word)

    new_dict = DAWG(entries, "S", "fr", "Français", "custom", "Custom dictionary")

    with TemporaryDirectory(dir=args.dictionary.parent) as tmp_dir:
        new_dict.writeAsJSObject(str(Path(tmp_dir)/args.dictionary.name))
        if os.path.exists(str(Path(tmp_dir)/args.dictionary.name)):
            os.replace(str(Path(tmp_dir)/args.dictionary.name),args.dictionary)

    return 0

if __name__ == "__main__":
    sys.exit(main())