# Data model (PostgreSQL)

Designed from the wireframes. The authoritative DDL is [`backend/migrations/001_init.sql`](../backend/migrations/001_init.sql).

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ addresses : saves
  users ||--o{ cart_items : holds
  users ||--o{ wishlist_items : stars
  users ||--o{ reviews : writes
  users ||--o{ orders : places
  categories ||--o{ books : groups
  brands ||--o{ books : publishes
  writers ||--o{ books : authors
  books ||--o{ cart_items : in
  books ||--o{ wishlist_items : in
  books ||--o{ reviews : receives
  books ||--o{ order_items : sold_as
  orders ||--|{ order_items : contains
  coupons ||--o{ orders : discounts
```

| Screen / feature (wireframe) | Tables |
|---|---|
| Login, user authentication | `users`, `sessions` |
| Category sidebar (19 categories) | `categories` |
| Browse by brand, filters (language, format, price, sort), search | `brands`, `books`, `writers` |
| Recommended / Bestsellers / New Launches shelves | `books.shelf`, `order_items` (order-history based recommendations) |
| Product page: price, tentative delivery, rating, copies sold, about the writer, reviews, related reads | `books.delivery_days`, `writers.bio`, `reviews` |
| Add to cart, quantity | `cart_items` |
| Add to wishlist, My Wishlist, My Writers | `wishlist_items`, `writers` |
| Checkout: address form, use saved address | `addresses`, `orders.address` (snapshot) |
| Grand total: tax, delivery, coupon, discount, gift points | `orders.*_minor`, `coupons`, `users.gift_points` |
| Payment options: credit/debit card, UPI, wallet | `orders.payment_method`, `payment_reference`, `payment_last4` |
| Purchase confirmation, My Orders, Buy again, cancel within 48 hours | `orders`, `order_items`, `orders.status`, `cancelled_at` |

## Design decisions
- **Money** is stored as integer minor units (paise) to avoid floating-point rounding.
- **Passwords** are stored only as salted scrypt hashes; session tokens only as SHA-256 hashes.
- **Cards**: the full card number and CVV are never persisted; only the last four digits and the gateway reference.
- **Order snapshot**: prices, delivery days and the address are copied into the order so later catalogue/address edits do not rewrite history.
- **Integrity**: foreign keys, `CHECK` constraints (ratings 1-5, review length 100, quantity 1-20, valid enums/colours) enforce rules even if the API is bypassed.
