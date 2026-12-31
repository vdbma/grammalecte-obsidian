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
    submitted: boolean=false;
    private onCancel: () => void;
    category:string=":H";
    gender:string=":m";
    number:string=":s";

    private agreementEl: HTMLDivElement;

    constructor(app:App, word:string, onSubmit:(entry: GrammalecteDictionaryEntry) =>  void, onCancel:() => void) {
        super(app);
        this.word = word;
        this.lemma = word;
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
                .setName('Nature grammaticale')
                .addDropdown((text) => 
                    text
                        .addOption(":N","Nom commun")
                        .addOption(":MP","Nom propre")
                        .addOption(":M1","Prénom")
                        .addOption(":M2","Nom de famille")
                        .addOption(":A","Adjectif")
                        .addOption(":W","Adverbe")
                        .addOption(":J","Interjection")
                        .addOption(":H","Autre")


                        .setValue(this.category)
                        .onChange((value) => {
                            this.category = value;
                            this.updateFieldVisibility();

                        })
                );
        
        this.agreementEl = this.contentEl.createDiv();

        new Setting(this.agreementEl)
                .setName('Genre')
                .addDropdown((text) => 
                    text
                        .addOption(":m","masculin")
                        .addOption(":f","féminin")
                        .addOption(":e","épicène")

                        .setValue(this.gender)
                        .onChange((value) => {
                            this.gender = value;

                        })
                    );
        new Setting(this.agreementEl)
                .setName('Nombre')
                .addDropdown((text) => 
                    text
                        .addOption(":s","singulier")
                        .addOption(":p","pluriel")
                        .addOption(":i","invariable")

                        .setValue(this.number)
                        .onChange((value) => {
                            this.number = value;

                        })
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
                                tags:this.buildTags()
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
        this.updateFieldVisibility();
    }
    override onClose(): void {
        if (!this.submitted) {
            this.onCancel();
        }
    }
    private buildTags():string{
        if (this.hasGenderAndNumber()){
            return this.category+this.gender+this.number;
        } else if (this.category === ":M2") {
            return ':M2:e:i';
        } else {
            return this.category;
        }
    }

    private hasGenderAndNumber():boolean{
        return [":A",":M1",":MP",":N"].includes(this.category);        
    }

    private updateFieldVisibility(){
        this.agreementEl.style.display = this.hasGenderAndNumber() ? "" : "none";
    }

}

