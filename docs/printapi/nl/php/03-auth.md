<!-- Bron: https://portal.printapi.nl/test/docs/section/auth?l=PHP&t=NL -->

Meld je eerst aan voor een [gratis testaccount](https://portal.printapi.nl/test/account/register).    [PHP](https://portal.printapi.nl/test/docs/section/auth?l=PHP&t=NL) [C#](https://portal.printapi.nl/test/docs/section/auth?l=CSharp&t=NL) [HTTP](https://portal.printapi.nl/test/docs/section/auth?l=HTTP&t=NL)    

#### Authenticatie 

 Print API is beveiligd met OAuth 2.0. Dat betekent dat je app zich eerst moet identificeren, voordat deze met de API kan praten. Dat noemen we authenticatie. Op deze pagina gaan we in op het authenticatieproces.  

 **TIP:** Houd je API keys bij de hand. Deze staan op je [dashboard](https://portal.printapi.nl/test/applications).    

##### Voorbeeld 

 Gebruik je onze [PHP library](https://portal.printapi.nl/test/docs/section/libraries?l=PHP), neem dan de volgende code over en vervang de *CLIENT_ID* en *SECRET* door jouw API keys. Dat is alles! Werk je in een taal waarvoor wij nog geen API client aanbieden, bekijk dan eens ons [HTTP voorbeeld](https://portal.printapi.nl/test/docs/section/auth?l=HTTP).  

```
$api = PrintApi::authenticate('CLIENT_ID', 'SECRET');
```

 Het variable `$api` bevat nu een geautoriseerde API client waarmee je de functies van Print API kunt aanroepen. Dat ziet er zo uit:  

```
$orders = $api->get('/orders', array('limit' => 5));
```

  [ Volgende ** ](https://portal.printapi.nl/test/docs/section/order?l=PHP)
