# Tokken

Tokken is a single-page cost analysis tool for Large Language Model (LLM) APIs. It provides real-time pricing comparisons across various providers, allowing developers to forecast monthly expenses based on usage patterns, caching strategies, and performance requirements.



## Overview

The application is designed as a static client-side utility with no backend dependencies. It fetches current pricing data directly from the OpenRouter API, ensuring cost estimates reflect the latest rates.

### Key Capabilities

- **Real-time Pricing**: Direct integration with OpenRouter API for up-to-date model costs.
- **Cost Forecasting**: Projects monthly spending based on daily request volume, token usage, and cache hit rates.
- **Interactive Modeling**: Supports granular configuration of input/output tokens and prompt caching parameters.
- **Comparisons**: Visualizes cost differences between models (e.g., Claude 3.5 Sonnet vs. GPT-4o).
- **Shareable Configurations**: Encodes simulation parameters into URL query strings for team sharing.

## Usage

### Local Development

This project uses standard web technologies (HTML, CSS, React) without a build step. It can be run directly from the file system or via a local static server.

**Option 1: Static Server (Recommended)**

```bash
# Python
python3 -m http.server 8000

# Node.js
npx serve .
```

Access the application at `http://localhost:8000`.

**Option 2: Direct File Access**

Open `index.html` directly in any modern web browser.

### Deployment

The project consists of static assets and can be deployed to any static hosting service (Vercel, Netlify, GitHub Pages, etc.) without build configuration.

## Configuration

The application state can be initialized via URL parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `in` | Integer | Input tokens per request |
| `out` | Integer | Output tokens per request |
| `req` | Integer | Daily request volume |
| `cache` | Integer | Cache hit rate percentage (0-100) |

**Example:**
`https://tokken.app?in=2000&out=500&req=1000&cache=80`

## Architecture

*   **Runtime**: Browser-native (ES6+)
*   **UI Library**: React 18 (UMD build)
*   **Styling**: Tailwind CSS (CDN)
*   **Data Source**: `https://openrouter.ai/api/v1/models`

## Testing

The repository includes a standalone test suite covering cost calculation logic and data parsing.

Open `tests/tests.html` in a browser to execute the test runner.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
