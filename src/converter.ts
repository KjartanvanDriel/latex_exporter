export interface FrontmatterData {
	title?: string;
	author?: string;
	date?: string;
}

export interface ConversionResult {
	latex: string;
	frontmatter: FrontmatterData;
}

export function convertMarkdownToLatex(markdown: string): ConversionResult {
	const { content, frontmatter } = extractFrontmatter(markdown);
	const latex = processContent(content);
	return { latex, frontmatter };
}

function extractFrontmatter(markdown: string): { content: string; frontmatter: FrontmatterData } {
	const frontmatterRegex = /^---\n([\s\S]*?)\n---\n?/;
	const match = markdown.match(frontmatterRegex);

	if (!match) {
		return { content: markdown, frontmatter: {} };
	}

	const frontmatterStr = match[1];
	const content = markdown.slice(match[0].length);
	const frontmatter: FrontmatterData = {};

	const lines = frontmatterStr.split('\n');
	for (const line of lines) {
		const colonIndex = line.indexOf(':');
		if (colonIndex === -1) continue;

		const key = line.slice(0, colonIndex).trim().toLowerCase();
		const value = line.slice(colonIndex + 1).trim().replace(/^["']|["']$/g, '');

		if (key === 'title') frontmatter.title = value;
		else if (key === 'author') frontmatter.author = value;
		else if (key === 'date') frontmatter.date = value;
	}

	return { content, frontmatter };
}

function processContent(content: string): string {
	let result = content;

	// Remove Obsidian-specific syntax first
	result = removeObsidianSyntax(result);

	// Process code blocks first (to protect them from other transformations)
	const codeBlocks: string[] = [];
	result = result.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
		const language = lang || 'text';
		const latexCode = `\\begin{minted}{${language}}\n${code}\\end{minted}`;
		codeBlocks.push(latexCode);
		return `%%CODEBLOCK${codeBlocks.length - 1}%%`;
	});

	// Process math blocks (protect from other transformations)
	const mathBlocks: string[] = [];
	result = result.replace(/\$\$([\s\S]*?)\$\$/g, (_, math) => {
		mathBlocks.push(`$$${math}$$`);
		return `%%MATHBLOCK${mathBlocks.length - 1}%%`;
	});

	// Process inline math (protect from other transformations)
	const inlineMath: string[] = [];
	result = result.replace(/\$([^\$\n]+?)\$/g, (_, math) => {
		inlineMath.push(`$${math}$`);
		return `%%INLINEMATH${inlineMath.length - 1}%%`;
	});

	// Process block elements
	result = processHeadings(result);
	result = processBlockquotes(result);
	result = processHorizontalRules(result);
	result = processLists(result);
	result = processTables(result);
	result = processFootnotes(result);

	// Process inline elements
	result = processImages(result);
	result = processLinks(result);
	result = processFormatting(result);
	result = processInlineCode(result);

	// Restore protected blocks (use function to avoid $ replacement issues)
	for (let i = 0; i < codeBlocks.length; i++) {
		result = result.replace(`%%CODEBLOCK${i}%%`, () => codeBlocks[i]);
	}
	for (let i = 0; i < mathBlocks.length; i++) {
		result = result.replace(`%%MATHBLOCK${i}%%`, () => mathBlocks[i]);
	}
	for (let i = 0; i < inlineMath.length; i++) {
		result = result.replace(`%%INLINEMATH${i}%%`, () => inlineMath[i]);
	}

	return result;
}

function removeObsidianSyntax(content: string): string {
	let result = content;

	// Remove Obsidian comments first: %%comment%%
	result = result.replace(/%%[\s\S]*?%%/g, '');

	// Remove embeds BEFORE wikilinks: ![[embedded note]]
	result = result.replace(/!\[\[([^\]]+)\]\]/g, '');

	// Remove wikilinks: [[Page Name]] or [[Page Name|Display]]
	result = result.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, page, display) => {
		return display || page;
	});

	// Remove callouts: > [!note] etc - convert to plain blockquote
	result = result.replace(/^(>\s*)\[!(\w+)\].*$/gm, '$1');

	// Remove tags: #tag (but not # headings) - use word boundary approach
	result = result.replace(/(^|\s)#([a-zA-Z][a-zA-Z0-9_/-]*)/g, '$1');

	return result;
}

function processHeadings(content: string): string {
	const headingMap: { [key: number]: string } = {
		1: '\\section',
		2: '\\subsection',
		3: '\\subsubsection',
		4: '\\paragraph',
		5: '\\subparagraph',
		6: '\\subparagraph'
	};

	return content.replace(/^(#{1,6})\s+(.+)$/gm, (_, hashes, text) => {
		const level = hashes.length;
		const command = headingMap[level];
		return `${command}{${text.trim()}}`;
	});
}

function processBlockquotes(content: string): string {
	const lines = content.split('\n');
	const result: string[] = [];
	let inQuote = false;
	let quoteContent: string[] = [];

	for (const line of lines) {
		const quoteMatch = line.match(/^>\s?(.*)$/);

		if (quoteMatch) {
			if (!inQuote) {
				inQuote = true;
				quoteContent = [];
			}
			quoteContent.push(quoteMatch[1]);
		} else {
			if (inQuote) {
				result.push('\\begin{quote}');
				result.push(quoteContent.join('\n'));
				result.push('\\end{quote}');
				inQuote = false;
				quoteContent = [];
			}
			result.push(line);
		}
	}

	if (inQuote) {
		result.push('\\begin{quote}');
		result.push(quoteContent.join('\n'));
		result.push('\\end{quote}');
	}

	return result.join('\n');
}

function processHorizontalRules(content: string): string {
	return content.replace(/^(---+|\*\*\*+|___+)$/gm, '\\hrulefill\n');
}

function processLists(content: string): string {
	const lines = content.split('\n');
	const result: string[] = [];
	const listStack: { type: 'itemize' | 'enumerate'; indent: number }[] = [];

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];

		// Check for unordered list item
		const ulMatch = line.match(/^(\s*)([-*+])\s+(.*)$/);
		// Check for ordered list item
		const olMatch = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
		// Check for task list item
		const taskMatch = line.match(/^(\s*)([-*+])\s+\[([ xX])\]\s+(.*)$/);

		if (taskMatch) {
			const indent = taskMatch[1].length;
			const checked = taskMatch[3].toLowerCase() === 'x';
			const text = taskMatch[4];
			const checkbox = checked ? '\u2611' : '\u2610';

			handleListItem(result, listStack, 'itemize', indent);
			result.push(`\\item ${checkbox} ${text}`);
		} else if (ulMatch) {
			const indent = ulMatch[1].length;
			const text = ulMatch[3];

			handleListItem(result, listStack, 'itemize', indent);
			result.push(`\\item ${text}`);
		} else if (olMatch) {
			const indent = olMatch[1].length;
			const text = olMatch[3];

			handleListItem(result, listStack, 'enumerate', indent);
			result.push(`\\item ${text}`);
		} else {
			// Not a list item - close all open lists
			while (listStack.length > 0) {
				const list = listStack.pop()!;
				result.push(`\\end{${list.type}}`);
			}
			result.push(line);
		}
	}

	// Close any remaining lists
	while (listStack.length > 0) {
		const list = listStack.pop()!;
		result.push(`\\end{${list.type}}`);
	}

	return result.join('\n');
}

function handleListItem(
	result: string[],
	listStack: { type: 'itemize' | 'enumerate'; indent: number }[],
	listType: 'itemize' | 'enumerate',
	indent: number
): void {
	if (listStack.length === 0) {
		listStack.push({ type: listType, indent });
		result.push(`\\begin{${listType}}`);
		return;
	}

	const current = listStack[listStack.length - 1];

	if (indent > current.indent) {
		// Nested list
		listStack.push({ type: listType, indent });
		result.push(`\\begin{${listType}}`);
	} else if (indent < current.indent) {
		// Close nested lists
		while (listStack.length > 0 && listStack[listStack.length - 1].indent > indent) {
			const list = listStack.pop()!;
			result.push(`\\end{${list.type}}`);
		}
		// Check if we need a new list type
		if (listStack.length === 0 || listStack[listStack.length - 1].type !== listType) {
			if (listStack.length > 0) {
				const list = listStack.pop()!;
				result.push(`\\end{${list.type}}`);
			}
			listStack.push({ type: listType, indent });
			result.push(`\\begin{${listType}}`);
		}
	} else if (current.type !== listType) {
		// Same indent but different list type
		const list = listStack.pop()!;
		result.push(`\\end{${list.type}}`);
		listStack.push({ type: listType, indent });
		result.push(`\\begin{${listType}}`);
	}
}

function processTables(content: string): string {
	const lines = content.split('\n');
	const result: string[] = [];
	let inTable = false;
	let tableLines: string[] = [];

	for (const line of lines) {
		const trimmed = line.trim();
		const isTableLine = trimmed.startsWith('|') && trimmed.endsWith('|');
		// Separator line: |---|---|---| or |:---|:---:|---:| etc.
		const isSeparator = /^\|(\s*:?-+:?\s*\|)+$/.test(trimmed);

		if (isSeparator) {
			// Skip separator line entirely
			continue;
		} else if (isTableLine) {
			if (!inTable) {
				inTable = true;
				tableLines = [];
			}
			tableLines.push(line);
		} else {
			if (inTable) {
				result.push(convertTable(tableLines));
				inTable = false;
				tableLines = [];
			}
			result.push(line);
		}
	}

	if (inTable) {
		result.push(convertTable(tableLines));
	}

	return result.join('\n');
}

function convertTable(lines: string[]): string {
	if (lines.length === 0) return '';

	const rows = lines.map(line => {
		return line
			.trim()
			.slice(1, -1) // Remove leading/trailing |
			.split('|')
			.map(cell => cell.trim());
	});

	const colCount = rows[0].length;
	const colSpec = Array(colCount).fill('l').join('|');

	const result: string[] = [];
	result.push(`\\begin{tabular}{|${colSpec}|}`);
	result.push('\\hline');

	for (let i = 0; i < rows.length; i++) {
		const row = rows[i];
		result.push(row.join(' & ') + ' \\\\');
		result.push('\\hline');
	}

	result.push('\\end{tabular}');

	return result.join('\n');
}

function processFootnotes(content: string): string {
	// Collect footnote definitions
	const footnotes: { [key: string]: string } = {};
	let result = content.replace(/^\[\^(\w+)\]:\s*(.+)$/gm, (_, id, text) => {
		footnotes[id] = text;
		return '';
	});

	// Replace footnote references with \footnote{}
	result = result.replace(/\[\^(\w+)\]/g, (_, id) => {
		const text = footnotes[id];
		if (text) {
			return `\\footnote{${text}}`;
		}
		return '';
	});

	return result;
}

function processImages(content: string): string {
	return content.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, path) => {
		return `\\includegraphics{${path}}`;
	});
}

function processLinks(content: string): string {
	return content.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
		return `\\href{${url}}{${text}}`;
	});
}

function processFormatting(content: string): string {
	let result = content;

	// Bold: **text** or __text__
	result = result.replace(/\*\*([^*]+)\*\*/g, '\\textbf{$1}');
	result = result.replace(/__([^_]+)__/g, '\\textbf{$1}');

	// Italic: *text* or _text_ (but not inside words)
	result = result.replace(/(?<![\\*])\*([^*]+)\*(?!\*)/g, '\\emph{$1}');
	result = result.replace(/(?<![\\_])_([^_]+)_(?!_)/g, '\\emph{$1}');

	// Strikethrough: ~~text~~
	result = result.replace(/~~([^~]+)~~/g, '\\sout{$1}');

	// Highlight: ==text==
	result = result.replace(/==([^=]+)==/g, '\\hl{$1}');

	return result;
}

function processInlineCode(content: string): string {
	return content.replace(/`([^`]+)`/g, '\\texttt{$1}');
}

export function generateLatexDocument(
	template: string,
	content: string,
	frontmatter: FrontmatterData
): string {
	const parts: string[] = [template];

	// Add frontmatter commands if present
	if (frontmatter.title) {
		parts.push(`\\title{${frontmatter.title}}`);
	}
	if (frontmatter.author) {
		parts.push(`\\author{${frontmatter.author}}`);
	}
	if (frontmatter.date) {
		parts.push(`\\date{${frontmatter.date}}`);
	}

	// Add maketitle if any frontmatter was present
	if (frontmatter.title || frontmatter.author || frontmatter.date) {
		parts.push('\\maketitle');
	}

	parts.push('');
	parts.push(content);
	parts.push('');
	parts.push('\\end{document}');

	return parts.join('\n');
}
