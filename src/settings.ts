import { App, PluginSettingTab, Setting } from 'obsidian';
import type TeXportPlugin from './main';

export interface TeXportSettings {
	templatePaths: string[];
	defaultTemplateIndex: number;
}

export const DEFAULT_SETTINGS: TeXportSettings = {
	templatePaths: [],
	defaultTemplateIndex: -1
};

export class TeXportSettingTab extends PluginSettingTab {
	plugin: TeXportPlugin;

	constructor(app: App, plugin: TeXportPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'TeXport Settings' });

		// Template paths section
		containerEl.createEl('h3', { text: 'Templates' });
		containerEl.createEl('p', {
			text: 'Register LaTeX template files to use as preambles. Templates should contain everything up to and including \\begin{document}.',
			cls: 'setting-item-description'
		});

		// List existing templates
		const templateList = containerEl.createDiv({ cls: 'texport-template-list' });
		this.renderTemplateList(templateList);

		// Add new template button
		new Setting(containerEl)
			.setName('Add template')
			.setDesc('Register a new template file path')
			.addButton(button => {
				button
					.setButtonText('Add Template')
					.setCta()
					.onClick(async () => {
						// Prompt for file path
						const path = await this.promptForPath();
						if (path) {
							this.plugin.settings.templatePaths.push(path);
							if (this.plugin.settings.templatePaths.length === 1) {
								this.plugin.settings.defaultTemplateIndex = 0;
							}
							await this.plugin.saveSettings();
							this.display();
						}
					});
			});
	}

	private renderTemplateList(container: HTMLElement): void {
		container.empty();

		if (this.plugin.settings.templatePaths.length === 0) {
			container.createEl('p', {
				text: 'No templates registered. The default built-in template will be used.',
				cls: 'texport-no-templates'
			});
			return;
		}

		for (let i = 0; i < this.plugin.settings.templatePaths.length; i++) {
			const path = this.plugin.settings.templatePaths[i];
			const isDefault = i === this.plugin.settings.defaultTemplateIndex;

			new Setting(container)
				.setName(this.getTemplateName(path))
				.setDesc(path)
				.addToggle(toggle => {
					toggle
						.setTooltip('Set as default template')
						.setValue(isDefault)
						.onChange(async (value) => {
							if (value) {
								this.plugin.settings.defaultTemplateIndex = i;
								await this.plugin.saveSettings();
								this.display();
							}
						});
				})
				.addButton(button => {
					button
						.setIcon('trash')
						.setTooltip('Remove template')
						.onClick(async () => {
							this.plugin.settings.templatePaths.splice(i, 1);
							if (this.plugin.settings.defaultTemplateIndex >= this.plugin.settings.templatePaths.length) {
								this.plugin.settings.defaultTemplateIndex = this.plugin.settings.templatePaths.length - 1;
							}
							await this.plugin.saveSettings();
							this.display();
						});
				});
		}
	}

	private getTemplateName(path: string): string {
		const parts = path.split('/');
		const filename = parts[parts.length - 1];
		return filename.replace(/\.tex$/, '');
	}

	private async promptForPath(): Promise<string | null> {
		return new Promise((resolve) => {
			const modal = new PathInputModal(this.app, (path) => {
				resolve(path);
			});
			modal.open();
		});
	}
}

import { Modal, TextComponent } from 'obsidian';

class PathInputModal extends Modal {
	private onSubmit: (path: string | null) => void;
	private inputEl: TextComponent | null = null;

	constructor(app: App, onSubmit: (path: string | null) => void) {
		super(app);
		this.onSubmit = onSubmit;
	}

	onOpen(): void {
		const { contentEl } = this;

		contentEl.createEl('h3', { text: 'Add Template' });

		new Setting(contentEl)
			.setName('Template path')
			.setDesc('Enter the full path to your LaTeX template file')
			.addText(text => {
				this.inputEl = text;
				text.setPlaceholder('/path/to/template.tex');
				text.inputEl.addEventListener('keydown', (e) => {
					if (e.key === 'Enter') {
						this.submit();
					}
				});
			});

		new Setting(contentEl)
			.addButton(button => {
				button
					.setButtonText('Cancel')
					.onClick(() => {
						this.onSubmit(null);
						this.close();
					});
			})
			.addButton(button => {
				button
					.setButtonText('Add')
					.setCta()
					.onClick(() => {
						this.submit();
					});
			});
	}

	private submit(): void {
		const value = this.inputEl?.getValue().trim();
		this.onSubmit(value || null);
		this.close();
	}

	onClose(): void {
		const { contentEl } = this;
		contentEl.empty();
	}
}
