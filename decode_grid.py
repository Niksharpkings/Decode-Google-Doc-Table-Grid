from html.parser import HTMLParser # from html.parser import HTMLParser
from urllib.request import urlopen # from urllib.request import urlopen

class TableParser(HTMLParser): # class TableParser(HTMLParser):
    def __init__(self): # def __init__(self):
        super().__init__(convert_charrefs=True) # super().__init__(convert_charrefs=True)
        self.tables = [] # self.tables = []
        self.table = None # self.table = None
        self.row = None # self.row = None
        self.cell = None # self.cell = None

    def handle_starttag(self, tag, attrs): # def handle_starttag(self, tag, attrs):
        if tag == "table": # if tag == "table":
            self.table = [] # self.table = []
        elif tag == "tr" and self.table is not None: # elif tag == "tr" and self.table is not None:
            self.row = [] # self.row = []
        elif tag in ("td", "th") and self.row is not None: # elif tag in ("td", "th") and self.row is not None:
            self.cell = [] # self.cell = []

    def handle_data(self, data): # def handle_data(self, data):
        if self.cell is not None: # if self.cell is not None:
            self.cell.append(data) # self.cell.append(data)

    def handle_endtag(self, tag): # def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None: # if tag in ("td", "th") and self.cell is not None:
            self.row.append("".join(self.cell).strip()) # self.row.append("".join(self.cell).strip())
            self.cell = None # self.cell = None
        elif tag == "tr" and self.row is not None: # elif tag == "tr" and self.row is not None:
            self.table.append(self.row) # self.table.append(self.row)
            self.row = None # self.row = None
        elif tag == "table" and self.table is not None: # elif tag == "table" and self.table is not None:
            self.tables.append(self.table) # self.tables.append(self.table)
            self.table = None # self.table = None

def print_grid(url): # def print_grid(url):
    """Fetch a published Google Doc and print its character grid.""" # """Fetch a published Google Doc and print its character grid."""
    with urlopen(url, timeout=30) as response: # with urlopen(url, timeout=30) as response:
        html = response.read().decode(response.headers.get_content_charset() or "utf-8") # html = response.read().decode(response.headers.get_content_charset() or "utf-8")

    parser = TableParser() # parser = TableParser()
    parser.feed(html) # parser.feed(html)
    header = ["x-coordinate", "character", "y-coordinate"] # header = ["x-coordinate", "character", "y-coordinate"]
    table = next( # table = next(
        (table for table in parser.tables if table and # (table for table in parser.tables if table and
         [cell.lower() for cell in table[0]] == header), # [cell.lower() for cell in table[0]] == header),
        None, # None,
    ) # )
    if table is None: # if table is None:
        raise ValueError("No character grid table found in the document") # raise ValueError("No character grid table found in the document")

    rows = {} # rows = {}
    max_x = max_y = -1 # max_x = max_y = -1
    for row in table[1:]: # for row in table[1:]:
        if len(row) != 3: # if len(row) != 3:
            raise ValueError(f"Expected three cells in a grid row: {row!r}") # raise ValueError(f"Expected three cells in a grid row: {row!r}")
        x, character, y = row # x, character, y = row
        x, y = int(x), int(y) # x, y = int(x), int(y)
        if x < 0 or y < 0: # if x < 0 or y < 0:
            raise ValueError("Grid coordinates must be non-negative") # raise ValueError("Grid coordinates must be non-negative")
        if len(character) > 1: # if len(character) > 1:
            raise ValueError(f"Expected one character, got {character!r}") # raise ValueError(f"Expected one character, got {character!r}")
        rows.setdefault(y, {})[x] = character or " " # rows.setdefault(y, {})[x] = character or " "
        max_x, max_y = max(max_x, x), max(max_y, y) # max_x, max_y = max(max_x, x), max(max_y, y)

    for y in range(max_y, -1, -1): # for y in range(max_y, -1, -1):
        row = rows.get(y, {}) # row = rows.get(y, {})
        print("".join(row.get(x, " ") for x in range(max_x + 1))) # print("".join(row.get(x, " ") for x in range(max_x + 1)))
