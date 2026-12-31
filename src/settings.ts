import { App, PluginSettingTab, Setting } from 'obsidian';
import GrammalecteObsidianPlugin from './main';

/** The settings this plugin saves. */
export interface GrammalecteObsidianPluginSettings {
	/** An example text setting. */
	grammalectePath: string;
	pythonExe:string;
	delay:number;
	extraArgs:string;
	dictScope: "local" | "global";
	globalDictPath:string;
	syncObsDict:boolean;
}

/** The value of each setting until the user changes it. */
export const DEFAULT_SETTINGS: GrammalecteObsidianPluginSettings = {
	grammalectePath: '~/',
	pythonExe: "python3",
	delay:1500, //in ms
	extraArgs:"",
	dictScope:"local",
	globalDictPath:"",
	syncObsDict:false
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
			.setName('Grammalecte path')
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
			.setDesc("Your custom args for grammalecte-cli.py.")
			.addTextArea((text) =>
				text
					.setPlaceholder("--context\n--personal_dict\n/home/user/Documents/dictionary.json")
					.setValue(this.plugin.settings.extraArgs)
					.onChange(async (value) => {
						this.plugin.settings.extraArgs = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Dictionary scope')
			.setDesc("Local or global dictionary.")
			.addDropdown((text) => 
				text
					.addOption("local","Dictionnaire Local (ce vault uniquement).")
					.addOption("global","Dictionnaire Global (tous vos vaults).")
					.setValue(this.plugin.settings.dictScope)
					.onChange(async (value) => {
						if (value === "local" || value === "global") {
							this.plugin.settings.dictScope = value;
						}
						await this.plugin.saveSettings();
						this.display();

					})
			);

			if (this.plugin.settings.dictScope === "global") {
				new Setting(containerEl)
					.setName('Global dictionary path')
					.setDesc("The path to you global dictionary .json file.")
					.addTextArea((text) =>
						text
							.setPlaceholder("/home/user/Documents/dictionary.json")
							.setValue(this.plugin.settings.globalDictPath)
							.onChange(async (value) => {
								this.plugin.settings.globalDictPath = value;
								await this.plugin.saveSettings();
							}),
				);
			}
			new Setting(containerEl)
				.setName('Syncronise dictionary ?')
				.setDesc("Sync global obsidian dictionary as well ?")
				.addToggle((text) =>
					text
						.setValue(this.plugin.settings.syncObsDict)
						.onChange(async (value) => {
							this.plugin.settings.syncObsDict = value;
							await this.plugin.saveSettings();
						}),
			);
			
	}

}
