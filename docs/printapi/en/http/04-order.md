<!-- Bron: https://portal.printapi.nl/test/docs/section/order?l=HTTP&t=EN -->

[PHP](https://portal.printapi.nl/test/docs/section/order?l=PHP&t=EN) [C#](https://portal.printapi.nl/test/docs/section/order?l=CSharp&t=EN) [HTTP](https://portal.printapi.nl/test/docs/section/order?l=HTTP&t=EN)    

#### Order 

 Print jobs are submitted in the form of orders. An order consists of one or more products and a shipping address. For each product, you must supply one or more files:  

- Books are always in PDF format, cover and content as separate files 
- Products without pages, like posters, may also be supplied in PNG or JPEG format 

 The exact file specifications of each product can be found in [ our products list](https://portal.printapi.nl/test/manage/productoffers). The API will check if your files meet these specifications.    Be sure to check out the [ information in our FAQ](https://www.printapi.nl/faq#aanleveren).    

##### Example 

 To create an order, you must POST the order details to the API. We recommend supplying JSON data, but XML is [also supported](https://test.printapi.nl/v2/help/general). Make sure your *Content-Type* and *Accept* HTTP headers are set correctly.    URL: *https://test.printapi.nl/v2/orders*  Request: 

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

 **Special fields:**                              

| Name | Details |
|---|---|
| `"email"` | Optional: needed for e-mail confirmations, [if enabled](https://portal.printapi.nl/test/applications/configure) |
| item[`"productId"`] | Can be found in the [products list](https://portal.printapi.nl/test/manage/productoffers) |
| item[`"pageCount"`] | Needed only for books and photo prints |
| item[`"files"`] | Optional: you can also [upload files](https://portal.printapi.nl/test/docs/section/files) later |
| address[`"country"`] | An ISO 3166-1 alpha 2 [country code](https://test.printapi.nl/v2/help/resourcemodel?modelname=country) |

 Want to assign your own ID's to the order and/or its items? Just supply these in an extra field named `"id"` (max. 36 characters). You may also add a field named `"metadata"`, which allows up to 1 kilobyte of arbitrary data. [See the API reference for details.](https://test.printapi.nl/v2/help/api?apiid=post-orders)  Response: 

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
  "shippingAddress": {
    "name": "John Doe",
    "line1": "Osloweg 75",
    "postCode": "9700 GE",
    "city": "Groningen",
    "country": "NL"
  }
}
```

   You can view all of your orders [in your account](https://portal.printapi.nl/test/manage/orders).  

 By default, the order is awaiting payment from your customer. Alternatively, you can opt for a periodic invoice if you have your own payment system. We'll expand on this in the section [Payment](https://portal.printapi.nl/test/docs/section/checkout?l=HTTP).    

---
