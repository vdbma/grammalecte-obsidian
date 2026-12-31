import {
	Editor,
	Notice,
	Plugin,
	FileSystemAdapter
} from 'obsidian';
import {
	DEFAULT_SETTINGS,
	GrammalecteObsidianPluginSettings,
	GrammalecteObsidianSettingsTab,
} from './settings';

import {existsSync} from "fs";
import { getCurrentWebContents } from "@electron/remote";
import {Session} from "electron";

import { spawn } from 'child_process';
import path from 'path';

import {linter, Diagnostic, Action, forceLinting} from "@codemirror/lint";

import {mkdtemp, writeFile,rm} from "fs/promises";
import {tmpdir} from 'os';

import dictionaryManager from "./python/dict_manager.py";

import { AddWordModal,GrammalecteDictionaryEntry } from './add_word_modal';

interface GrammarError {
    nStart: number;
    nEnd: number;
    sMessage: string;
    aSuggestions?: string[];
}

interface SpellingError {
    nStart: number;
    nEnd: number;
    aSuggestions?: string[];
}

interface GrammalecteParagraph {
    iParagraph: number;
    lGrammarErrors: GrammarError[];
    lSpellingErrors: SpellingError[];
}

interface GrammalecteResult {
    data: GrammalecteParagraph[];
}

export default class GrammalecteObsidianPlugin extends Plugin {
	/** The current settings, loaded in {@link GrammalecteObsidianPlugin.onload}. */
	settings!: GrammalecteObsidianPluginSettings;

	getPersonalDictionaryPath():string|null{
		let dict_path:string;

		if (this.settings.dictScope === "global"){
			dict_path = this.settings.globalDictPath;
			if (!path.isAbsolute(dict_path)){
				new Notice("Erreur : Le chemin vers le dictionaire global doit être absolu.");
				return null;
			}
			return dict_path;
		} else {
			dict_path = path.posix.join(this.app.vault.configDir,
										"plugins",
										this.manifest.id,
										"personal.json"
			)
			const adapter = this.app.vault.adapter;
			if (adapter instanceof FileSystemAdapter){
				return adapter.getFullPath(dict_path);
			} else {
				return null;
			}
		}
		

	}

	async addToDictionaries(word:string):Promise<boolean | null>{
		const gram_dict_return_code = await this.addToGrammalecteDictionary(word);
		if (gram_dict_return_code === null){
			return null;
		}
		if (this.settings.syncObsDict){
			const obs_dict_return_code = this.addToObsidianDictionary(word);
			return obs_dict_return_code || gram_dict_return_code;
		} else{
			return gram_dict_return_code;
		}

	}

	async addToGrammalecteDictionary(word:string):Promise<boolean|null>{
		const pd_path = this.getPersonalDictionaryPath();
		if (pd_path === null){
			new Notice("Erreur : No personnal dictionary found.");
			return true;
		}
		const gramEntry = await this.promptDictionaryEntry(word);

		if (gramEntry === null){
			new Notice("Erreur : Pas d'entrée.");
			return null;
		}

		const returnCodePromise = new Promise<boolean>((resolve,reject) => {




				let cli_args:string[] = ["-c",dictionaryManager,pd_path,gramEntry.word,gramEntry.lemma,gramEntry.tags,'--grammalecte-dir',this.settings.grammalectePath];

				const pythonHelper = spawn(this.settings.pythonExe, cli_args);     
				
				pythonHelper.stderr.on('data', (data) => {
					console.error(`stderr: ${data}`);
					new Notice(`Error:\n${data}`);
				});

				pythonHelper.stdout.resume();
			
				pythonHelper.on('close', (code) => {
					resolve(code != 0);
				});
				pythonHelper.on("error", reject);

			});

			return await returnCodePromise;
	}

	addToObsidianDictionary(word:string):boolean{
		const spellSession:Session = getCurrentWebContents().session;
		return !spellSession.addWordToSpellCheckerDictionary(word); // 0 if success
	}

	promptDictionaryEntry(word: string): Promise<GrammalecteDictionaryEntry | null>{
		const gramEntry = new Promise<GrammalecteDictionaryEntry | null>((resolve) => {
			const addWordModal = new AddWordModal(this.app,word,(entry) => {
				resolve(entry);
			},
		() => resolve(null)) // on cancel, do nothing
			addWordModal.open();

		});
		return gramEntry;
	}


	parseDiagnostics(grammalecte_json_out_raw:string, full_text:string) {
		/*
		This functions takes the string outputed by grammalecte-cli.py --json ...
		and parses it into diagnostics
		*/

		const parsed_output = JSON.parse(grammalecte_json_out_raw) as GrammalecteResult;
		const splitted_output = full_text.split("\n");
		const cum_sum = [0]; // cum_sum[i] = number of caracters of all lines < i
		let offset = 0;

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
				const offset = cum_sum[d.iParagraph - 1];// grammalecte is Fortran array index
				if (offset === undefined) {
					continue;
				}
				const abs_start = gram_err.nStart+offset; 
				const abs_end = gram_err.nEnd+ offset; 

				//console.log(`Abs start and end: ${abs_start}\t${abs_end}`);

				const sugg_arr:string[] = gram_err.aSuggestions ?? [];

				diagnostics.push({
					from: abs_start,
					to: abs_end,
					severity: "warning",
					message: gram_err.sMessage ,
					markClass:"grammalecte-lint-mark",
					actions:sugg_arr.map(item => ({ name:item, apply(view, from, to) { view.dispatch({changes: {from, to, insert:item}}) } })), // dict en compréhension
					renderMessage(view) { 
						let div = view.dom.ownerDocument.createElement("div");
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

				const offset = cum_sum[d.iParagraph - 1];// grammalecte is Fortran array index
				if (offset === undefined) {
					continue;
				}
				const abs_start = spell_err.nStart+offset; 
				const abs_end = spell_err.nEnd+ offset; 

				//console.log(`Abs start and end: ${abs_start}\t${abs_end}`);

				const spell_message = "Mot inconnu.";
								
				const sugg_arr:string[] = spell_err.aSuggestions ?? [];
				
				// dict en compréhension
				const action_arr = sugg_arr.map<Action>(item => ({ name:item, apply(view, from, to) { view.dispatch({changes: {from, to, insert:item}}) } }));

				action_arr.push({name:"Ajouter aux dictionnaires",
								markClass: "grammalecte-add-dictionary-button",
								apply :(view,from,to) => {
									this.addToDictionaries(view.state.sliceDoc(from,to).toString()).then(failed => {
										if (failed === null){
											return;
										}
										if (failed){
											new Notice('Erreur : "'+view.state.sliceDoc(from,to)+'" n\'a pas été ajouté au dictionnaire.');
										} else {
											new Notice('"'+view.state.sliceDoc(from,to)+'" ajouté au dictionnaire.');
											forceLinting(view);
										}
									}).catch(error => {
										console.error(error);
										new Notice("Erreur lors de l'ajout au dictionnaire.");
									});
								}
				});


				diagnostics.push({
					from: abs_start,
					to: abs_end,
					severity: "error",
					message: spell_message ,
					markClass:"grammalecte-lint-mark",
					actions:action_arr, 

					renderMessage(view) { 
						let div = view.dom.ownerDocument.createElement("div");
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
		const pd_path = this.getPersonalDictionaryPath();


		try {
			await writeFile(tmp_file,full_text,'utf8');

			//console.log(`Texte de la note: ${full_text}`);

			const grammalecte_dir = this.settings.grammalectePath;
			let grammalecte_out = "";

			const diagnosticPromise = new Promise<Diagnostic[]>((resolve,reject) => {

				let cli_args:string[] = [path.join(grammalecte_dir,'grammalecte-cli.py'), '--file',tmp_file,'--json','--with_spell_sugg']
				if (this.settings.extraArgs.length > 0){
					for (const arg of this.settings.extraArgs.split(" ")){
						cli_args.push(arg)
					}
				}
				
				if (pd_path !== null && existsSync(pd_path)) {
					cli_args.push("--personal_dict",pd_path);
				} else if (this.settings.dictScope === "global") {
					new Notice("Erreur : Le dictionnaire personnel pour Grammalecte n'a pas été trouvé ou ne peut pas être accédé par obsidian.");
				}
				

				const grammalecte = spawn(this.settings.pythonExe, cli_args);     
				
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
    					reject(error instanceof Error ? error : new Error(String(error)));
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



		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new GrammalecteObsidianSettingsTab(this.app, this));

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
