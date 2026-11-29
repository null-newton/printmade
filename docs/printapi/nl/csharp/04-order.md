<!-- Bron: https://portal.printapi.nl/test/docs/section/order?l=CSharp&t=NL -->

[PHP](https://portal.printapi.nl/test/docs/section/order?l=PHP&t=NL) [C#](https://portal.printapi.nl/test/docs/section/order?l=CSharp&t=NL) [HTTP](https://portal.printapi.nl/test/docs/section/order?l=HTTP&t=NL)    

#### Bestellen 

 Je stuurt printopdrachten naar onze drukkerij in de vorm van bestellingen. Een bestelling bestaat uit één of meer producten en een verzendadres. Per product moet je één of meer bestanden aanleveren:  

- Boeken zijn altijd in PDF-formaat, omslag en binnenwerk apart 
- Producten zonder pagina's, zoals posters, mogen in PDF-, PNG- of JPEG-formaat 

 De precieze aanleverspecificaties van elk product zijn te vinden in [ onze productenlijst](https://portal.printapi.nl/test/manage/productoffers). De API controleert of je bestanden hieraan voldoen.    Bekijk ook zeker eens de [informatie in onze FAQ](https://www.printapi.nl/faq#aanleveren).    

##### Voorbeeld 

 Om een bestelling aan te maken POST je de bestelgegevens naar de API. Met het `client` object uit de [vorige stap](https://portal.printapi.nl/test/docs/section/auth?l=CSharp) is dat simpel. Wij geven hieronder een voorbeeld: je kunt de methode `_getOrderData()` aanpassen om data uit jouw app of website te gebruiken.  

```
var order = await client.Orders.PostAsync(_getOrderData());
```

```
private PrintApi.Input.Order _getOrderData()
{
    var item1 = new PrintApi.Input.Order.Item
    {
        ProductId = "boek_hc_a5_sta",
        PageCount = 32,
        Quantity = 1,

        Files = new PrintApi.Input.Order.Item.FileList
        {
            Cover = "https://www.printapi.nl/sample-book-a5-cover.pdf",
            Content = "https://www.printapi.nl/sample-book-a5-content.pdf",
        }
    };

    var address = new PrintApi.Input.Address
    {
        Name = "John Doe",
        Line1 = "Osloweg 75",
        PostCode = "9700 GE",
        City = "Groningen",
        Country = Country.NL
    };

    return new PrintApi.Input.Order
    {
        Email = "info@printapi.nl",

        Items = new[] { item1 },

        Shipping = new PrintApi.Input.Order.ShippingInfo
        {
            Address = address
        }
    };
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

 Wil je de bestelling en/of items je eigen ID's meegeven? Geef deze dan mee in een extra veld genaamd `"id"` (max. 36 tekens). Ook kun je een veld `"metadata"` toevoegen, waar je tot 1 kilobyte aan willekeurige gegevens in mag opslaan. [Zie de API reference voor details.](https://test.printapi.nl/v2/help/api?apiid=post-orders)    Je vindt je bestellingen terug in het [besteloverzicht](https://portal.printapi.nl/test/manage/orders).  

 Standaard is je bestelling in afwachting van betaling door jouw klant. Je kunt ook kiezen om zelf achteraf een factuur te ontvangen. Hierover meer in de stap [Betalen](https://portal.printapi.nl/test/docs/section/checkout?l=CSharp).    

---
