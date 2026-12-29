import { App, PluginSettingTab, Setting } from 'obsidian';
import GrammalecteObsidianPlugin from './main';

/** The settings this plugin saves. */
export interface GrammalecteObsidianPluginSettings {
	/** An example text setting. */
	grammalectePath: string;
	pythonExe:string;
	delay:number;
	extraArgs:string[];
}

/** The value of each setting until the user changes it. */
export const DEFAULT_SETTINGS: GrammalecteObsidianPluginSettings = {
	grammalectePath: '~/',
	pythonExe: "python3",
	delay:1500, //in ms
	extraArgs:[]
};

/** The plugin's tab in the Obsidian settings window. */
export class GrammalecteObsidianSettingsTab extends PluginSettingTab {
	plugin: GrammalecteObsidianPlugin;

	constructor(app: App, plugin: GrammalecteObsidianPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	/** Builds the tab's content each time the user opens it. */
	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('Grammalecte Path')
			.setDesc("The path to the grammalecte-cli.py file.")
			.addText((text) =>
				text
					.setPlaceholder('/some/path/to/grammalecte')
					.setValue(this.plugin.settings.grammalectePath)
					.onChange(async (value) => {
						this.plugin.settings.grammalectePath = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Python interpreter / command')
			.setDesc("Path or command to run python3")
			.addText((text) =>
				text
					.setPlaceholder('python3')
					.setValue(this.plugin.settings.pythonExe)
					.onChange(async (value) => {
						this.plugin.settings.pythonExe = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Delay')
			.setDesc("Spell cheking delay (in ms)")
			.addText((text) =>
				text
					.setPlaceholder('1500')
					.setValue(String(this.plugin.settings.delay))
					.onChange(async (value) => {
						this.plugin.settings.delay = parseInt(value);
						await this.plugin.saveSettings();
					}),
			);
		
		new Setting(containerEl)
			.setName('Extra args')
			.setDesc("Your custom args for grammalecte-cli.py. One per line.")
			.addTextArea((text) =>
				text
					.setPlaceholder("--context\n--personal_dict\n/home/user/Documents/dictionary.json")
					.setValue(this.plugin.settings.extraArgs.join("\n"))
					.onChange(async (value) => {
						this.plugin.settings.extraArgs = value.split("\n");
						await this.plugin.saveSettings();
					}),
			);
	}
}
