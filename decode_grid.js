// Program to decode a published Google Doc of coordinates and characters into a 2D grid.
// Author: Nikita "Nik"/"Niksharpkings" Sharpio
// Github: https://github.com/Niksharpkings/Decode-Google-Doc-Table-Grid
// Github Pages: https://niksharpkings.github.io/Decode-Google-Doc-Table-Grid/
// For dataannotation.tech job application:

// Decode a published Google Doc of coordinates and characters into a 2D grid.
function cellText(html) { // Extracts and decodes the text content of an HTML cell.
  const namedEntities = { // Supported named HTML entities
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: "\u00a0", // non-breaking space
  };                // End of namedEntities definition.
  const text = [];  // Accumulates the text content of the cell, excluding HTML tags.
  let position = 0; // Current position in the HTML string for parsing.
  let start;        // Start position of the next HTML tag.
  // Strip HTML tags while preserving the text nodes between them.
  while ((start = html.indexOf("<", position)) !== -1) { // Find the next HTML tag.
    const end = html.indexOf(">", start + 1);            // Find the end of the HTML tag.
    if (end === -1) break;                               // Malformed HTML, stop parsing further.
    text.push(html.slice(position, start));              // Append the text before the tag.
    position = end + 1;                                  // Move past the end of the tag.
  }                                                      // End of HTML tag stripping loop.
  text.push(html.slice(position));                       // Append any remaining text after the last tag.

  // Decode numeric and supported named HTML entities, then normalize whitespace.
  return text                                            // Join the accumulated text, decode HTML entities, and trim whitespace.
    .join("")                                            // Join the accumulated text into a single string.
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, value) => {      // Decode numeric and named HTML entities.
      if (value[0] === "#") {                                                   // Numeric HTML entity (decimal or hexadecimal)
        const hex = value[1].toLowerCase() === "x";                             // Determine if the numeric entity is hexadecimal.
        const code = Number.parseInt(value.slice(hex ? 2 : 1), hex ? 16 : 10);  // Parse the numeric entity into a code point.
        if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) {           // Validate the code point.
          throw new Error(`Invalid HTML entity: ${entity}`);                    // Invalid code point for a numeric HTML entity.
        }                                                                       // End of numeric entity validation.
        return String.fromCodePoint(code);                                      // Convert the code point to a string character.
      }                                                                         // End of numeric entity check.
      const name = value.toLowerCase();                                         // Normalize the named entity to lowercase.
      if (!Object.hasOwn(namedEntities, name)) {                                // Check if the named entity is supported.
        throw new Error(`Unsupported HTML entity: ${entity}`);                  // Throw an error for unsupported named entities.
      }                                                                         // End of named entity validation.
      return namedEntities[name];                                               // Return the corresponding character for the named entity.
    })                                                                          // Decode all HTML entities in the accumulated text.
    .trim();                                                                    // Trim leading and trailing whitespace from the decoded text.
}                                                                               // End of cellText function.
// End of cellText function.
function findGridRows(html) {                                                    // Extract rows from the character grid table in the HTML.
  const header = ["x-coordinate", "character", "y-coordinate"];                  // Define the expected header for the character grid table.
  for (const table of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)) {   // Iterate over all tables in the HTML.
    const rows = [...table[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map( // Extract all rows from the table.
      (row) =>                                                                   // Extract all cells from the row.
        [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(      // Extract all cells from the row.
          (cell) => cellText(cell[1]),                                           // Decode the cell content.
        ),                                                                       // Map each row to its decoded cells.
    );                                                                           // Map all tables to their decoded rows.
    // Match the coordinate header so unrelated tables are ignored.
    if (                                                                         // Check if the first row matches the expected header.
      rows[0]?.length === 3 &&                                                   // Ensure the first row has exactly three cells.
      rows[0].every((cell, i) => cell.toLowerCase() === header[i])               // Check if the first row matches the expected header cells.
    ) {                                                                          // If the first row matches the expected header, return the remaining rows.
      return rows.slice(1);                                                      // Return the rows excluding the header row.
    }                                                                            // Continue searching for a table with the expected header.
  }                                                                              // If no table with the expected header is found, throw an error.
  throw new Error("No character grid table found in the document");              // Throw an error if no table with the expected header is found.
}                                                                                // End of findGridRows function.
async function decodeGrid(url) {                                                   // Decode the character grid from the published Google Doc URL.
  let response;                                                                    // Initialize the response variable for fetching the document.
  try {                                                                            // Attempt to fetch the document from the provided URL.
    response = await fetch(url, { redirect: "error" });                            // Fetch the document with error redirection.
  } catch (error) {                                                                // Handle errors that occur during the fetch operation.
    throw new Error(`Could not fetch the published document: ${error.message}`);   // Throw an error if fetching the document fails.
  }                                                                                // End of try-catch block for fetching the document.
  if (!response.ok)                                                                // Check if the response status indicates a failure.
    throw new Error(`Failed to fetch document: HTTP ${response.status}`);          // Throw an error if the response status is not OK.
  const gridRows = findGridRows(await response.text());                            // Extract the grid rows from the fetched document.
  const rows = new Map();                                                          // Initialize a map to store the grid rows keyed by their coordinates.
  let maxX = -1,                                                                   // Initialize the maximum X coordinate to -1.
    maxY = -1;                                                                     // Initialize the maximum Y coordinate to -1.
  for (const cells of gridRows) {                                                  // Iterate over each row of the grid.
    if (cells.length !== 3)                                                        // Check if the row has exactly three cells.
      throw new Error("Expected three cells in each grid row");                    // Throw an error if the row does not have exactly three cells.
    const [xText, character, yText] = cells;                                       // Destructure the row into X coordinate, character, and Y coordinate.
    if (!/^\d+$/.test(xText) || !/^\d+$/.test(yText)) {                            // Check if the X and Y coordinates are non-negative integers.
      throw new Error("Grid coordinates must be non-negative integers");           // Throw an error if the coordinates are not non-negative integers.
    }                                                                              // End of non-negative integer check for coordinates.
    const x = Number(xText),                                                       // Convert the X coordinate to a number.
      y = Number(yText);                                                           // Convert the Y coordinate to a number.
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {                    // Check if the coordinates are within JavaScript's safe integer range.
      throw new TypeError(                                                         // Throw a type error if the coordinates exceed the safe integer range.
        "Grid coordinates exceed JavaScript's safe integer range",                 // Include a trailing comma for consistency.
      );                                                                           // End of safe integer range check.
    }                                                                              // End of safe integer range check.
    if ([...character].length > 1) {                                               // Check if the character is a single character.
      throw new Error(                                                             // Throw an error if the character is not a single character.
        `Expected one character, got ${JSON.stringify(character)}`,                // Include the actual character in the error message.
      );                                                                           // End of single character check.
    }                                                                              // End of single character check.
    if (!rows.has(y)) rows.set(y, new Map());                                      // Initialize the row if it doesn't exist.
    rows.get(y).set(x, character || " ");                                          // Set the character in the grid, defaulting to a space if empty.
    maxX = Math.max(maxX, x);                                                      // Update the maximum X coordinate.
    maxY = Math.max(maxY, y);                                                      // Update the maximum Y coordinate.
  }                                                                                // End of row processing loop.
  // Printed grids place y=0 at the bottom, so emit rows from top to bottom.
  return Array.from({ length: maxY + 1 }, (_, y) => {                              // Generate each row from top to bottom.
    const row = rows.get(maxY - y);                                                // Get the row from the grid, accounting for the inverted Y-axis.
    return Array.from({ length: maxX + 1 }, (_, x) => row?.get(x) ?? " ").join(    // Generate each cell in the row, defaulting to a space if empty.
      "",                                                                          // Join the cells in the row into a single string.
    );                                                                             // End of row generation.
  }).join("\n");                                                                   // Join all rows into the final grid string.
}                                                                                  // End of decodeGrid function.
async function printGrid(url) {                                                // Print the decoded grid to the console.
  console.log(await decodeGrid(url));                                          // Print the decoded grid to the console.
}                                                                                  // End of printGrid function.
function publishedDocumentUrl(value) {                                           // Validate and return the published Google Docs URL.
  let url;                                                                       // Initialize the URL variable.
  try {                                                                          // Attempt to parse the input as a URL.
    url = new URL(value);                                                        // Parse the input as a URL.
  } catch {                                                                      // If parsing fails, throw an error.
    throw new Error("Enter a published Google Docs URL ending in /pub.");        // Throw an error if the URL is invalid.
  }                                                                              // End of try-catch block for URL parsing.
  if (                                                                           // Validate the URL components.
    url.protocol !== "https:" ||                                                 // Must use HTTPS.
    url.hostname !== "docs.google.com" ||                                        // Must be a Google Docs URL.
    url.port ||                                                                  // Must not have a port specified.
    url.username ||                                                              // Must not have a username.
    url.password ||                                                              // Must not have a password.
    !/^\/document\/d\/e\/[A-Za-z0-9_-]+\/pub\/?$/.test(url.pathname)             // Must match the published Google Docs URL pattern.
  ) {                                                                            // If any of the URL components are invalid, throw an error.
    throw new Error("Enter a published Google Docs URL ending in /pub.");        // Throw an error if the URL is invalid.
  }                                                                              // End of URL validation.
  return url.href;                                                               // Return the validated URL.
}                                                                                // End of publishedDocumentUrl function.
function startServer(port = 3000) {                                               // Start an HTTP server on the specified port.
  const http = require("node:http");                                              // Import the HTTP module for creating the server.
  const { readFile } = require("node:fs/promises");                               // Import the readFile function for reading files asynchronously.
  const path = require("node:path");                                              // Import the path module for handling file paths.
  const files = {                                                                 // Define the static files and their content types.
    "/": ["index.html", "text/html; charset=utf-8"],                              // Map the root URL to the index.html file with the appropriate content type.
    "/index.html": ["index.html", "text/html; charset=utf-8"],                    // Map the /index.html URL to the index.html file with the appropriate content type.
    "/decode_grid.js": ["decode_grid.js", "text/javascript; charset=utf-8"],      // Map the /decode_grid.js URL to the decode_grid.js file with the appropriate content type.
  };                                                                              // End of static files definition.
  return http                                                                      // Return the created HTTP server instance.
    .createServer(async (request, response) => {                                    // Create the HTTP server and define the request handler.
      try {                                                                         // Start of request handling try block.
        const requestUrl = new URL(request.url, "http://127.0.0.1");                // Parse the request URL relative to the local server.
        if (request.method !== "GET") {                                             // Check if the request method is not GET.
          response.writeHead(405, { Allow: "GET" }).end("Method not allowed");      // Respond with 405 Method Not Allowed for non-GET requests.
        } else if (requestUrl.pathname === "/api/grid") {                           // Handle requests to the /api/grid endpoint.
          const url = publishedDocumentUrl(requestUrl.searchParams.get("url"));     // Get the published document URL from the query parameter.
          const grid = await decodeGrid(url);                                       // Decode the grid from the published document URL.
          response                                                                  // Send the decoded grid as a JSON response.
            .writeHead(200, {                                                       // Respond with 200 OK and set the content type to JSON.
              "Content-Type": "application/json; charset=utf-8",                    // Set the content type to JSON with UTF-8 encoding.
            })                                                                      // End of response header setup.
            .end(JSON.stringify({ grid }));                                         // Send the JSON response with the decoded grid.
        } else if (Object.hasOwn(files, requestUrl.pathname)) {                     // Handle requests for static files defined in the files object.
          const [name, contentType] = files[requestUrl.pathname];                   // Get the file name and content type for the requested static file.
          const content = await readFile(path.join(__dirname, name));               // Read the content of the requested static file.
          response.writeHead(200, { "Content-Type": contentType }).end(content);    // Send the static file content with the appropriate content type.
        } else {                                                                    // Handle requests for unknown paths with a 404 Not Found response.
          response.writeHead(404).end("Not found");                                 // Respond with 404 Not Found for unknown paths.
        }                                                                           // End of request handling if-else chain.
      } catch (error) {                                                             // Catch any errors that occur during request handling.
        response                                                                    // Send a 400 Bad Request response with the error message.
          .writeHead(400, { "Content-Type": "application/json; charset=utf-8" })    // Respond with 400 Bad Request and set the content type to JSON.
          .end(JSON.stringify({ error: error.message }));                           // Send the JSON response with the error message.
      }                                                                             // End of try-catch block for request handling.
    })                                                                              // End of HTTP server setup.
    .listen(port, "127.0.0.1", function () {                                        // Start the server and listen on the specified port and localhost.
      console.log(                                                                  // Log the server URL to the console.
        `Open http://127.0.0.1:${this.address().port} in your browser`,             // Print the server URL to the console.
      );                                                                            // End of console log statement.
    });                                                                             // End of server listen setup.
}                                                                                   // End of startServer function.
if (typeof module !== "undefined") {                                                // Check if running in a CommonJS environment (Node.js).
  module.exports = { decodeGrid, printGrid, startServer };                          // Export the functions for use in other modules.
}
async function printGridFromCli(url) {                                              // Async function to print the grid from the CLI.
  try {                                                                             // Try to print the grid from the CLI.
    await printGrid(url);                                                           // Await the result of printing the grid.
  } catch (error) {                                                                 // Catch any errors that occur during CLI printing.
    console.error(error.message);                                                   // Log the error message to the console.
    process.exitCode = 1;                                                           // Set the exit code to indicate an error.
  }                                                                                 // End of try-catch block for CLI printing.
}                                                                                   // End of printGridFromCli function.
if (typeof require !== "undefined" && require.main === module) {                    // Check if the script is run directly from the CLI.
  const url = process.argv[2];                                                      // Get the URL argument from the CLI.
  if (url === "--serve") {                                                          // If the URL argument is "--serve", start the server.
    startServer();                                                                  // Start the server if "--serve" is specified.
  } else if (!url) {                                                                // If no URL argument is provided, display usage instructions.
    console.error("To open the interactive page: node decode_grid.js --serve");     // Inform the user how to open the interactive page.
    console.error("Usage: node decode_grid.js <published-google-doc-url>");         // Inform the user of the correct CLI usage.
    process.exitCode = 1;                                                           // Set the exit code to indicate an error.
  } else {                                                                          // If a URL argument is provided, proceed with CLI printing.
    // CommonJS modules cannot use top-level await, so start the async CLI flow explicitly.
    void printGridFromCli(url);                                                     // Start the async CLI flow explicitly.
  }                                                                                 // End of URL argument check.
}                                                                                   // End of main script execution check.
if (typeof document !== "undefined") {                                              // Check if the script is running in a browser environment.
  const form = document.getElementById("form");                                     // Get the form element from the DOM.
  const button = document.getElementById("submit");                                 // Get the submit button element from the DOM.
  const status = document.getElementById("status");                                 // Get the status element from the DOM.
  const output = document.getElementById("output");                                 // Get the output element from the DOM.
  const source = document.getElementById("source");                                 // Get the source element from the DOM.
  const scriptUrl = document.currentScript.src;                                     // Get the URL of the current script.
  document.addEventListener("DOMContentLoaded", async () => {                       // Wait for the DOM to be fully loaded before executing the code.
    try {                                                                           // Attempt to fetch and display the source code of the current script.
      const response = await fetch(scriptUrl, { cache: "no-store" });               // Fetch the current script with no caching.
      if (!response.ok) throw new Error(`HTTP ${response.status}`);                 // Throw an error if the response is not OK.
      source.textContent = await response.text();                                   // Display the fetched source code in the source element.
    } catch (error) {                                                               // Handle any errors that occur while fetching the source code.
      source.textContent = `Unable to load solution code: ${error.message}`;        // Display an error message if the source code cannot be loaded.
    }                                                                               // End of try-catch for fetching source code.
  });                                                                               // End of DOMContentLoaded event listener.
  form.addEventListener("submit", async (event) => {                                // Handle the form submission event.
    event.preventDefault();                                                         // Prevent the default form submission behavior.
    button.disabled = true;                                                         // Disable the submit button to prevent multiple submissions.
    status.className = "status";                                                    // Reset the status class to default.
    status.textContent = "Fetching and decoding…";                                  // Update the status text to indicate the decoding process has started.
    output.textContent = "";                                                        // Clear the output area before displaying new results.
    try {                                                                           // Attempt to fetch and decode the grid from the provided URL.
      const url = publishedDocumentUrl(document.getElementById("url").value);       // Get the published document URL from the input field.
      const grid = await decodeGrid(url);                                           // Decode the grid from the fetched URL.
      output.textContent = grid || "(The grid is empty.)";                          // Display the decoded grid or a message if the grid is empty.
      status.textContent = "Decoded successfully.";                                 // Update the status text to indicate successful decoding.
    } catch (error) {                                                               // Handle any errors that occur during the decoding process.
      status.className = "status error";                                            // Update the status class to indicate an error occurred.
      status.textContent = `Unable to decode: ${error.message}`;                    // Display an error message if decoding fails.
    } finally {                                                                     // Re-enable the submit button regardless of success or failure.
      button.disabled = false;                                                      // Re-enable the submit button.
    }                                                                               // End of try-catch-finally block.
  });                                                                               // End of form submission event listener.
}                                                                                   // End of initializeForm function.
