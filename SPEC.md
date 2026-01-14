# TeXport - Obsidian LaTeX/PDF Exporter Plugin

## Overview

TeXport is an Obsidian plugin that exports the currently open markdown file to PDF via LaTeX compilation. It supports customizable templates for document preambles and requires a local TeX installation.

---

## Core Features

### Export Workflow
1. User invokes "Export to PDF" from command palette
2. If multiple templates registered, show dropdown picker to select template
3. Parse markdown and convert to LaTeX
4. Prepend selected template (preamble)
5. Compile with pdflatex (with `-shell-escape` flag)
6. Run compilation until stable (up to 3 passes) to resolve cross-references/TOC
7. Save PDF to same folder as source markdown file
8. Clean up all auxiliary files (.tex, .aux, .log, .out, .toc)

### Template System
- **Storage**: User registers template file paths in settings (templates can live anywhere)
- **Selection**: Prompt with dropdown on each export when multiple templates exist
- **Default**: Plugin ships with a sensible default template using `article` document class
- **No interpolation**: Templates are static preambles; content is appended after `\begin{document}`

### Default Template
The default template should include:
- `\documentclass{article}`
- Required packages: `hyperref`, `graphicx`, `minted`, `ulem`, `soul`
- Sensible margins and formatting
- `\begin{document}` at the end (content appended after)

---

## Markdown to LaTeX Conversion

### Text Formatting
| Markdown | LaTeX |
|----------|-------|
| `**bold**` | `\textbf{bold}` |
| `*italic*` | `\emph{italic}` |
| `~~strikethrough~~` | `\sout{strikethrough}` (ulem package) |
| `==highlight==` | `\hl{highlight}` (soul package) |
| `` `inline code` `` | `\texttt{inline code}` |

### Headings
Standard article-class mapping:
| Markdown | LaTeX |
|----------|-------|
| `#` | `\section{}` |
| `##` | `\subsection{}` |
| `###` | `\subsubsection{}` |
| `####` | `\paragraph{}` |
| `#####` | `\subparagraph{}` |

### Links
- External links `[text](url)` → `\href{url}{text}` (hyperref package)
- Internal/wiki links `[[note]]` → Strip or comment out (Obsidian-specific)

### Images
- `![alt](path.png)` → `\includegraphics{path.png}`
- Use relative paths; assume images are accessible from compilation directory
- User responsible for ensuring images exist at expected paths

### Lists

**Unordered lists:**
```latex
\begin{itemize}
  \item First item
  \item Second item
  \begin{itemize}
    \item Nested item
  \end{itemize}
\end{itemize}
```

**Ordered lists:**
```latex
\begin{enumerate}
  \item First item
  \item Second item
\end{enumerate}
```

**Task lists:**
- `- [ ] unchecked` → `\item ☐ unchecked`
- `- [x] checked` → `\item ☑ checked`

Support nesting up to 4 levels deep.

### Tables
Convert to basic `tabular` environment:
```latex
\begin{tabular}{|l|c|r|}
\hline
Header 1 & Header 2 & Header 3 \\
\hline
Cell 1 & Cell 2 & Cell 3 \\
\hline
\end{tabular}
```
Infer column alignment from markdown table syntax (`:---`, `:---:`, `---:`).

### Code Blocks

**Fenced code blocks** → `minted` environment:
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

If no language specified, use `text` as the language.

**Note**: Minted requires Pygments (Python) installed on the system.

### Math
- Inline math `$...$` → Pass through unchanged
- Display math `$$...$$` → Pass through unchanged

LaTeX math syntax is already compatible; no conversion needed.

### Blockquotes
```markdown
> This is a quote
```
Becomes:
```latex
\begin{quote}
This is a quote
\end{quote}
```

### Horizontal Rules
`---` or `***` or `___` → `\hrulefill`

### Footnotes
```markdown
Here is text[^1].

[^1]: This is the footnote.
```
Becomes:
```latex
Here is text\footnote{This is the footnote.}.
```

### Raw LaTeX
Any LaTeX commands written directly in markdown (e.g., `\textcolor{red}{text}`) are passed through unchanged. This allows power users to embed custom LaTeX.

---

## Special Handling

### YAML Frontmatter
Parse frontmatter for document metadata:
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

If fields are missing, omit the corresponding commands.

### Obsidian-Specific Syntax
The following Obsidian-specific elements are **stripped or commented out**:
- Wikilinks: `[[Page Name]]` → removed or wrapped in `% [[Page Name]]`
- Embeds: `![[embedded note]]` → removed or commented
- Callouts: `> [!note]` → removed or converted to plain blockquote
- Tags: `#tag` → removed
- Comments: `%%comment%%` → removed

### Special Characters
**No automatic escaping**. User is responsible for writing LaTeX-safe content. Characters like `&`, `%`, `#`, `_` in prose will cause compilation errors if not escaped by the user.

---

## User Interface

### Command Palette
Single command: **"TeXport: Export to PDF"**

### Settings Tab
Minimal settings interface:
- **Template paths**: List of registered template file paths
  - Add button to register new template
  - Remove button for each registered template
  - One template can be marked as default

### Template Picker Modal
When multiple templates are registered, show modal with:
- Dropdown list of template names (derived from filenames)
- Export button
- Cancel button

### Error Handling
On compilation failure:
- Show Obsidian notice with brief error summary
- Include "View Log" button that opens modal with full pdflatex output
- Parse log to highlight line numbers and key error messages when possible

### Missing pdflatex
If `pdflatex` command not found:
- Show error notice explaining TeX distribution is required
- Include instructions for installing:
  - macOS: MacTeX or `brew install --cask mactex`
  - Windows: MiKTeX or TeX Live
  - Linux: `apt install texlive-full` or equivalent

---

## Technical Requirements

### Dependencies
- **Required**: Local TeX installation with `pdflatex`
- **Required**: Pygments Python package (for minted code highlighting)
- **LaTeX Packages** (must be available in TeX installation):
  - `hyperref` (links)
  - `graphicx` (images)
  - `minted` (code highlighting)
  - `ulem` (strikethrough)
  - `soul` (highlighting)

### Compilation
- Engine: `pdflatex`
- Flags: `-shell-escape` (always enabled for minted support)
- Passes: Run until stable, maximum 3 passes
- Working directory: Same as source file (for relative image paths)

### File Management
- Temporary .tex file created in source folder during compilation
- All auxiliary files deleted after successful compilation:
  - `.tex`, `.aux`, `.log`, `.out`, `.toc`, `.lof`, `.lot`
- Only final `.pdf` remains
- PDF filename matches source markdown filename

### Error States
1. **No template registered**: Use default template
2. **Template file not found**: Show error, abort export
3. **pdflatex not found**: Show install instructions
4. **Compilation fails**: Show error with log access
5. **No file open**: Show notice "No file open to export"

---

## Plugin Manifest

```json
{
  "id": "texport",
  "name": "TeXport",
  "version": "1.0.0",
  "description": "Export markdown notes to PDF via LaTeX compilation",
  "author": "Author Name",
  "isDesktopOnly": true
}
```

Note: `isDesktopOnly: true` because plugin requires shell access to run pdflatex.

---

## Default Template Content

```latex
\documentclass[11pt,a4paper]{article}

% Typography and encoding
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}

% Page layout
\usepackage[margin=1in]{geometry}

% Required packages
\usepackage{hyperref}
\usepackage{graphicx}
\usepackage{minted}
\usepackage{ulem}
\usepackage{soul}

% Hyperref configuration
\hypersetup{
    colorlinks=true,
    linkcolor=blue,
    urlcolor=blue
}

% Minted configuration
\usemintedstyle{default}

\begin{document}
```

The plugin appends converted markdown content after `\begin{document}` and adds `\end{document}` at the end.

---

## Out of Scope

The following features are explicitly **not** included in v1.0:
- Batch export of multiple files
- Template variable interpolation
- Custom LaTeX engine selection (xelatex, lualatex)
- Online compilation services
- Ribbon icon or context menu integration
- Automatic character escaping
- Export to .tex file only (without PDF compilation)
- Configurable compilation passes
- Cleanup settings toggle
