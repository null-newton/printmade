<!-- Bron: https://portal.printapi.nl/test/docs/section/order?l=CSharp&t=EN -->

[PHP](https://portal.printapi.nl/test/docs/section/order?l=PHP&t=EN) [C#](https://portal.printapi.nl/test/docs/section/order?l=CSharp&t=EN) [HTTP](https://portal.printapi.nl/test/docs/section/order?l=HTTP&t=EN)    

#### Order 

 Print jobs are submitted in the form of orders. An order consists of one or more products and a shipping address. For each product, you must supply one or more files:  

- Books are always in PDF format, cover and content as separate files 
- Products without pages, like posters, may also be supplied in PNG or JPEG format 

 The exact file specifications of each product can be found in [ our products list](https://portal.printapi.nl/test/manage/productoffers). The API will check if your files meet these specifications.    Be sure to check out the [ information in our FAQ](https://www.printapi.nl/faq#aanleveren).    

##### Example 

 To create an order, you must POST the order details to the API. Using the `client` object from the [previous step](https://portal.printapi.nl/test/docs/section/auth?l=CSharp), that's easy. We've provided an example below: you can alter the method `_getOrderData()` to use data from your app or website.  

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

 **Special fields:**                              

| Name | Details |
|---|---|
| `"email"` | Optional: needed for e-mail confirmations, [if enabled](https://portal.printapi.nl/test/applications/configure) |
| item[`"productId"`] | Can be found in the [products list](https://portal.printapi.nl/test/manage/productoffers) |
| item[`"pageCount"`] | Needed only for books and photo prints |
| item[`"files"`] | Optional: you can also [upload files](https://portal.printapi.nl/test/docs/section/files) later |
| address[`"country"`] | An ISO 3166-1 alpha 2 [country code](https://test.printapi.nl/v2/help/resourcemodel?modelname=country) |

 Want to assign your own ID's to the order and/or its items? Just supply these in an extra field named `"id"` (max. 36 characters). You may also add a field named `"metadata"`, which allows up to 1 kilobyte of arbitrary data. [See the API reference for details.](https://test.printapi.nl/v2/help/api?apiid=post-orders)    You can view all of your orders [in your account](https://portal.printapi.nl/test/manage/orders).  

 By default, the order is awaiting payment from your customer. Alternatively, you can opt for a periodic invoice if you have your own payment system. We'll expand on this in the section [Payment](https://portal.printapi.nl/test/docs/section/checkout?l=CSharp).    

---
