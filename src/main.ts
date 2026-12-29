import {
	Editor,
	MarkdownView,
	MarkdownFileInfo,
	Modal,
	Notice,
	Plugin,
	Workspace,
	renderMatches,
} from 'obsidian';
import {
	DEFAULT_SETTINGS,
	GrammalecteObsidianPluginSettings,
	GrammalecteObsidianSettingsTab,
} from './settings';

import { spawn } from 'child_process';
import path from 'path';

import {linter, Diagnostic} from "@codemirror/lint";

import {mkdtemp, writeFile,rm} from "fs/promises";
import {tmpdir} from 'os';

// Remember to rename these classes and interfaces!

/**
 * The plugin's entry point. Obsidian creates one instance of this class
 * when the plugin is enabled and calls {@link GrammalecteObsidianPlugin.onload}.
 */
export default class GrammalecteObsidianPlugin extends Plugin {
	/** The current settings, loaded in {@link GrammalecteObsidianPlugin.onload}. */
	settings!: GrammalecteObsidianPluginSettings;

	/**
	 * Called when the plugin is enabled. Register commands, views and
	 * event handlers here, so Obsidian can remove them when the plugin
	 * is disabled.
	 */
	parseDiagnostics(grammalecte_json_out_raw:string, full_text:string) {
		/*
		This functions takes the string outputed by grammalecte-cli.py --json ...
		and parses it into diagnostics
		*/

		var parsed_output = JSON.parse(grammalecte_json_out_raw);
		const splitted_output = full_text.split("\n");
		const cum_sum = [0]; // cum_sum[i] = number of caracters of all lines < i
		var offset = 0;

		for (const line of splitted_output){
			offset = offset +line.length+1;
			cum_sum.push(offset);// +1 for the removed "\n"
		}

		//console.log(parsed_output);

		let diagnostics: Diagnostic[] = [];


		for (const d of parsed_output.data){
			//console.log("Erreurs de grammaire:");
			for (const gram_err of d.lGrammarErrors){
				//console.log(`Start: ${gram_err.nStart}`);
				//console.log(`End: ${gram_err.nEnd}`);
				//console.log(`Message: ${gram_err.sMessage}`);
				//console.log(`Suggestion: ${gram_err.aSuggestions}`);

				const abs_start = gram_err.nStart+cum_sum[d.iParagraph-1]; // grammalecte is Fortran array index
				const abs_end =gram_err.nEnd+ cum_sum[d.iParagraph-1]; // grammalecte is Fortran array index

				//console.log(`Abs start and end: ${abs_start}\t${abs_end}`);

				var sugg_arr:string[] = gram_err.aSuggestions ?? [];

				diagnostics.push({
					from: abs_start,
					to: abs_end,
					severity: "warning",
					message: gram_err.sMessage ,
					markClass:"grammalecte-lint-mark",
					actions:sugg_arr.map(item => ({ name:item, apply(view, from, to) { view.dispatch({changes: {from, to, insert:item}}) } })), // dict en compréhension
					renderMessage(view) { 
						var div = view.dom.ownerDocument.createElement("div");
						div.textContent = gram_err.sMessage;
						div.classList.add("grammalecte-lint-message");
						return div;
					}
				})
			}

			//console.log("Erreurs d'orthographe:");
			for (const spell_err of d.lSpellingErrors){
				//console.log(`Start: ${spell_err.nStart}`);
				//console.log(`End: ${spell_err.nEnd}`);
				//console.log(`Suggestion: ${spell_err.aSuggestions}`);

				const abs_start = spell_err.nStart+cum_sum[d.iParagraph-1]; // grammalecte is Fortran array index
				const abs_end =spell_err.nEnd+ cum_sum[d.iParagraph-1]; // grammalecte is Fortran array index

				//console.log(`Abs start and end: ${abs_start}\t${abs_end}`);

				const spell_message = "Mot inconnu.";
								
				var sugg_arr:string[] = spell_err.aSuggestions ?? [];


				diagnostics.push({
					from: abs_start,
					to: abs_end,
					severity: "error",
					message: spell_message ,
					markClass:"grammalecte-lint-mark",
					actions:sugg_arr.map(item => ({ name:item, apply(view, from, to) { view.dispatch({changes: {from, to, insert:item}}) } })), // dict en compréhension

					renderMessage(view) { 
						var div = view.dom.ownerDocument.createElement("div");
						div.textContent = spell_message;
						div.classList.add("grammalecte-lint-message");
						return div;
					}
				})
			}
		}

		//console.log(diagnostics);
		return diagnostics;
	}

	async checkGrammar(full_text:string){
		const tmp_dir = await mkdtemp(path.join(tmpdir(),"grammalecte-"));
		const tmp_file = path.join(tmp_dir,"note_tmp.md");
		try {
			await writeFile(tmp_file,full_text,'utf8');

			//console.log(`Texte de la note: ${full_text}`);

			const grammalecte_dir = this.settings.grammalectePath;
			var grammalecte_out = "";

			const diagnosticPromise = new Promise<Diagnostic[]>((resolve,reject) => {
				const grammalecte = spawn(this.settings.pythonExe, [path.join(grammalecte_dir,'grammalecte-cli.py'), '--file',tmp_file,'--json','--with_spell_sugg',...this.settings.extraArgs]);     
				
				grammalecte.stdout.on('data', (data) => {
					grammalecte_out += data;
				});

				grammalecte.stderr.on('data', (data) => {
					console.error(`stderr: ${data}`);
					new Notice(`Error:\n${data}`);
				});
			
				grammalecte.on('close', (code) => {
					if (code !=0){
						console.error("Grammalecte-Obsidian: Exited with non 0 code");
						new Notice("Grammalecte-Obsidian: Exited with non 0 code");
						reject(Error("Grammalecte-Obsidian: Exited with non 0 code"));
						return;
					}

					try {
						const diagnostics = this.parseDiagnostics(grammalecte_out,full_text);
						resolve(diagnostics);
					} catch (error) {
						reject(error);
					}

				});

			});

			return await diagnosticPromise;
		} finally {
			await rm(tmp_dir, { recursive: true, force: true });
		}

	}
	async onload() {
		await this.loadSettings();

    	this.addCommand({
			id: 'check-grammar',
			name: 'Check grammar',
			editorCallback: async (editor: Editor) => {
			},
        });

		const grammalecteLinter = linter(async view => {
			const diagnostics = await this.checkGrammar(view.state.doc.toString());
			return diagnostics;},
			{delay: this.settings.delay}
			);
		this.registerEditorExtension(grammalecteLinter);


		// This adds a complex command that can check whether the current state of the app allows execution of the command
		this.addCommand({
			id: 'open-modal-complex',
			name: 'Open modal (complex)',
			checkCallback: (checking: boolean) => {
				// Conditions to check
				const markdownView =
					this.app.workspace.getActiveViewOfType(MarkdownView);
				if (markdownView) {
					// If checking is true, we're simply "checking" if the command can be run.
					// If checking is false, then we want to actually perform the operation.
					if (!checking) {
						new SampleModal(this.app).open();
					}

					// This command will only show up in Command Palette when the check function returns true
					return true;
				}
				return false;
			},
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new GrammalecteObsidianSettingsTab(this.app, this));

		// If the plugin hooks up any global DOM events (on parts of the app that doesn't belong to this plugin)
		// Using this function will automatically remove the event listener when this plugin is disabled.
		this.registerDomEvent(activeDocument, 'click', (_evt: MouseEvent) => {
			new Notice('Click');
		});

		// When registering intervals, this function will automatically clear the interval when the plugin is disabled.
		this.registerInterval(
			window.setInterval(() => console.log('setInterval'), 5 * 60 * 1000),
		);
	}

	/**
	 * Called when the plugin is disabled. Anything registered with the
	 * `register*` helpers is cleaned up automatically.
	 */
	onunload() {}

	/**
	 * Loads the saved settings, filling in a default for every value that
	 * has not been saved yet.
	 */
	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<GrammalecteObsidianPluginSettings>,
		);
	}

	/** Saves the current settings to the plugin's `data.json`. */
	async saveSettings() {
		await this.saveData(this.settings);
	}
}

/** A modal that shows a short message, opened by the sample commands. */
class SampleModal extends Modal {
	onOpen() {
		const { contentEl } = this;
		contentEl.setText('Woah!');
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
