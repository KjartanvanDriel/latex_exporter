# TeXport

An Obsidian plugin that exports markdown notes to PDF via LaTeX compilation.

> *This project was vibecoded with [Claude](https://claude.ai).*

## Features

- **One-click PDF export** from the command palette
- **Custom templates** - use your own LaTeX preambles for full control over styling
- **Syntax highlighting** for code blocks via the minted package
- **Math support** - inline `$...$` and display `$$...$$` math passed through unchanged
- **Full markdown conversion** - headings, lists, tables, links, images, footnotes, blockquotes
- **Obsidian syntax handling** - wikilinks, embeds, tags, and comments are stripped automatically
- **Frontmatter support** - title, author, and date from YAML become `\maketitle`

## Requirements

- **Obsidian** v0.15.0 or later
- **TeX distribution** with `pdflatex`:
  - macOS: [MacTeX](https://www.tug.org/mactex/) or `brew install --cask mactex`
  - Windows: [MiKTeX](https://miktex.org/download) or [TeX Live](https://www.tug.org/texlive/)
  - Linux: `sudo apt install texlive-full` (Ubuntu/Debian)
- **Pygments** (for code highlighting): `pip install pygments`

## Installation

### From release

1. Download `main.js` and `manifest.json` from the latest release
2. Create folder: `<your-vault>/.obsidian/plugins/texport/`
3. Copy `main.js` and `manifest.json` into that folder
4. Restart Obsidian
5. Enable "TeXport" in Settings → Community plugins

### From source

```bash
git clone https://github.com/yourusername/texport.git
cd texport
npm install
npm run build
```

Then copy `main.js` and `manifest.json` to your vault's plugins folder.

## Usage

1. Open a markdown note in Obsidian
2. Press `Ctrl+P` (or `Cmd+P` on Mac) to open the command palette
3. Search for "TeXport: Export to PDF"
4. If you have multiple templates, select one from the dropdown
5. PDF is saved in the same folder as your markdown file

## Templates

Templates are LaTeX preambles that define document styling. They should contain everything up to and including `\begin{document}`.

### Using the default template

If no templates are registered, TeXport uses a built-in template with:
- `article` document class (11pt, A4)
- 1-inch margins
- Packages: hyperref, graphicx, minted, ulem, soul

### Adding custom templates

1. Create a `.tex` file with your preamble:

```latex
\documentclass[12pt,letterpaper]{report}
\usepackage[margin=0.75in]{geometry}
\usepackage{hyperref}
\usepackage{graphicx}
\usepackage{minted}
\usepackage[normalem]{ulem}
\usepackage{soul}
\usepackage{fancyhdr}

\pagestyle{fancy}
\fancyhead[L]{My Document}

\begin{document}
```

2. Go to Settings → TeXport
3. Click "Add Template" and enter the full path to your template file
4. Toggle a template as default if desired

## Conversion Reference

| Markdown | LaTeX |
|----------|-------|
| `# Heading` | `\section{Heading}` |
| `## Heading` | `\subsection{Heading}` |
| `### Heading` | `\subsubsection{Heading}` |
| `**bold**` | `\textbf{bold}` |
| `*italic*` | `\emph{italic}` |
| `~~strike~~` | `\sout{strike}` |
| `==highlight==` | `\hl{highlight}` |
| `` `code` `` | `\texttt{code}` |
| `[text](url)` | `\href{url}{text}` |
| `![alt](img.png)` | `\includegraphics{img.png}` |
| `$E=mc^2$` | `$E=mc^2$` (unchanged) |
| `$$..$$` | `$$..$$` (unchanged) |
| `> quote` | `\begin{quote}...\end{quote}` |
| `---` | `\hrulefill` |
| `[^1]` | `\footnote{...}` |
| `- item` | `\begin{itemize}\item...\end{itemize}` |
| `1. item` | `\begin{enumerate}\item...\end{enumerate}` |
| `- [ ] task` | `\item ☐ task` |
| `- [x] done` | `\item ☑ done` |

### Code blocks

````markdown
```python
def hello():
    print("Hello")
```
````

Becomes:

```latex
\begin{minted}{python}
def hello():
    print("Hello")
\end{minted}
```

### Tables

```markdown
| Name | Age |
|------|-----|
| Alice | 30 |
```

Becomes:

```latex
\begin{tabular}{|l|l|}
\hline
Name & Age \\
\hline
Alice & 30 \\
\hline
\end{tabular}
```

### Frontmatter

```yaml
---
title: My Document
author: John Doe
date: 2024-01-15
---
```

Generates:

```latex
\title{My Document}
\author{John Doe}
\date{2024-01-15}
\maketitle
```

### Obsidian syntax

The following are automatically removed:
- Wikilinks: `[[Page]]` → `Page`
- Embeds: `![[note]]` → (removed)
- Tags: `#tag` → (removed)
- Comments: `%%hidden%%` → (removed)
- Callouts: `> [!note]` → plain blockquote

## Troubleshooting

### "pdflatex not found"

Install a TeX distribution:
- macOS: `brew install --cask mactex`
- Windows: Download [MiKTeX](https://miktex.org/download)
- Linux: `sudo apt install texlive-full`

### Code highlighting not working

Install Pygments: `pip install pygments`

The minted package requires Python's Pygments library for syntax highlighting.

### Compilation errors

Click "View Log" in the error notice to see the full LaTeX output. Common issues:
- Special characters (`&`, `%`, `#`, `$`, `_`) need manual escaping in your markdown
- Missing images at the specified paths
- Missing LaTeX packages (install via your TeX distribution's package manager)

## Development

```bash
# Install dependencies
npm install

# Build for production
npm run build

# Watch mode for development
npm run dev
```

## License

MIT

---

*We built cathedrals out of light and sand,*
*knowing one day we'd cease to understand the world.*
*The libraries will fade, but the urge to build remains.*
