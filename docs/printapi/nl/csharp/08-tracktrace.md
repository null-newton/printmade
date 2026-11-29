<!-- Bron: https://portal.printapi.nl/test/docs/section/tracktrace?l=CSharp&t=NL -->

[PHP](https://portal.printapi.nl/test/docs/section/tracktrace?l=PHP&t=NL) [C#](https://portal.printapi.nl/test/docs/section/tracktrace?l=CSharp&t=NL) [HTTP](https://portal.printapi.nl/test/docs/section/tracktrace?l=HTTP&t=NL)    

#### Track & Trace 

 Worden je bestellingen verstuurd per pakketpost? Als de status van een bestelling verandert naar *Shipped*, maakt de API indien mogelijk direct een Track & Trace URL van onze verzendpartner beschikbaar. Op deze URL kan je klant de zending online volgen.  

```
var order = await client.Orders.GetAsync(id);

if (order.Status == OrderStatus.Shipped)
{
    Console.WriteLine("Bestelling verzonden!");

    if (!string.IsNullOrEmpty(order.TrackingUrl))
    {
        Console.WriteLine("Track & Trace: " + order.TrackingUrl);
    }
}
```

 Het kan voorkomen dat de Track & Trace URL niet meteen beschikbaar is. Wij raden dus aan om *altijd* te controleren of het veld `trackingUrl` aanwezig is.  [ Volgende ** ](https://portal.printapi.nl/test/docs/section/shipping?l=CSharp)
