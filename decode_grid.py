from html.parser import HTMLParser
from urllib.request import urlopen


class TableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables = []
        self.table = None
        self.row = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.table = []
        elif tag == "tr" and self.table is not None:
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append("".join(self.cell).strip())
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.table.append(self.row)
            self.row = None
        elif tag == "table" and self.table is not None:
            self.tables.append(self.table)
            self.table = None


def print_grid(url):
    """Fetch a published Google Doc and print its character grid."""
    with urlopen(url, timeout=30) as response:
        html = response.read().decode(response.headers.get_content_charset() or "utf-8")

    parser = TableParser()
    parser.feed(html)
    header = ["x-coordinate", "character", "y-coordinate"]
    table = next(
        (table for table in parser.tables if table and
         [cell.lower() for cell in table[0]] == header),
        None,
    )
    if table is None:
        raise ValueError("No character grid table found in the document")

    rows = {}
    max_x = max_y = -1
    for row in table[1:]:
        if len(row) != 3:
            raise ValueError(f"Expected three cells in a grid row: {row!r}")
        x, character, y = row
        x, y = int(x), int(y)
        if x < 0 or y < 0:
            raise ValueError("Grid coordinates must be non-negative")
        if len(character) > 1:
            raise ValueError(f"Expected one character, got {character!r}")
        rows.setdefault(y, {})[x] = character or " "
        max_x, max_y = max(max_x, x), max(max_y, y)

    for y in range(max_y, -1, -1):
        row = rows.get(y, {})
        print("".join(row.get(x, " ") for x in range(max_x + 1)))
