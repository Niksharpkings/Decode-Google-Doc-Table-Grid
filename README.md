# Decode-Google-Doc-Table-Grid

## Overview

GitHub repository for the Decode-Google-Doc-Table-Grid project.
<code>• https://www.github.com/Niksharpkings/Decode-Google-Doc-Table-Grid</code>
<code>• https://www.niksharpkings.github.io/Decode-Google-Doc-Table-Grid</code>

Decode a Google Doc containing a list of Unicode characters and their positions in a 2D grid into a hidden message. This project is part of a dataannotation.tech job application.

In this exercise, you will write code to solve a problem. The goal is to decode a hidden message from a Google Doc containing a grid of Unicode characters.

## Problem:

You are given a published Google Doc like this one below that contains a list of Unicode characters and their positions in a 2D grid.

• This is an example document showing the format of the input data for the coding assessment exercise:

| x-coordinate   | Character   | y-coordinate  |
| -------------- | ----------- | ------------- |
| 0              | █          | 0             |
| 0              | █          | 1             |
| 0              | █          | 2             |
| 1              | ▀          | 1             |
| 1              | ▀          | 2             |
| 2              | ▀          | 2             |
| 2              | ▀          | 3             |
| -------------- | ----------- | ------------- |

## Task:

• Write a function that takes in the URL for such a Google Doc as an argument, retrieves and parses the data in the document, and prints the grid of characters.

• When printed in a fixed-width font, the characters in the grid will form a graphic showing a sequence of uppercase letters, which is the secret message.

• The document specifies the Unicode characters in the grid, along with the x- and y-coordinates of each character.

• The minimum possible value of these coordinates is 0. There is no maximum possible value, so the grid can be arbitrarily large.

• Any positions in the grid that do not have a specified character should be filled with a space character.

• You can assume the document will always have the same format as the example document linked above.

For example:

### Interactive Web Interface (Recommended)

Open the web interface through Live Server, GitHub Pages, or `http://127.0.0.1:3000` where you can:

1. Paste a published Google Docs URL (ending in `/pub`)
2. Click "Decode message"
3. View the decoded grid with the hidden message

### Example URL:

<code>https://docs.google.com/document/d/e/2PACX-1vQ0WTpRRjdbFj5HZO1eoFXxYsEMwwWHA_iuil1qgL2HC4PQ4jzBLPbj3VWYrjSdExxjkpUlpSk39Slx/pub</code>

### Example Output

The simplified example document linked above draws out the letter 'F':

█▀▀▀
█▀▀
█

Note:

> The coordinates (0, 0) will always correspond to the same corner of the grid as in this example, so make sure to understand in which directions the x- and y-coordinates increase.
> The x-coordinate increases to the right, and the y-coordinate increases upward.
> The largest y-coordinate will be at the top of the grid.
> The grid should be printed from top to bottom, with the largest y-coordinate first.

## Specifications:

### JavaScript

> You may write helper functions, but there should be one function that:
> Takes in one argument, which is a string containing the URL for the Google Doc with the input data, AND
> When called, prints the grid of characters specified by the input data, displaying a graphic of correctly oriented uppercase letters.
> The decoder fetches the document, parses the table, builds a 2D grid, and displays the characters in proper orientation to reveal a hidden message.

## Quick Start

> Open the project with VS Code Live Server, or start the interactive web interface from the project directory:

```JavaScript
node decode_grid.js --serve
```

> For the Node server, open **http://127.0.0.1:3000** in your browser.
> The browser fetches published Google Docs directly; Live Server and GitHub Pages do not need a Node server.
> The document must be publicly published and accessible to the browser.

### GitHub Pages

> Push `index.html` and `decode_grid.js` to the root of your repository.
> In **Settings → Pages**, choose **Deploy from a branch**, select the branch and
> `/(root)`, and save.
> Open the published URL shown in Pages settings once deployment completes.

### Command Line

```JavaScript
node decode_grid.js <published-google-doc-url>
```

> Decodes the document and prints the grid to standard output.

## How It Works

1. **Fetch the document** – Reads the published Google Doc as HTML
2. **Parse the table** – Extracts x-coordinate, character, and y-coordinate from each row
3. **Build the grid** – Creates a 2D map, filling unspecified positions with spaces
4. **Print top to bottom** – x increases to the right; y increases upward, so the largest y is printed first

## Example

**Input Table (Google Doc):**

```
| x-coordinate | Character | y-coordinate |
|--------------|-----------|-------------|
| 0            | █         | 0           |
| 0            | █         | 1           |
| 0            | █         | 2           |
| 1            | ▀         | 1           |
| 1            | ▀         | 2           |
| 2            | ▀         | 2           |
| 2            | ▀         | 3           |
```

**Output Grid:**

```
█▀▀▀
█▀▀ 
█
```

This reveals the letter **F**.

## Features

- ✅ **No external dependencies** – pure JavaScript
- ✅ **Works in Node.js and browsers** – the browser interface can run as a static site
- ✅ **Handles Unicode characters** and HTML entities correctly
- ✅ **Full input validation** – coordinates, table structure, and URL format
- ✅ **Secure URL validation** – only accepts published Google Docs URLs
- ✅ **Interactive web interface** – visual feedback, error messages, source code display
- ✅ **Command-line support** – easy to integrate into scripts

## Specifications

- **Language:** JavaScript
- **Dependencies:** None
- **Minimum x,y coordinate:** 0
- **Maximum coordinate:** JavaScript safe integer limit (2^53 - 1)
- **Browser compatibility:** Modern browsers (ES2020+)

## Technical Details

The decoder performs several validation checks to ensure the input is correctly formatted and safe to process.

### Validation Rules

The decoder validates:

- Published Google Docs URLs (`https://docs.google.com/document/d/e/.../pub`)
- Table structure (exactly 3 columns with correct headers: x-coordinate, character, y-coordinate)
- Coordinates are non-negative integers within JavaScript's safe integer range
- Characters are single Unicode code points
- HTML entities are correctly decoded

### Browser-Side Behavior

The same `decode_grid.js` file automatically:

- Loads the HTML UI when in a browser environment
- Sets up form submission handler
- Displays the complete JavaScript source in the UI
- Shows error messages and status updates
- Properly escapes and formats the output grid
- Handles both synchronous and asynchronous decoding seamlessly
- Provides real-time feedback for user interactions
- Ensures consistent behavior across different browsers and environments
- Provides detailed error messages for invalid input
- Maintains a consistent and user-friendly interface
- Supports both light and dark themes for better accessibility
- Provides keyboard navigation support for improved usability
- Ensures compatibility with screen readers for accessibility
- Provides responsive design for different screen sizes and devices
- Ensures smooth performance and minimal latency for user interactions
- Provides clear visual feedback for all user actions
