import { App, Modal, Setting } from 'obsidian';

export interface TemplateOption {
	path: string;
	name: string;
}

export class TemplatePickerModal extends Modal {
	private templates: TemplateOption[];
	private defaultIndex: number;
	private onSelect: (template: TemplateOption | null) => void;
	private selectedIndex: number;

	constructor(
		app: App,
		templates: TemplateOption[],
		defaultIndex: number,
		onSelect: (template: TemplateOption | null) => void
	) {
		super(app);
		this.templates = templates;
		this.defaultIndex = defaultIndex;
		this.onSelect = onSelect;
		this.selectedIndex = defaultIndex >= 0 ? defaultIndex : 0;
	}

	onOpen(): void {
		const { contentEl } = this;

		contentEl.createEl('h2', { text: 'Select Template' });
		contentEl.createEl('p', {
			text: 'Choose a template for the PDF export:',
			cls: 'texport-modal-desc'
		});

		new Setting(contentEl)
			.setName('Template')
			.addDropdown(dropdown => {
				for (let i = 0; i < this.templates.length; i++) {
					const template = this.templates[i];
					const label = i === this.defaultIndex
						? `${template.name} (default)`
						: template.name;
					dropdown.addOption(i.toString(), label);
				}

				dropdown.setValue(this.selectedIndex.toString());
				dropdown.onChange(value => {
					this.selectedIndex = parseInt(value, 10);
				});
			});

		new Setting(contentEl)
			.addButton(button => {
				button
					.setButtonText('Cancel')
					.onClick(() => {
						this.onSelect(null);
						this.close();
					});
			})
			.addButton(button => {
				button
					.setButtonText('Export')
					.setCta()
					.onClick(() => {
						this.onSelect(this.templates[this.selectedIndex]);
						this.close();
					});
			});
	}

	onClose(): void {
		const { contentEl } = this;
		contentEl.empty();
	}
}

export class ErrorLogModal extends Modal {
	private errorSummary: string;
	private fullLog: string;

	constructor(app: App, errorSummary: string, fullLog: string) {
		super(app);
		this.errorSummary = errorSummary;
		this.fullLog = fullLog;
	}

	onOpen(): void {
		const { contentEl } = this;

		contentEl.createEl('h2', { text: 'LaTeX Compilation Error' });

		contentEl.createEl('h3', { text: 'Error Summary' });
		contentEl.createEl('pre', {
			text: this.errorSummary,
			cls: 'texport-error-summary'
		});

		contentEl.createEl('h3', { text: 'Full Log' });
		const logContainer = contentEl.createEl('pre', {
			cls: 'texport-full-log'
		});
		logContainer.style.maxHeight = '300px';
		logContainer.style.overflow = 'auto';
		logContainer.style.fontSize = '12px';
		logContainer.style.whiteSpace = 'pre-wrap';
		logContainer.setText(this.fullLog);

		new Setting(contentEl)
			.addButton(button => {
				button
					.setButtonText('Close')
					.setCta()
					.onClick(() => {
						this.close();
					});
			});
	}

	onClose(): void {
		const { contentEl } = this;
		contentEl.empty();
	}
}
