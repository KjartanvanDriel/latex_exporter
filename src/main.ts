import { App, Notice, Plugin, TFile } from 'obsidian';
import { TeXportSettings, TeXportSettingTab, DEFAULT_SETTINGS } from './settings';
import { TemplatePickerModal, TemplateOption, ErrorLogModal } from './modal';
import { convertMarkdownToLatex, generateLatexDocument } from './converter';
import {
	checkPdflatexInstalled,
	getPdflatexInstallInstructions,
	compileToPdf,
	readTemplateFile
} from './compiler';
import { DEFAULT_TEMPLATE } from './default-template';
import * as path from 'path';

export default class TeXportPlugin extends Plugin {
	settings: TeXportSettings = DEFAULT_SETTINGS;

	async onload(): Promise<void> {
		await this.loadSettings();

		// Register the export command
		this.addCommand({
			id: 'export-to-pdf',
			name: 'Export to PDF',
			callback: () => this.exportToPdf()
		});

		// Add settings tab
		this.addSettingTab(new TeXportSettingTab(this.app, this));
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	private async exportToPdf(): Promise<void> {
		// Check if a file is open
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			new Notice('No file open to export');
			return;
		}

		if (activeFile.extension !== 'md') {
			new Notice('Active file is not a markdown file');
			return;
		}

		// Check if pdflatex is installed
		const hasPdflatex = await checkPdflatexInstalled();
		if (!hasPdflatex) {
			new Notice(getPdflatexInstallInstructions(), 10000);
			return;
		}

		// Get template
		let template: string;

		if (this.settings.templatePaths.length === 0) {
			// Use default template
			template = DEFAULT_TEMPLATE;
		} else if (this.settings.templatePaths.length === 1) {
			// Only one template, use it directly
			const templateContent = await readTemplateFile(this.settings.templatePaths[0]);
			if (!templateContent) {
				new Notice(`Could not read template file: ${this.settings.templatePaths[0]}`);
				return;
			}
			template = templateContent;
		} else {
			// Multiple templates, show picker
			const selectedTemplate = await this.showTemplatePicker();
			if (!selectedTemplate) {
				return; // User cancelled
			}

			const templateContent = await readTemplateFile(selectedTemplate.path);
			if (!templateContent) {
				new Notice(`Could not read template file: ${selectedTemplate.path}`);
				return;
			}
			template = templateContent;
		}

		// Read the markdown content
		const markdown = await this.app.vault.read(activeFile);

		// Convert markdown to LaTeX
		const { latex, frontmatter } = convertMarkdownToLatex(markdown);

		// Generate full document
		const fullDocument = generateLatexDocument(template, latex, frontmatter);

		// Get output directory and base name
		const vaultPath = (this.app.vault.adapter as any).basePath;
		const filePath = activeFile.path;
		const outputDir = path.join(vaultPath, path.dirname(filePath));
		const baseName = path.basename(filePath, '.md');

		// Show progress notice
		const progressNotice = new Notice('Compiling PDF...', 0);

		// Compile to PDF
		const result = await compileToPdf(fullDocument, outputDir, baseName);

		progressNotice.hide();

		if (result.success) {
			new Notice(`PDF exported successfully: ${baseName}.pdf`);
		} else {
			const notice = new Notice('LaTeX compilation failed. Click to view log.', 10000);

			// Make the notice clickable
			notice.noticeEl.style.cursor = 'pointer';
			notice.noticeEl.addEventListener('click', () => {
				notice.hide();
				new ErrorLogModal(
					this.app,
					result.errorSummary || 'Unknown error',
					result.fullLog || ''
				).open();
			});
		}
	}

	private async showTemplatePicker(): Promise<TemplateOption | null> {
		return new Promise((resolve) => {
			const templates: TemplateOption[] = this.settings.templatePaths.map(p => ({
				path: p,
				name: this.getTemplateName(p)
			}));

			const modal = new TemplatePickerModal(
				this.app,
				templates,
				this.settings.defaultTemplateIndex,
				(selected) => {
					resolve(selected);
				}
			);

			modal.open();
		});
	}

	private getTemplateName(templatePath: string): string {
		const parts = templatePath.split('/');
		const filename = parts[parts.length - 1];
		return filename.replace(/\.tex$/, '');
	}
}
