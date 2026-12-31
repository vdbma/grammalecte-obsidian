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

    constructor(app:App, word:string, onSubmit:(entry: GrammalecteDictionaryEntry) =>  void) {
        super(app);
        this.word = word;
        this.lemma = word;
        this.tags = ':H';
        this.setTitle("Ajouter au dictionnaire de Grammalecte")
    

        new Setting(this.containerEl)
                .setName('Mot')
                .addText((text) =>
                    text
                        .setPlaceholder('motbizarre')
                        .setValue(this.word)
                        .onChange((value) => {
                            this.word = value;
                        }),
                );
        new Setting(this.containerEl)
                .setName('Lemme')
                .addText((text) =>
                    text
                        .setPlaceholder('motbizarre')
                        .setValue(this.lemma)
                        .onChange((value) => {
                            this.lemma = value;
                        }),
                );
        new Setting(this.containerEl)
                .setName('Tags')
                .addText((text) =>
                    text
                        .setPlaceholder(':H')
                        .setValue(this.tags)
                        .onChange((value) => {
                            this.tags = value;
                        }),
                );
        new Setting(this.containerEl)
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
                            this.close();
                        })
                );
    }
}
