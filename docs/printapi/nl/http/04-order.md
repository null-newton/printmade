<!-- Bron: https://portal.printapi.nl/test/docs/section/order?l=HTTP&t=NL -->

[PHP](https://portal.printapi.nl/test/docs/section/order?l=PHP&t=NL) [C#](https://portal.printapi.nl/test/docs/section/order?l=CSharp&t=NL) [HTTP](https://portal.printapi.nl/test/docs/section/order?l=HTTP&t=NL)    

#### Bestellen 

 Je stuurt printopdrachten naar onze drukkerij in de vorm van bestellingen. Een bestelling bestaat uit één of meer producten en een verzendadres. Per product moet je één of meer bestanden aanleveren:  

- Boeken zijn altijd in PDF-formaat, omslag en binnenwerk apart 
- Producten zonder pagina's, zoals posters, mogen in PDF-, PNG- of JPEG-formaat 

 De precieze aanleverspecificaties van elk product zijn te vinden in [ onze productenlijst](https://portal.printapi.nl/test/manage/productoffers). De API controleert of je bestanden hieraan voldoen.    Bekijk ook zeker eens de [informatie in onze FAQ](https://www.printapi.nl/faq#aanleveren).    

##### Voorbeeld 

 Om een bestelling aan te maken POST je de bestelgegevens naar de API. Wij adviseren om de data aan te leveren als JSON, maar XML is [ook ondersteund](https://test.printapi.nl/v2/help/general). Let op dat je *Content-Type* en *Accept* headers goed staan.    URL: *https://test.printapi.nl/v2/orders*  Request: 

```
POST /v2/orders HTTP/1.1
Authorization: Bearer TOKEN
Accept: application/json
Content-Type: application/json

{
  "email": "info@printapi.nl",
  "items": [
    {
      "productId": "boek_hc_a5_sta",
      "pageCount": 32,
      "quantity": 1,
      "files": {
        "content": "https://www.printapi.nl/sample-book-a5-content.pdf",
        "cover": "https://www.printapi.nl/sample-book-a5-cover.pdf"
      }
    },
  ],
  "shipping": {
    "address": {
      "name": "John Doe",
      "line1": "Osloweg 75",
      "postCode": "9700 GE",
      "city": "Groningen",
      "country": "NL"
    }
  }
}
```

 **Velden met bijzonderheden:**                              

| Naam | Toelichting |
|---|---|
| `"email"` | Optioneel: voor e-mailbevestigingen, [als die zijn aangezet](https://portal.printapi.nl/test/applications/configure) |
| item[`"productId"`] | Te vinden in je [productenlijst](https://portal.printapi.nl/test/manage/productoffers) |
| item[`"pageCount"`] | Alleen nodig voor boeken en fotoprints |
| item[`"files"`] | Optioneel: je kunt ook naar de API [uploaden](https://portal.printapi.nl/test/docs/section/files) |
| address[`"country"`] | Een ISO 3166-1 alpha 2 [landcode](https://test.printapi.nl/v2/help/resourcemodel?modelname=country) |

 Wil je de bestelling en/of items je eigen ID's meegeven? Geef deze dan mee in een extra veld genaamd `"id"` (max. 36 tekens). Ook kun je een veld `"metadata"` toevoegen, waar je tot 1 kilobyte aan willekeurige gegevens in mag opslaan. [Zie de API reference voor details.](https://test.printapi.nl/v2/help/api?apiid=post-orders)  Response: 

```
HTTP/1.1 201 Created
Content-Type: application/json;charset=UTF-8
Content-Length: 746
Location: https://test.printapi.nl/v2/orders/83432183

{
  "id": "83432183",
  "status": "Created",
  "dateTime": "2015-10-21T12:53:06.9931422",
  "email": "info@printapi.nl",
  "items": [
    {
      "id": "07453",
      "productId": "boek_hardcover_a5_sta",
      "pageCount": 32,
      "quantity": 1,
      "files": {
        "content": {
          "status": "DownloadPending",
          "downloadUrl": "https://www.printapi.nl/sample-book-a5-content.pdf"
        },
        "cover": {
          "status": "DownloadPending",
          "downloadUrl": "https://www.printapi.nl/sample-book-a5-cover.pdf"
        }
      }
    }
  ],
  "shipping": {
    "method": {
      "name": "Brievenbuspakje",
      "isTrackable": true,
    },
    "address": {
      "name": "John Doe",
      "line1": "Osloweg 75",
      "postCode": "9700 GE",
      "city": "Groningen",
      "country": "NL"
    }
  }
}
```

   Je vindt je bestellingen terug in het [besteloverzicht](https://portal.printapi.nl/test/manage/orders).  

 Standaard is je bestelling in afwachting van betaling door jouw klant. Je kunt ook kiezen om zelf achteraf een factuur te ontvangen. Hierover meer in de stap [Betalen](https://portal.printapi.nl/test/docs/section/checkout?l=HTTP).    

---
