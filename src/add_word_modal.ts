import {
	App,
    Modal,
    Setting,
    DropdownComponent,
    Notice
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

    private accordEl: HTMLDivElement;

    verbGroup:string="1";
    verbForm:string=':Y';
    verbPerson:string=":1s";

    verbEl:HTMLDivElement;
    personEl:HTMLDivElement;

    private verbPropertiesEl:HTMLDivElement;
    private showVerbProperties: boolean = false;

    verbIntransitive:boolean=false;
    verbDirectTransitive:boolean=false;
    verbIndirectTransitive:boolean=false;
    verbPronominal:string="_";
    verbImpersonal:boolean=false;
    verbAuxEtre:boolean=false;
    verbAuxAvoir:boolean=false; //certains verbes peuvent utiliser les deux auxilliaire....
    private personDropdown?: DropdownComponent;

    private tagsPreviewEl: HTMLSpanElement;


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
                        .setDisabled(true),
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
                        .addOption(":V","Verbe")
                        .addOption(":H","Autre")


                        .setValue(this.category)
                        .onChange((value) => {
                            this.category = value;
                            this.updateFieldVisibility();

                        })
                );
    
        

        // les verbes

        this.verbEl = this.contentEl.createDiv();

        new Setting(this.verbEl)
                .setName('Groupe')
                .addDropdown((text) => 
                    text
                        .addOption("1","Premier groupe")
                        .addOption("2","Deuxième groupe")
                        .addOption("3","Troisième groupe")

                        .setValue(this.verbGroup)
                        .onChange((value) => {
                            this.verbGroup = value;
                            this.updateTagsPreview();

                        })
                    );
                    
        new Setting(this.verbEl)
                .setName('Mode et temps')
                .addDropdown((text) => 
                    text
                        .addOption(":Y","Infinitif")
                        .addOption(":P","Participe présent")
                        .addOption(":Q","Participe passé")
                        .addOption(":Ip","Indicatif présent")
                        .addOption(":Iq","Indicatif imparfait")
                        .addOption(":If","Indicatif futur simple")
                        .addOption(":Is","Indicatif passé simple")
                        .addOption(":Sp","Subjonctif présent")
                        .addOption(":Sq","Subjonctif imparfait")
                        .addOption(":K","Conditionnel présent")
                        .addOption(":E","Impératif")
                        .addOption("","Non précisé")

                        .setValue(this.verbForm)
                        .onChange((value) => {
                            this.verbForm = value;
                            this.updateFieldVisibility();

                        })
                );

            new Setting(this.verbEl)
                .setName('Propriétés avancées ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.showVerbProperties)
                        .onChange((value) => {
                            this.showVerbProperties = value;
                            this.updateFieldVisibility();
                        })
                );
            
            this.personEl = this.verbEl.createDiv();

            new Setting(this.personEl)
                .setName('Personne')
                .addDropdown((text) => {
                    this.personDropdown = text;

                    text
                        .addOption(":1s","1ere personne du singulier")
                        .addOption(":2s","2eme personne du singulier")
                        .addOption(":3s","3eme personne du singulier")
                        .addOption(":1p","1ere personne du pluriel")
                        .addOption(":2p","2eme personne du pluriel")
                        .addOption(":3p","3eme personne du pluriel")
                        .setValue(this.verbPerson)
                        .onChange((value) => {
                            this.verbPerson = value;
                            this.updateTagsPreview();

                        })
                    }
                );
        
        // propriétés avancées des verbes

        this.verbPropertiesEl = this.verbEl.createDiv();

        new Setting(this.verbPropertiesEl)
                .setName('Verbe intransitif ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.verbIntransitive)
                        .onChange((value) => {
                            this.verbIntransitive = value;
                            this.updateTagsPreview();
                        })
                );
        new Setting(this.verbPropertiesEl)
                .setName('Verbe transitif direct ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.verbDirectTransitive)
                        .onChange((value) => {
                            this.verbDirectTransitive = value;
                            this.updateTagsPreview();
                        })
                );
        new Setting(this.verbPropertiesEl)
                .setName('Verbe transitif indirect ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.verbIndirectTransitive)
                        .onChange((value) => {
                            this.verbIndirectTransitive = value;
                            this.updateTagsPreview();
                        })
                );
        new Setting(this.verbPropertiesEl)
                .setName('Verbe pronominal ?')
                .addDropdown((text) => 
                    text
                        .addOption("_","non")
                        .addOption("p","Essentiellement pronominal")
                        .addOption("q","Accord du participe passé")
                        .addOption("r","Pronominal réciproque")
                        .addOption("u","Participe passé invariable")
                        .addOption("v","Accord possible du participe passé")
                        .addOption("e","Pronominal avec 'en'")
                        .addOption("x","Exceptionnellement pronominal")


                        .setValue(this.verbPronominal)
                        .onChange((value) => {
                            this.verbPronominal = value;
                            this.updateTagsPreview();

                        })
                );
        new Setting(this.verbPropertiesEl)
                .setName('Verbe impersonnel ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.verbImpersonal)
                        .onChange((value) => {
                            this.verbImpersonal = value;
                            this.updateTagsPreview();
                        })
                );
        new Setting(this.verbPropertiesEl)
                .setName('Auxiliaire être ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.verbAuxEtre)
                        .onChange((value) => {
                            this.verbAuxEtre = value;
                            this.updateTagsPreview();
                        })
                );
        new Setting(this.verbPropertiesEl)
                .setName('Auxiliaire avoir ?')
                .addToggle((toggle) =>
                    toggle
                        .setValue(this.verbAuxAvoir)
                        .onChange((value) => {
                            this.verbAuxAvoir = value;
                            this.updateTagsPreview();
                        })
                );
        
        
                // les mots qui ne sont pas des verbes

        this.accordEl = this.contentEl.createDiv();

        new Setting(this.accordEl)
                .setName('Genre')
                .addDropdown((text) => 
                    text
                        .addOption(":m","masculin")
                        .addOption(":f","féminin")
                        .addOption(":e","épicène")

                        .setValue(this.gender)
                        .onChange((value) => {
                            this.gender = value;
                            this.updateTagsPreview();
                        })
                    );
        new Setting(this.accordEl)
                .setName('Nombre')
                .addDropdown((text) => 
                    text
                        .addOption(":s","singulier")
                        .addOption(":p","pluriel")
                        .addOption(":i","invariable")

                        .setValue(this.number)
                        .onChange((value) => {
                            this.number = value;
                            this.updateTagsPreview();
                        })
                    
                );


        // previsualisation du code de mot généré
        const tagsSetting = new Setting(this.contentEl)
                .setName("Tag Grammalecte généré");
        this.tagsPreviewEl = tagsSetting.controlEl.createSpan();

        // boutons ajouter / annuler

        new Setting(this.contentEl)
                .addButton((text) =>
                    text
                        .setButtonText('Ajouter')
                        .setCta()
                        .onClick(() => {
                            if (!this.word.trim() || !this.lemma.trim()) {
                                new Notice("Le mot et le lemme doivent être renseignés.");
                                return;
                            }
                            onSubmit({
                                word:this.word,
                                lemma:this.lemma.trim(),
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
        if (this.category === ":V"){
            return this.buildVerbTags();
        }
        if (this.hasGenderAndNumber()){
            return this.category+this.gender+this.number;
        } else if (this.category === ":M2") {
            return ':M2:e:i';
        } else {
            return this.category;
        }
    }

    private hasGenderAndNumber():boolean{
        // adjectifs, prénom, nom propres, nom communs, et participes passés
        return ([":A",":M1",":MP",":N"].includes(this.category) ||  (this.category === ":V" && this.verbForm === ":Q"));        
    }

    private hasPerson():boolean{
        return (this.category === ":V" && !([":Y",":Q",":P",""].includes(this.verbForm)) );        
    }

    private updateFieldVisibility(){
        this.accordEl.style.display = this.hasGenderAndNumber() ? "" : "none";
        this.verbEl.style.display = (this.category === ":V") ? "" : "none";
        this.personEl.style.display =  this.hasPerson() ? "" : "none";
        this.verbPropertiesEl.style.display =  this.showVerbProperties ? "" : "none";
        this.updatePersonOptions();
        this.updateTagsPreview();
    }

    private buildVerbTags():string {
        return this.category+this.verbGroup+"_"+
        (this.verbIntransitive ? "i" : "_")
        + (this.verbDirectTransitive ? "t" : "_")
        + (this.verbIndirectTransitive ? "n" : "_")
        + this.verbPronominal
        + (this.verbImpersonal ? "m" : "_")
        + (this.verbAuxEtre ? "e" : "_")
        + (this.verbAuxAvoir ? "a" : "_")
        + this.verbForm
        + (this.hasPerson() ? this.verbPerson : "")
        + (this.hasGenderAndNumber() ? this.gender + this.number : "");
    }

    private updatePersonOptions():void{
        if (!this.personDropdown) {
            return;
        }
        for (const option of Array.from(this.personDropdown.selectEl.options)) {
            option.disabled = (this.verbForm === ":E" && ![":2s", ":1p", ":2p"].includes(option.value));
        }
        if (this.verbForm === ":E" && ![":2s", ":1p", ":2p"].includes(this.verbPerson)){
            this.verbPerson = ":2s";
            this.personDropdown.setValue(this.verbPerson);
        }
    }

    private updateTagsPreview(): void {
        this.tagsPreviewEl.textContent = this.buildTags();
    }
}


