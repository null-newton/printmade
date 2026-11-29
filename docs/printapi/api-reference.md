# Print API v2 – API reference (uit OpenAPI)

Bron: https://test.printapi.nl/v2/openapi/v2.json — volledige spec in `openapi-v2.json`.

Servers: https://test.printapi.nl/v2

## Endpoints


### POST /checkout/{code}

Set up checkout for an order.

- `code` (path, verplicht): A unique checkout code.
- body `application/json`: None
- body `text/json`: None
- body `application/xml`: None
- body `text/xml`: None
- 201: Created → CheckoutOut
- 400: Bad Request → ErrorOut
- 403: Forbidden → ErrorOut
- 404: Not Found → ErrorOut

### GET /checkout/{code}

Get the checkout status of an order.

- `code` (path, verplicht): A unique checkout code.
- 200: OK → CheckoutOut
- 400: Bad Request → ErrorOut
- 403: Forbidden → ErrorOut
- 404: Not Found → ErrorOut

### POST /coupons/quote

Request a quote for a coupon code.

- body `application/json`: CouponIn
- body `text/json`: CouponIn
- body `application/xml`: CouponIn
- body `text/xml`: CouponIn
- 200: OK → CouponQuoteOut
- 400: Bad Request → ErrorOut

### GET /orders/{id}

Get a single order by ID.

- `id` (path, verplicht): The order ID.
- 200: OK → OrderOut
- 404: Not Found → ErrorOut

### GET /orders

Get all orders, sorted newest to oldest.

- `offset` (query): The number of orders to skip.
- `limit` (query): The max number of orders to return.
- 200: OK → OrderListOut
- 400: Bad Request → ErrorOut

### POST /orders

Place an order for one or more products.

- body `application/json`: OrderIn
- body `text/json`: OrderIn
- body `application/xml`: OrderIn
- body `text/xml`: OrderIn
- 201: Created → OrderOut
- 400: Bad Request → ErrorOut

### GET /orders/{id}/status

Get only the status of a single order by ID.

- `id` (path, verplicht): The order ID.
- 200: OK → OrderStatusOut
- 404: Not Found → ErrorOut

### POST /orders/{id}/cancellation

Request cancellation of an order.

Behaves like cancelling the order from the manage portal. If the order can still be cancelled
it is cancelled immediately; otherwise a cancellation request is recorded and resolved
asynchronously. Orders that have already shipped cannot be cancelled.

- `id` (path, verplicht): The order ID.
- body `application/json`: None
- body `text/json`: None
- body `application/xml`: None
- body `text/xml`: None
- 200: OK → CancellationResponseOut
- 404: Not Found → ErrorOut
- 409: Conflict → ErrorOut

### GET /orders/{id}/cancellation

Get the current cancellation status of an order.

- `id` (path, verplicht): The order ID.
- 200: OK → CancellationResponseOut
- 404: Not Found → ErrorOut

### POST /orders/{id}/shipping-address-change

Request a change of the shipping address of an order.

Behaves like changing the shipping address from the manage portal. If the order has not yet
been sent to production the address is changed immediately; otherwise a change request is
recorded and resolved asynchronously. The country of the shipping address cannot be changed.
Orders that have already shipped or were cancelled cannot have their address changed. A new
request replaces any earlier request.

- `id` (path, verplicht): The order ID.
- body `application/json`: ShippingAddressChangeRequestIn
- body `text/json`: ShippingAddressChangeRequestIn
- body `application/xml`: ShippingAddressChangeRequestIn
- body `text/xml`: ShippingAddressChangeRequestIn
- 200: OK → ShippingAddressChangeStatusOut
- 400: Bad Request → ErrorOut
- 404: Not Found → ErrorOut
- 409: Conflict → ErrorOut

### GET /orders/{id}/shipping-address-change

Get the current shipping address change status of an order.

- `id` (path, verplicht): The order ID.
- 200: OK → ShippingAddressChangeStatusOut
- 404: Not Found → ErrorOut

### GET /products

Get all products, sorted by name (A-Z).

- `offset` (query): The number of products to skip.
- `limit` (query): The max number of products to return.
- `includeDetails` (query): Return the full product, as returned by `GET /products/{id}`, for every entry. A lower max number of
products applies.
- 200: OK. With `includeDetails=true`, every entry is the full product as returned by `GET /products/{id}`. 
- 400: Bad Request → ErrorOut

### GET /products/{id}

Get a single product by ID.

- `id` (path, verplicht): The product ID.
- 200: OK → ProductOut
- 404: Not Found → ErrorOut

### POST /shipping/quote

Request a shipping costs quote.

- body `application/json`: ShipmentIn
- body `text/json`: ShipmentIn
- body `application/xml`: ShipmentIn
- body `text/xml`: ShipmentIn
- 200: OK → ShippingQuoteOut
- 400: Bad Request → ErrorOut

### GET /sync/statuses

Get all status updates since a specific date/time.

- `since` (query): The start date/time, inclusive. Max. 7 days ago.
- 200: OK → OrderStatusUpdateListOut
- 400: Bad Request → ErrorOut

### POST /files/{code}

Upload a print file for an order.

- `code` (path, verplicht): The order ID.
- body `application/pdf`: string
- body `image/png`: string
- body `image/jpeg`: string
- body `multipart/form-data`: object
- 200: OK → UploadResultOut
- 400: Bad Request → ErrorOut
- 403: Forbidden → ErrorOut
- 404: Not Found → ErrorOut
- 409: Conflict → ErrorOut

## Schemas


### AddressIn



- `company`: ['null', 'string'] — 
- `name`: ['null', 'string'] (verplicht) — 
- `line1`: ['null', 'string'] (verplicht) — 
- `line2`: ['null', 'string'] — 
- `postCode`: ['null', 'string'] (verplicht) — 
- `city`: ['null', 'string'] (verplicht) — 
- `state`: ['null', 'string'] — 
- `country`: Country (verplicht) — 
- `phone`: ['null', 'string'] — 

### AddressOut



- `company`: ['null', 'string'] — 
- `name`: string (verplicht) — 
- `line1`: string (verplicht) — 
- `line2`: ['null', 'string'] — 
- `postCode`: string (verplicht) — 
- `city`: string (verplicht) — 
- `state`: ['null', 'string'] — 
- `country`: Country — 
- `phone`: ['null', 'string'] — 

### BillingIn



- `address`:  — 

### BillingOut



- `address`:  — 

### CancellationRequestIn



- `reason`: ['null', 'string'] — 

### CancellationResponseOut



- `status`: CancellationStatus — 
- `reason`: ['null', 'string'] — 

### CancellationStatus




### ChangeShippingAddressStatus




### CheckoutIn



- `returnUrl`: string (verplicht) — 
- `billing`:  — 
- `billingAddress`:  — 

### CheckoutOut



- `amount`: ['number', 'string'] — 
- `status`: PaymentStatus — 
- `paymentUrl`: string (verplicht) — 
- `returnUrl`: string (verplicht) — 
- `billing`: BillingOut (verplicht) — 
- `tax`: ['null', 'number', 'string'] — 

### Country




### CouponIn



- `code`: string (verplicht) — 
- `productsAmount`: ['null', 'number', 'string'] — 
- `shippingAmount`: ['null', 'number', 'string'] — 

### CouponQuoteOut



- `expirationDateTime`: FixedFormatDateTime — 
- `state`: CouponState — 
- `type`: CouponType — 
- `scope`: CouponScope — 
- `percentage`: ['null', 'integer', 'string'] — 
- `amount`: ['null', 'number', 'string'] — 
- `calculated`: ['null', 'number', 'string'] — 

### CouponScope




### CouponState




### CouponType




### ErrorFieldOut



- `key`: string (verplicht) — 
- `errors`: array (verplicht) — 

### ErrorOut



- `message`: string (verplicht) — 
- `hint`: string (verplicht) — 
- `url`: ['null', 'string'] — 
- `fields`: ['null', 'array'] — 

### FileStatus




### FileType




### FixedFormatDateTime




### InvoiceEntryOut



- `cost`: ['number', 'string'] — 
- `taxes`: array (verplicht) — 

### InvoiceEntryTaxOut



- `rate`: ['number', 'string'] — 
- `amount`: ['number', 'string'] — 
- `calculatedOver`: ['null', 'number', 'string'] — 

### InvoiceOut



- `production`: InvoiceEntryOut (verplicht) — 
- `shipping`: InvoiceEntryOut (verplicht) — 
- `handling`: InvoiceEntryOut (verplicht) — 
- `discount`: InvoiceEntryOut (verplicht) — 
- `total`: InvoiceEntryOut (verplicht) — 

### InvoicingState




### OrderIn



- `id`: ['null', 'string'] — 
- `email`: ['null', 'string'] — 
- `username`: ['null', 'string'] — 
- `productionSpeed`: ProductionSpeed — 
- `items`: ['null', 'array'] (verplicht) — 
- `shipping`:  — 
- `coupon`: ['null', 'string'] — 
- `metadata`: ['null', 'string'] — 
- `shippingAddress`:  — 

### OrderItemFileListEntryOut



- `status`: FileStatus — 
- `downloadUrl`: ['null', 'string'] — 
- `uploadUrl`: ['null', 'string'] — 

### OrderItemFileListIn



- `content`: ['null', 'string'] — 
- `cover`: ['null', 'string'] — 
- `output`: ['null', 'string'] — 
- `outputType`: ['null', 'string'] — 
- `snapshotId`: ['null', 'string'] — 

### OrderItemFileListOut



- `content`: OrderItemFileListEntryOut (verplicht) — 
- `cover`:  — 

### OrderItemIn



- `id`: ['null', 'string'] — 
- `productId`: string (verplicht) — 
- `title`: ['null', 'string'] — 
- `pageCount`: ['null', 'integer', 'string'] — 
- `quantity`: ['integer', 'string'] — 
- `files`:  — 
- `options`: ['null', 'array'] — 
- `retail`: ['null', 'number', 'string'] — 
- `retailPrice`: ['null', 'number', 'string'] — 
- `metadata`: ['null', 'string'] — 

### OrderItemOptionIn



- `id`: string (verplicht) — 
- `value`: string (verplicht) — 

### OrderItemOptionOut



- `id`: string (verplicht) — 
- `value`: string (verplicht) — 
- `name`: string (verplicht) — 

### OrderItemOut



- `id`: string (verplicht) — 
- `productId`: string (verplicht) — 
- `title`: ['null', 'string'] — 
- `pageCount`: ['integer', 'string'] — 
- `quantity`: ['integer', 'string'] — 
- `retail`: ['null', 'number', 'string'] — 
- `files`: OrderItemFileListOut (verplicht) — 
- `options`: array (verplicht) — 
- `metadata`: ['null', 'string'] — 

### OrderListEntryOut



- `id`: string (verplicht) — 
- `dateTime`: FixedFormatDateTime — 
- `email`: ['null', 'string'] — 
- `username`: ['null', 'string'] — 
- `status`: OrderStatus — 
- `url`: string (verplicht) — 

### OrderListOut



- `count`: ['integer', 'string'] — 
- `offset`: ['integer', 'string'] — 
- `limit`: ['integer', 'string'] — 
- `results`: array (verplicht) — 

### OrderOut



- `id`: string (verplicht) — 
- `dateTime`: FixedFormatDateTime (verplicht) — 
- `status`: OrderStatus (verplicht) — 
- `trackingUrl`: ['null', 'string'] — 
- `email`: ['null', 'string'] — 
- `username`: ['null', 'string'] — 
- `productionSpeed`: ProductionSpeed (verplicht) — 
- `checkout`:  — 
- `items`: array (verplicht) — 
- `metadata`: ['null', 'string'] — 
- `shipping`: ShippingOut (verplicht) — 
- `invoice`: InvoiceOut (verplicht) — 
- `invoicingState`: InvoicingState (verplicht) — 

### OrderStatus




### OrderStatusOut



- `order`: OrderStatus — 
- `payment`:  — 

### OrderStatusUpdateListEntryOut



- `id`: string (verplicht) — 
- `status`: OrderStatus — 
- `dateTime`: FixedFormatDateTime — 

### OrderStatusUpdateListOut



- `since`: FixedFormatDateTime — 
- `results`: array (verplicht) — 

### PaymentStatus




### PriceOut



- `base`: ['number', 'string'] — 
- `perExtraPage`: ['number', 'string'] — 

### ProductFileOut



- `id`: string (verplicht) — 
- `height`: ['number', 'string'] — 
- `width`: ['number', 'string'] — 
- `bleed`: ['number', 'string'] — 
- `accepts`: array — 

### ProductionSpeed




### ProductionTimeOut



- `speed`: ProductionSpeed — 
- `days`: ['integer', 'string'] — 
- `limitHour`: ['integer', 'string'] — 

### ProductListEntryOut



- `id`: string (verplicht) — 
- `name`: string (verplicht) — 
- `url`: string (verplicht) — 

### ProductListOut



- `count`: ['integer', 'string'] — 
- `offset`: ['integer', 'string'] — 
- `limit`: ['integer', 'string'] — 
- `results`: array (verplicht) — 

### ProductOptionChoiceOut



- `value`: string (verplicht) — 
- `name`: string (verplicht) — 
- `cost`: PriceOut (verplicht) — 
- `checkout`:  — 

### ProductOptionOut



- `id`: string (verplicht) — 
- `default`: string (verplicht) — 
- `label`: string (verplicht) — 
- `choices`: array — 

### ProductOut



- `id`: string (verplicht) — 
- `name`: string (verplicht) — 
- `category`: string (verplicht) — 
- `taxRate`: ['number', 'string'] — 
- `cost`: PriceOut (verplicht) — 
- `checkout`:  — 
- `minQuantity`: ['integer', 'string'] — 
- `maxQuantity`: ['integer', 'string'] — 
- `hasVariablePageCount`: boolean — 
- `fixedPageCount`: ['null', 'integer', 'string'] — 
- `minPageCount`: ['integer', 'string'] — 
- `maxPageCount`: ['integer', 'string'] — 
- `pageCountIncrement`: ['null', 'integer', 'string'] — 
- `paperThickness`: ['null', 'number', 'string'] — 
- `options`: ['null', 'array'] — 
- `files`: ['null', 'array'] — 
- `productionTimeInDays`: ['null', 'integer', 'string'] — 
- `productionTimes`: ['null', 'array'] — 
- `quantityDiscounts`: ['null', 'array'] — 

### ProductWithDetailsListOut



- `count`: ['integer', 'string'] — 
- `offset`: ['integer', 'string'] — 
- `limit`: ['integer', 'string'] — 
- `results`: array (verplicht) — 

### QuantityDiscountOut



- `quantity`: ['integer', 'string'] — 
- `percentage`: ['number', 'string'] — 

### ShipmentIn



- `state`: ['null', 'string'] — 
- `country`: Country (verplicht) — 
- `preference`: ShippingPreference — 
- `items`: array — 

### ShipmentItemIn



- `productId`: ['null', 'string'] (verplicht) — 
- `pageCount`: ['null', 'integer', 'string'] — 
- `quantity`: ['integer', 'string'] — 

### ShippingAddressChangeRequestIn



- `company`: ['null', 'string'] — 
- `name`: ['null', 'string'] (verplicht) — 
- `line1`: ['null', 'string'] (verplicht) — 
- `line2`: ['null', 'string'] — 
- `postCode`: ['null', 'string'] (verplicht) — 
- `city`: ['null', 'string'] (verplicht) — 
- `state`: ['null', 'string'] — 
- `phone`: ['null', 'string'] — 

### ShippingAddressChangeStatusOut



- `status`: ChangeShippingAddressStatus — 
- `address`:  — 

### ShippingIn



- `preference`: ShippingPreference — 
- `address`:  — 

### ShippingMethodOut



- `name`: string (verplicht) — 
- `isTrackable`: boolean — 

### ShippingOut



- `method`: ShippingMethodOut (verplicht) — 
- `address`: AddressOut (verplicht) — 

### ShippingPreference




### ShippingQuoteOut



- `shipping`: ['number', 'string'] — 
- `handling`: ['number', 'string'] — 
- `taxRate`: ['number', 'string'] — 
- `payment`: ['number', 'string'] — 
- `method`: ShippingMethodOut (verplicht) — 

### UploadResultOut



- `fileName`: string (verplicht) — 
- `fileType`: FileType — 
