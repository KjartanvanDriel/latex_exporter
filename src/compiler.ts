import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';

const execAsync = promisify(exec);
const fsWriteFile = promisify(fs.writeFile);
const fsUnlink = promisify(fs.unlink);
const fsExists = promisify(fs.exists);
const fsReadFile = promisify(fs.readFile);

export interface CompilationResult {
	success: boolean;
	pdfPath?: string;
	errorSummary?: string;
	fullLog?: string;
}

// Common pdflatex paths by platform
const PDFLATEX_PATHS: { [platform: string]: string[] } = {
	darwin: [
		'/Library/TeX/texbin/pdflatex',
		'/usr/local/texlive/2024/bin/universal-darwin/pdflatex',
		'/usr/local/texlive/2023/bin/universal-darwin/pdflatex',
		'/usr/local/texlive/2025/bin/universal-darwin/pdflatex',
		'/opt/homebrew/bin/pdflatex',
		'/usr/local/bin/pdflatex',
	],
	linux: [
		'/usr/bin/pdflatex',
		'/usr/local/bin/pdflatex',
	],
	win32: [
		'C:\\Program Files\\MiKTeX\\miktex\\bin\\x64\\pdflatex.exe',
		'C:\\texlive\\2024\\bin\\windows\\pdflatex.exe',
		'C:\\texlive\\2023\\bin\\windows\\pdflatex.exe',
	]
};

let cachedPdflatexPath: string | null = null;

export async function findPdflatex(): Promise<string | null> {
	if (cachedPdflatexPath) {
		return cachedPdflatexPath;
	}

	const platform = process.platform;
	const paths = PDFLATEX_PATHS[platform] || [];

	// Check known paths first
	for (const p of paths) {
		if (fs.existsSync(p)) {
			cachedPdflatexPath = p;
			return p;
		}
	}

	// Try which/where as fallback
	try {
		const cmd = platform === 'win32' ? 'where pdflatex' : 'which pdflatex';
		const { stdout } = await execAsync(cmd);
		const foundPath = stdout.trim().split('\n')[0];
		if (foundPath && fs.existsSync(foundPath)) {
			cachedPdflatexPath = foundPath;
			return foundPath;
		}
	} catch {
		// Ignore
	}

	return null;
}

export async function checkPdflatexInstalled(): Promise<boolean> {
	const pdflatexPath = await findPdflatex();
	return pdflatexPath !== null;
}

export function getPdflatexInstallInstructions(): string {
	const platform = process.platform;

	if (platform === 'darwin') {
		return `pdflatex not found. Please install a TeX distribution:

macOS:
  - Install MacTeX: https://www.tug.org/mactex/
  - Or via Homebrew: brew install --cask mactex

After installation, restart Obsidian.`;
	} else if (platform === 'win32') {
		return `pdflatex not found. Please install a TeX distribution:

Windows:
  - Install MiKTeX: https://miktex.org/download
  - Or TeX Live: https://www.tug.org/texlive/

After installation, restart Obsidian.`;
	} else {
		return `pdflatex not found. Please install a TeX distribution:

Linux:
  - Ubuntu/Debian: sudo apt install texlive-full
  - Fedora: sudo dnf install texlive-scheme-full
  - Arch: sudo pacman -S texlive-most

After installation, restart Obsidian.`;
	}
}

export async function compileToPdf(
	latexContent: string,
	outputDir: string,
	baseName: string
): Promise<CompilationResult> {
	const texPath = path.join(outputDir, `${baseName}.tex`);
	const pdfPath = path.join(outputDir, `${baseName}.pdf`);

	// Find pdflatex
	const pdflatexPath = await findPdflatex();
	if (!pdflatexPath) {
		return {
			success: false,
			errorSummary: 'pdflatex not found',
			fullLog: getPdflatexInstallInstructions()
		};
	}

	// Get the directory containing pdflatex for PATH
	const texBinDir = path.dirname(pdflatexPath);

	try {
		// Write the .tex file
		await fsWriteFile(texPath, latexContent, 'utf-8');

		// Run pdflatex until stable (max 3 times)
		let lastLog = '';
		let needsRerun = true;
		let runCount = 0;
		const maxRuns = 3;

		while (needsRerun && runCount < maxRuns) {
			runCount++;

			try {
				const { stdout, stderr } = await execAsync(
					`"${pdflatexPath}" -shell-escape -interaction=nonstopmode -output-directory="${outputDir}" "${texPath}"`,
					{
						cwd: outputDir,
						timeout: 60000, // 60 second timeout
						env: {
							...process.env,
							PATH: `${texBinDir}:${process.env.PATH || ''}`
						}
					}
				);
				lastLog = stdout + '\n' + stderr;

				// Check if rerun is needed
				needsRerun = lastLog.includes('Rerun') ||
					lastLog.includes('Please rerun LaTeX') ||
					lastLog.includes('Label(s) may have changed');

			} catch (error: unknown) {
				const execError = error as { stdout?: string; stderr?: string; message?: string };
				lastLog = (execError.stdout || '') + '\n' + (execError.stderr || '');

				// pdflatex returns non-zero even with warnings
				// Check if PDF was created anyway
				if (await fsExists(pdfPath)) {
					needsRerun = lastLog.includes('Rerun');
				} else {
					// Real error - no PDF created
					const errorSummary = parseLatexErrors(lastLog);
					await cleanupAuxFiles(outputDir, baseName, true);
					return {
						success: false,
						errorSummary,
						fullLog: lastLog
					};
				}
			}
		}

		// Check if PDF was created
		if (await fsExists(pdfPath)) {
			// Clean up auxiliary files (including .tex)
			await cleanupAuxFiles(outputDir, baseName, true);

			return {
				success: true,
				pdfPath
			};
		} else {
			const errorSummary = parseLatexErrors(lastLog);
			await cleanupAuxFiles(outputDir, baseName, true);
			return {
				success: false,
				errorSummary: errorSummary || 'PDF was not generated. Check the log for details.',
				fullLog: lastLog
			};
		}

	} catch (error: unknown) {
		const err = error as Error;
		await cleanupAuxFiles(outputDir, baseName, true);
		return {
			success: false,
			errorSummary: `Unexpected error: ${err.message}`,
			fullLog: err.stack || err.message
		};
	}
}

function parseLatexErrors(log: string): string {
	const errors: string[] = [];

	// Look for error lines
	const errorRegex = /^!(.*?)$/gm;
	let match;

	while ((match = errorRegex.exec(log)) !== null) {
		errors.push(match[1].trim());
	}

	// Look for lines with "Error:" or "error:"
	const errorLineRegex = /^.*(?:Error|error):.*$/gm;
	while ((match = errorLineRegex.exec(log)) !== null) {
		if (!errors.includes(match[0].trim())) {
			errors.push(match[0].trim());
		}
	}

	// Look for "l.XXX" line number indicators
	const lineNumRegex = /^l\.(\d+)\s+(.*)$/gm;
	while ((match = lineNumRegex.exec(log)) !== null) {
		errors.push(`Line ${match[1]}: ${match[2].trim()}`);
	}

	if (errors.length === 0) {
		// Look for "Fatal error" or "Emergency stop"
		if (log.includes('Fatal error')) {
			errors.push('Fatal error occurred during compilation');
		}
		if (log.includes('Emergency stop')) {
			errors.push('Emergency stop - compilation aborted');
		}
	}

	return errors.length > 0
		? errors.slice(0, 10).join('\n')
		: 'Unknown error. See full log for details.';
}

async function cleanupAuxFiles(dir: string, baseName: string, includeTex: boolean): Promise<void> {
	const extensions = ['.aux', '.log', '.out', '.toc', '.lof', '.lot', '.fls', '.fdb_latexmk', '.synctex.gz'];

	if (includeTex) {
		extensions.push('.tex');
	}

	// Also clean up minted cache
	const mintedDir = path.join(dir, '_minted-' + baseName);

	for (const ext of extensions) {
		const filePath = path.join(dir, baseName + ext);
		try {
			if (await fsExists(filePath)) {
				await fsUnlink(filePath);
			}
		} catch {
			// Ignore cleanup errors
		}
	}

	// Try to remove minted directory
	try {
		const { rmdir, readdir } = fs.promises;
		if (await fsExists(mintedDir)) {
			const files = await readdir(mintedDir);
			for (const file of files) {
				await fsUnlink(path.join(mintedDir, file));
			}
			await rmdir(mintedDir);
		}
	} catch {
		// Ignore cleanup errors
	}
}

export async function readTemplateFile(templatePath: string): Promise<string | null> {
	try {
		const content = await fsReadFile(templatePath, 'utf-8');
		return content;
	} catch {
		return null;
	}
}
