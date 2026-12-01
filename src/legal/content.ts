/**
 * Printmade's own Terms of Sale & Use and Privacy Policy, in English and Dutch.
 *
 * These cover the website, accounts and the print shop. Sign-ups and the terms dialog
 * record acceptance of TERMS_VERSION / PRIVACY_VERSION. When you change either document,
 * bump its version here AND in private.current_legal in Supabase (new migration in
 * supabase/migrations/): until both match, nobody can accept the terms and saving stops.
 *
 * TODO before taking real orders: fill in BUSINESS.operator, BUSINESS.address and BUSINESS.enterpriseNumber
 * (and VAT number if registered) — EU law requires them on a webshop.
 */

export const LEGAL_DATE = '2026-12-01'
export const TERMS_VERSION = '2026-12-01'
export const PRIVACY_VERSION = '2026-12-01'

export const BUSINESS = {
  /** TODO: your own name (sole trader) or the company name — required before taking real orders */
  operator: '[name]',
  /** TODO: postal address where customers can reach you */
  address: '[street and number], [postal code] [city], Belgium',
  /** TODO: KBO/BCE enterprise number (and VAT number if registered) */
  enterpriseNumber: '[KBO/BCE number]',
  email: 'privacy@zacsvae.com',
}

export interface LegalSection { title: string; paragraphs: string[] }
type Doc = { title: string; lead: string; sections: LegalSection[] }

const B = BUSINESS

export const TERMS: { en: Doc; nl: Doc } = {
  en: {
    title: 'Terms of Sale & Use',
    lead: 'These terms apply when you use Printmade and when you order a print from us. Please read them before you place an order.',
    sections: [
      { title: 'Who we are', paragraphs: [
        `Printmade (this website) is run by ${B.operator}, ${B.address}, enterprise number ${B.enterpriseNumber}. You can reach us at ${B.email}.`,
        'These terms cover using the product designer and buying printed products. How we handle personal data is described in our Privacy Policy.',
      ] },
      { title: 'Accounts', paragraphs: [
        'You do not need an account to design or order. An account lets you keep your designs and open them on other devices. Accounts are for adults aged 18 and over.',
        'Keep your password to yourself; you are responsible for what happens under your account. We may suspend an account that is used to break these terms. A suspended account can still export and delete its data.',
        'You can export your data or delete your account at any time from the account menu. Deleting removes your login and saved designs for good; orders you placed are kept as described in the Privacy Policy.',
      ] },
      { title: 'Designing products', paragraphs: [
        'You can design products in your browser without an account. Previews carry a watermark; the printed product does not.',
        'You are responsible for what you put on a product: names, words, places, uploaded audio and route files. Only use content you are allowed to use, and nothing unlawful, hateful or infringing someone else’s rights. We may refuse or cancel an order that breaks this rule, and refund what you paid.',
        'Map, elevation, star and astronomical data come from open sources and calculations. We work carefully, but the result is a decorative print, not a navigation chart or scientific reference.',
      ] },
      { title: 'Ordering', paragraphs: [
        'An order is placed when you complete checkout and pay. Before you pay, you see the product, size, finish, frame, quantity, shipping cost and total price, and you can go back and correct anything.',
        'The contract is concluded once your payment succeeds. You receive a confirmation by email. If we cannot accept an order (for example because the content breaks these terms or a product is unavailable), we tell you and refund the full amount.',
        'Check your design carefully before ordering: we print exactly the file created from your design, including spelling, dates and places.',
      ] },
      { title: 'Prices and payment', paragraphs: [
        'Prices are in euros and include VAT. Shipping costs depend on the destination country and are shown in your cart and at checkout before you pay. For deliveries outside the EU, import duties or taxes may be charged by the destination country; these are not included.',
        'Payment is handled on the secure payment page of our production partner Print API, with methods such as iDEAL, Bancontact and credit card. We never see or store your card or bank details.',
      ] },
      { title: 'Production and delivery', paragraphs: [
        'Every product is printed to order by our production partner Print API (Netherlands) and shipped to the address you give us, in neutral packaging. Most orders ship within 3–5 working days; delivery times depend on the carrier and destination.',
        'You will receive tracking information once your order ships. We deliver at the latest within 30 days of your order unless we agreed otherwise. If we cannot, you may cancel the order and we refund you without delay.',
        'Please make sure your address is correct. If a parcel comes back because the address was incomplete or wrong, we can send it again at the cost of the new shipment.',
      ] },
      { title: 'No right of withdrawal for personalised prints', paragraphs: [
        'Normally consumers in the EU can withdraw from an online purchase within 14 days. That right does not apply to goods made to the consumer’s specifications or clearly personalised (Belgian Code of Economic Law, art. VI.53, 3°). Every Printmade product is made from your own design, so once your payment has succeeded you cannot cancel or return it simply because you changed your mind.',
        'Contact us as soon as possible if you made a mistake: if your product has not gone into production yet, we will try to change or cancel it.',
      ] },
      { title: 'Damage, defects and the legal guarantee', paragraphs: [
        'You have the legal guarantee of conformity of two years from delivery. If your print arrives damaged, misprinted, or not as ordered, email us with your order number and a photo. We will reprint and resend it, or refund you, at no cost to you.',
        'Please report visible transport damage as soon as you can, ideally within 14 days, so we can claim it with the carrier. This request does not shorten your legal rights; under Belgian law you should report a defect within two months of discovering it.',
        'Small differences in colour between your screen and the printed paper, and the natural texture of wooden frames, are not defects.',
      ] },
      { title: 'Intellectual property', paragraphs: [
        'The designer, the product styles, layouts and fonts remain ours or our licensors’. The product you order is yours to hang, give or keep for personal use. Do not resell Printmade designs or files commercially without our written permission.',
        'You keep the rights in the content you add. You allow us and Print API to use it only to produce, ship and support your order.',
      ] },
      { title: 'Liability', paragraphs: [
        'We are responsible for delivering what you ordered and for the legal guarantee. We are not liable for indirect damage, such as a missed occasion, except where the law does not allow this to be excluded (for example in case of fraud, intent or gross negligence). Nothing in these terms limits your mandatory consumer rights.',
      ] },
      { title: 'Complaints and disputes', paragraphs: [
        `Send complaints to ${B.email}. We reply within 14 days and try to find a fair solution.`,
        'If we cannot agree, you can turn to the Belgian Consumer Mediation Service (consumentenombudsdienst.be / mediationconsommateur.be). Belgian law applies; as a consumer you keep the protection of the mandatory law of the country where you live, and you can go to the courts there.',
      ] },
      { title: 'Changes', paragraphs: [
        'We may update these terms. The version that applies to your order is the one shown on this page when you placed it. The date at the top tells you when they last changed.',
      ] },
    ],
  },
  nl: {
    title: 'Verkoop- en gebruiksvoorwaarden',
    lead: 'Deze voorwaarden gelden wanneer je Printmade gebruikt en wanneer je een print bij ons bestelt. Lees ze voordat je een bestelling plaatst.',
    sections: [
      { title: 'Wie we zijn', paragraphs: [
        `Printmade (deze website) wordt uitgebaat door ${B.operator}, ${B.address}, ondernemingsnummer ${B.enterpriseNumber}. Je bereikt ons via ${B.email}.`,
        'Deze voorwaarden gaan over het gebruik van de productontwerper en het kopen van gedrukte producten. Hoe we met persoonsgegevens omgaan, lees je in ons Privacybeleid.',
      ] },
      { title: 'Accounts', paragraphs: [
        'Je hebt geen account nodig om te ontwerpen of te bestellen. Met een account bewaar je je ontwerpen en open je ze op andere toestellen. Accounts zijn voor personen van 18 jaar en ouder.',
        'Houd je wachtwoord voor jezelf; je bent verantwoordelijk voor wat er met je account gebeurt. We kunnen een account schorsen dat gebruikt wordt om deze voorwaarden te overtreden. Met een geschorst account kun je je gegevens nog exporteren en verwijderen.',
        'Je kunt je gegevens op elk moment exporteren of je account verwijderen via het accountmenu. Verwijderen wist je aanmelding en bewaarde ontwerpen definitief; bestellingen blijven bewaard zoals beschreven in het Privacybeleid.',
      ] },
      { title: 'Producten ontwerpen', paragraphs: [
        'Je kunt producten ontwerpen in je browser zonder account. Voorbeelden hebben een watermerk; het gedrukte product niet.',
        'Je bent zelf verantwoordelijk voor wat je op een product zet: namen, woorden, plaatsen, geüploade audio en routebestanden. Gebruik alleen inhoud die je mag gebruiken, en niets onwettigs, haatdragends of iets dat de rechten van anderen schendt. We mogen een bestelling die deze regel overtreedt weigeren of annuleren, en betalen je dan terug.',
        'Kaart-, hoogte-, sterren- en astronomische gegevens komen uit open bronnen en berekeningen. We werken zorgvuldig, maar het resultaat is een decoratieve print, geen navigatiekaart of wetenschappelijke bron.',
      ] },
      { title: 'Bestellen', paragraphs: [
        'Je plaatst een bestelling wanneer je het afrekenen voltooit en betaalt. Voordat je betaalt, zie je het product, het formaat, de afwerking, de lijst, het aantal, de verzendkosten en de totaalprijs, en kun je alles nog aanpassen.',
        'De overeenkomst komt tot stand zodra je betaling gelukt is. Je krijgt een bevestiging per e-mail. Kunnen we een bestelling niet aanvaarden (bijvoorbeeld omdat de inhoud deze voorwaarden schendt of een product niet beschikbaar is), dan laten we het je weten en betalen we het volledige bedrag terug.',
        'Controleer je ontwerp goed voordat je bestelt: we drukken precies het bestand dat uit je ontwerp gemaakt is, inclusief spelling, data en plaatsen.',
      ] },
      { title: 'Prijzen en betaling', paragraphs: [
        'Prijzen zijn in euro en inclusief btw. Verzendkosten hangen af van het land van bestemming en staan in je winkelmand en bij het afrekenen, voordat je betaalt. Bij levering buiten de EU kan het land van bestemming invoerrechten of belastingen aanrekenen; die zijn niet inbegrepen.',
        'De betaling gebeurt op de beveiligde betaalpagina van onze productiepartner Print API, met onder meer iDEAL, Bancontact en kredietkaart. Wij zien of bewaren je kaart- of bankgegevens nooit.',
      ] },
      { title: 'Productie en levering', paragraphs: [
        'Elk product wordt op bestelling gedrukt door onze productiepartner Print API (Nederland) en in neutrale verpakking verzonden naar het adres dat je opgeeft. De meeste bestellingen vertrekken binnen 3–5 werkdagen; de levertijd hangt af van de vervoerder en de bestemming.',
        'Je krijgt track-and-trace-gegevens zodra je bestelling verzonden is. We leveren uiterlijk binnen 30 dagen na je bestelling, tenzij anders afgesproken. Lukt dat niet, dan mag je de bestelling annuleren en betalen we je zonder uitstel terug.',
        'Zorg dat je adres juist is. Komt een pakket terug omdat het adres onvolledig of fout was, dan kunnen we het opnieuw versturen tegen de kosten van die nieuwe zending.',
      ] },
      { title: 'Geen herroepingsrecht voor gepersonaliseerde prints', paragraphs: [
        'Normaal kunnen consumenten in de EU een online aankoop binnen 14 dagen herroepen. Dat recht geldt niet voor goederen die volgens de specificaties van de consument zijn vervaardigd of duidelijk gepersonaliseerd zijn (Belgisch Wetboek van economisch recht, art. VI.53, 3°). Elk Printmade-product wordt gemaakt van jouw eigen ontwerp, dus na een geslaagde betaling kun je het niet annuleren of terugsturen omdat je van gedachten veranderd bent.',
        'Neem zo snel mogelijk contact op als je je vergist hebt: als je product nog niet in productie is, proberen we het aan te passen of te annuleren.',
      ] },
      { title: 'Schade, gebreken en wettelijke garantie', paragraphs: [
        'Je hebt de wettelijke conformiteitsgarantie van twee jaar vanaf de levering. Komt je print beschadigd, verkeerd gedrukt of anders dan besteld aan, mail ons dan je bestelnummer en een foto. We drukken en versturen hem opnieuw, of betalen je terug, zonder kosten voor jou.',
        'Meld zichtbare transportschade zo snel mogelijk, liefst binnen 14 dagen, zodat we die bij de vervoerder kunnen claimen. Dit verzoek beperkt je wettelijke rechten niet; volgens de Belgische wet meld je een gebrek binnen twee maanden nadat je het ontdekt hebt.',
        'Kleine kleurverschillen tussen je scherm en het gedrukte papier, en de natuurlijke tekening van houten lijsten, zijn geen gebreken.',
      ] },
      { title: 'Intellectuele eigendom', paragraphs: [
        'De ontwerper, de productstijlen, lay-outs en lettertypes blijven van ons of onze licentiegevers. Het product dat je bestelt, mag je ophangen, cadeau doen of bewaren voor persoonlijk gebruik. Verkoop Printmade-ontwerpen of -bestanden niet commercieel door zonder onze schriftelijke toestemming.',
        'Je behoudt de rechten op de inhoud die je toevoegt. Je staat ons en Print API toe die alleen te gebruiken om je bestelling te maken, te verzenden en te ondersteunen.',
      ] },
      { title: 'Aansprakelijkheid', paragraphs: [
        'We zijn verantwoordelijk voor het leveren van wat je bestelde en voor de wettelijke garantie. We zijn niet aansprakelijk voor indirecte schade, zoals een gemiste gelegenheid, behalve waar de wet dat niet toelaat (bijvoorbeeld bij fraude, opzet of grove fout). Niets in deze voorwaarden beperkt je dwingende consumentenrechten.',
      ] },
      { title: 'Klachten en geschillen', paragraphs: [
        `Stuur klachten naar ${B.email}. We antwoorden binnen 14 dagen en zoeken samen naar een eerlijke oplossing.`,
        'Komen we er niet uit, dan kun je terecht bij de Consumentenombudsdienst (consumentenombudsdienst.be). Het Belgische recht is van toepassing; als consument behoud je de bescherming van het dwingende recht van het land waar je woont, en kun je daar naar de rechter stappen.',
      ] },
      { title: 'Wijzigingen', paragraphs: [
        'We kunnen deze voorwaarden aanpassen. Voor je bestelling geldt de versie die op deze pagina stond toen je bestelde. De datum bovenaan toont wanneer ze het laatst gewijzigd zijn.',
      ] },
    ],
  },
}

export const PRIVACY: { en: Doc; nl: Doc } = {
  en: {
    title: 'Privacy Policy',
    lead: 'What personal data Printmade uses, why, who else receives it, and what you can ask of us.',
    sections: [
      { title: 'Who is responsible', paragraphs: [
        `${B.operator} (${B.address}, enterprise number ${B.enterpriseNumber}) is the controller of the personal data processed through Printmade. Questions and requests: ${B.email}.`,
      ] },
      { title: 'What we use and why', paragraphs: [
        'Designing: what you type or choose for a product (places, dates, names, words, styles) is processed in your browser to draw it. Audio you use for a sound wave is decoded in your browser; only a list of loudness values is kept, never the sound. GPX routes are thinned in your browser and kept with your design.',
        'Account and saved designs: without an account your designs stay in this browser. If you create an account we store your email address, a securely hashed password, when you signed up and last logged in, which version of these documents you accepted, and your saved designs, so you can open them on other devices.',
        'Orders: to make and deliver your print we use your name, shipping (and billing) address, email address, the order contents, the print file made from your design and your payment status. We use your email for order confirmations, shipping updates and questions about your order — not for newsletters unless you separately ask for them.',
        'Technical data: like any website, our hosting and the services below receive your IP address and browser details when your browser contacts them.',
      ] },
      { title: 'Legal bases', paragraphs: [
        'We process order data to perform the contract with you (GDPR art. 6(1)(b)) and keep invoices and order records to meet our accounting and tax obligations (art. 6(1)(c)). We use technical data and basic security measures based on our legitimate interest in running a safe website (art. 6(1)(f)). Saving designs to your account is part of the service you ask for.',
      ] },
      { title: 'Who receives your data', paragraphs: [
        'Print API (Print API B.V., Netherlands) prints, packs and ships your order and runs the payment page. It receives your order, print file, name, address and email address, and passes the address to the carrier (such as PostNL or DHL) for delivery. Payments are processed by Print API’s payment provider; we never receive your card or bank details.',
        'Supabase provides the account database and storage of print files. GitHub Pages hosts the website.',
        'To draw maps and find places, your browser contacts OpenFreeMap (street data), Amazon Web Services (elevation tiles), Open-Meteo, Nominatim and Photon (OpenStreetMap place search). They receive the place or area you look up, not your name or order.',
        'We do not sell personal data, and we do not use advertising or analytics trackers.',
      ] },
      { title: 'Outside the EU', paragraphs: [
        'Some providers (such as Supabase, GitHub and Amazon Web Services) may process data outside the European Economic Area, including in the United States. Where that happens, it relies on an adequacy decision (such as the EU–US Data Privacy Framework) or standard contractual clauses. Ask us for details.',
      ] },
      { title: 'How long we keep it', paragraphs: [
        'Print files are deleted at the latest 90 days after your order is delivered, unless you have reported a problem we are still handling.',
        'Order and invoice records are kept for 10 years, as Belgian accounting law requires. Emails with us are kept as long as needed to handle your question.',
        'Account data and saved designs stay until you delete them or your account. Data in your browser stays until you remove it.',
      ] },
      { title: 'Stored in your browser', paragraphs: [
        'Printmade keeps some things in your browser’s local storage so the site works as you expect: your language, the preview frame, designs saved without an account, your cart, the orders you placed from this browser, and — only if you tick “remember these details” — your checkout details. If you are logged in, your login session is stored too.',
        'These are needed for features you use, so no cookie banner is needed. You can remove them at any time by clearing this site’s data in your browser.',
      ] },
      { title: 'Your rights', paragraphs: [
        `You can ask to see, correct, delete or receive a copy of your personal data, to restrict its use, or object to processing based on legitimate interest. With an account you can download a copy of your data and delete your account yourself from the account menu. For anything else, email ${B.email}. We reply within one month. We may ask you to confirm your identity, but never ask for your password.`,
        'We cannot delete order records we must keep by law before the retention period ends, but we will only keep them for that purpose.',
        'You can complain to the Belgian Data Protection Authority (dataprotectionauthority.be) or the authority in your own country.',
      ] },
      { title: 'Changes', paragraphs: [
        'We update this policy when the way we use data changes. The date at the top shows the current version; important changes are announced on the site.',
      ] },
    ],
  },
  nl: {
    title: 'Privacybeleid',
    lead: 'Welke persoonsgegevens Printmade gebruikt, waarom, wie ze nog ontvangt en wat je van ons kunt vragen.',
    sections: [
      { title: 'Wie is verantwoordelijk', paragraphs: [
        `${B.operator} (${B.address}, ondernemingsnummer ${B.enterpriseNumber}) is de verwerkingsverantwoordelijke voor de persoonsgegevens die via Printmade verwerkt worden. Vragen en verzoeken: ${B.email}.`,
      ] },
      { title: 'Wat we gebruiken en waarom', paragraphs: [
        'Ontwerpen: wat je voor een product typt of kiest (plaatsen, data, namen, woorden, stijlen) wordt in je browser verwerkt om hem te tekenen. Audio voor een geluidsgolf wordt in je browser gedecodeerd; alleen een lijst met luidheidswaarden wordt bewaard, nooit het geluid. GPX-routes worden in je browser vereenvoudigd en bij je ontwerp bewaard.',
        'Account en bewaarde ontwerpen: zonder account blijven je ontwerpen in deze browser. Maak je een account, dan bewaren we je e-mailadres, een veilig gehasht wachtwoord, wanneer je je registreerde en laatst aanmeldde, welke versie van deze documenten je aanvaardde, en je bewaarde ontwerpen, zodat je ze op andere toestellen kunt openen.',
        'Bestellingen: om je print te maken en te leveren gebruiken we je naam, verzend- (en factuur)adres, e-mailadres, de inhoud van je bestelling, het printbestand van je ontwerp en de status van je betaling. Je e-mailadres gebruiken we voor orderbevestigingen, verzendinformatie en vragen over je bestelling — niet voor nieuwsbrieven, tenzij je daar apart om vraagt.',
        'Technische gegevens: zoals bij elke website ontvangen onze hosting en de diensten hieronder je IP-adres en browsergegevens wanneer je browser ze contacteert.',
      ] },
      { title: 'Rechtsgronden', paragraphs: [
        'We verwerken bestelgegevens om de overeenkomst met jou uit te voeren (AVG art. 6.1.b) en bewaren facturen en bestelgegevens om aan onze boekhoudkundige en fiscale verplichtingen te voldoen (art. 6.1.c). Technische gegevens en basisbeveiliging gebruiken we op grond van ons gerechtvaardigd belang bij een veilige website (art. 6.1.f). Ontwerpen bewaren in je account is deel van de dienst waar je om vraagt.',
      ] },
      { title: 'Wie je gegevens ontvangt', paragraphs: [
        'Print API (Print API B.V., Nederland) drukt, verpakt en verzendt je bestelling en beheert de betaalpagina. Print API ontvangt je bestelling, het printbestand, je naam, adres en e-mailadres, en geeft het adres door aan de vervoerder (zoals PostNL of DHL) voor de levering. Betalingen worden verwerkt door de betaaldienst van Print API; wij ontvangen nooit je kaart- of bankgegevens.',
        'Supabase levert de accountdatabase en de opslag van printbestanden. GitHub Pages host de website.',
        'Om kaarten te tekenen en plaatsen te vinden, contacteert je browser OpenFreeMap (stratengegevens), Amazon Web Services (hoogtegegevens), Open-Meteo, Nominatim en Photon (plaatsen zoeken via OpenStreetMap). Zij ontvangen de plaats of het gebied dat je opzoekt, niet je naam of bestelling.',
        'We verkopen geen persoonsgegevens en gebruiken geen advertentie- of analysetrackers.',
      ] },
      { title: 'Buiten de EU', paragraphs: [
        'Sommige diensten (zoals Supabase, GitHub en Amazon Web Services) kunnen gegevens buiten de Europese Economische Ruimte verwerken, ook in de Verenigde Staten. Dat gebeurt dan op basis van een adequaatheidsbesluit (zoals het EU-VS Data Privacy Framework) of modelcontractbepalingen. Vraag ons gerust de details.',
      ] },
      { title: 'Hoe lang we gegevens bewaren', paragraphs: [
        'Printbestanden worden uiterlijk 90 dagen na de levering van je bestelling verwijderd, tenzij je een probleem gemeld hebt dat we nog behandelen.',
        'Bestel- en factuurgegevens bewaren we 10 jaar, zoals de Belgische boekhoudwetgeving vereist. E-mails met ons bewaren we zolang nodig om je vraag te behandelen.',
        'Accountgegevens en bewaarde ontwerpen blijven tot je ze of je account verwijdert. Gegevens in je browser blijven tot je ze zelf wist.',
      ] },
      { title: 'Bewaard in je browser', paragraphs: [
        'Printmade bewaart een paar dingen in de lokale opslag van je browser zodat de site werkt zoals je verwacht: je taal, de voorbeeldlijst, ontwerpen die je zonder account bewaarde, je winkelmand, de bestellingen die je vanuit deze browser plaatste, en — alleen als je “gegevens onthouden” aanvinkt — je afrekengegevens. Ben je aangemeld, dan wordt ook je aanmeldsessie bewaard.',
        'Die zijn nodig voor functies die je gebruikt, dus een cookiebanner is niet nodig. Je kunt ze altijd verwijderen door de sitegegevens van deze site in je browser te wissen.',
      ] },
      { title: 'Je rechten', paragraphs: [
        `Je kunt vragen om je persoonsgegevens in te zien, te verbeteren, te verwijderen of een kopie te krijgen, om het gebruik te beperken, of bezwaar maken tegen verwerking op basis van gerechtvaardigd belang. Met een account kun je zelf een kopie van je gegevens downloaden en je account verwijderen via het accountmenu. Voor al het andere mail je ${B.email}. We antwoorden binnen een maand. We kunnen je vragen je identiteit te bevestigen, maar vragen nooit je wachtwoord.`,
        'Bestelgegevens die we wettelijk moeten bewaren, kunnen we niet vóór het einde van de bewaartermijn verwijderen, maar we gebruiken ze dan alleen nog voor dat doel.',
        'Je kunt klacht indienen bij de Gegevensbeschermingsautoriteit (gegevensbeschermingsautoriteit.be) of bij de toezichthouder in je eigen land.',
      ] },
      { title: 'Wijzigingen', paragraphs: [
        'We passen dit beleid aan wanneer de manier waarop we gegevens gebruiken verandert. De datum bovenaan toont de huidige versie; belangrijke wijzigingen kondigen we aan op de site.',
      ] },
    ],
  },
}
