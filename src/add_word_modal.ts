import {
	App,
    Modal,
    Setting
} from 'obsidian';

export interface GrammalecteDictionaryEntry {
    word: string;
    lemma: string;
    tags: string;
}
export class AddWordModal extends Modal {
    word: string;
    lemma: string;
    tags: string;
    submitted: boolean=false;
    private onCancel: () => void;

    constructor(app:App, word:string, onSubmit:(entry: GrammalecteDictionaryEntry) =>  void, onCancel:() => void) {
        super(app);
        this.word = word;
        this.lemma = word;
        this.tags = ':H';
        this.onCancel = onCancel;
        this.setTitle("Ajouter au dictionnaire de Grammalecte")
        this.modalEl.addClass("grammalecte-dictionary-modal");
    

        new Setting(this.contentEl)
                .setName('Mot')
                .addText((text) =>
                    text
                        .setPlaceholder('motbizarre')
                        .setValue(this.word)
                        .onChange((value) => {
                            this.word = value;
                        }),
                );
        new Setting(this.contentEl)
                .setName('Lemme')
                .addText((text) =>
                    text
                        .setPlaceholder('motbizarre')
                        .setValue(this.lemma)
                        .onChange((value) => {
                            this.lemma = value;
                        }),
                );
        new Setting(this.contentEl)
                .setName('Tags')
                .addText((text) =>
                    text
                        .setPlaceholder(':H')
                        .setValue(this.tags)
                        .onChange((value) => {
                            this.tags = value;
                        }),
                );
        new Setting(this.contentEl)
                .addButton((text) =>
                    text
                        .setButtonText('Ajouter')
                        .setCta()
                        .onClick(() => {
                            onSubmit({
                                word:this.word,
                                lemma:this.lemma,
                                tags:this.tags
                            });
                            this.submitted = true;
                            this.close();
                        })
                )
                .addButton((text) =>
                    text
                        .setButtonText('Annuler')
                        .onClick(() => {
                            this.close();
                        })
                );
    }
    override onClose(): void {
    if (!this.submitted) {
        this.onCancel();
    }
}
}
