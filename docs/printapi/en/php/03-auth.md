<!-- Bron: https://portal.printapi.nl/test/docs/section/auth?l=PHP&t=EN -->

Register for a [free test account](https://portal.printapi.nl/test/account/register) first.    [PHP](https://portal.printapi.nl/test/docs/section/auth?l=PHP&t=EN) [C#](https://portal.printapi.nl/test/docs/section/auth?l=CSharp&t=EN) [HTTP](https://portal.printapi.nl/test/docs/section/auth?l=HTTP&t=EN)    

#### Authentication 

 Print API is secured with OAuth 2.0. This means your app must identify itself before it can communicate with the API. This is called authentication. On this page, we'll walk through the authentication process.  

 **TIP:** Keep your API keys at hand. These are found on your [dashboard](https://portal.printapi.nl/test/applications).    

##### Example 

 If you use our [PHP library](https://portal.printapi.nl/test/home/libraries/php), just copy the following code and replace the *CLIENT_ID* and *SECRET* with your API keys. That's all! If you're not using PHP, take a look at our [HTTP sample](https://portal.printapi.nl/test/docs/section/auth?l=HTTP).  

```
$api = PrintApi::authenticate('CLIENT_ID', 'SECRET');
```

 The variable `$api` now contains an authenticated API client. You can use this API client to call Print API functions. For example:  

```
$orders = $api->get('/orders', array('limit' => 5));
```

  [ Next ** ](https://portal.printapi.nl/test/docs/section/order?l=PHP)
