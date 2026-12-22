# PAYNTTAX: Units, Pricing & Returns — Complete Guide (A to Z)

Follow one example from an empty item to the last return. Each step ends with a **Check** so you know it worked.

> **Our story:** Your shop buys Biscuit from a supplier and sells it to Ravi, a bulk buyer. Some packets come back. Some go back to the supplier.

## Before you start (read this first)

- This software is your shop's notebook. It records what you **buy**, what you **sell** and what **comes back**.
- The **menu** is the row of pictures on the left side. "Purchase → Units, Pricing & Returns" means: click **Purchase**, then click **Units, Pricing & Returns**.
- A word in a grey box, such as `Save`, is a button. Click it once.
- Text like `Biscuit` is something you type or choose.
- **Stock** means how many you have. **Bill** and **invoice** mean the same thing.
- **GST** is the tax. "Without tax" is the price before tax is added.
- Do one step at a time. If the **Check** at the end is not true, stop and ask your senior.
- Practise with test names first. Bills you save are real records.

## The whole working flow

```text
Turn on features (once)
↓
Create stock locations → item with units → supplier → customer
↓
Purchase the stock (with freight)
↓
Set the customer price list
↓
Sell (normal price)
↓
Sell below minimum → approval
↓
Customer return → receive the goods
↓
Return to supplier
```

## Words you need

| Word | Meaning |
|---|---|
| Item | A thing you sell, such as Biscuit. |
| Base unit | The smallest unit stock is counted in: Packet. |
| Other unit | A bigger pack: 1 Box = 24 Packets. |
| Stock location | Where goods are kept. |
| Price list | Special prices for chosen customers. |
| Minimum price | The lowest price allowed without permission. |
| Landed cost | Goods price plus freight. |
| Admin | The owner login. Sets up and approves. |
| Cashier | A staff login that makes bills. |

## Step 0. Turn on the features (Admin, once)

> **What you do:** You switch on the four extra tools.
>
> **Why:** A tool that is off does not appear on the screen.

1. Open **Purchase → Units, Pricing & Returns**.
2. Under **Inventory features** press `Turn on` for all four: Minimum selling price approval, Customer price lists, Sales return goods receipts, Landed cost on purchases.

> **Check:** All four buttons now read "Turn off". That means they are on. If a feature cannot be turned on, ask your software provider to enable it.

## Step 1. Create stock locations

> **What you do:** You give names to the places where goods are kept.
>
> **Why:** The computer must know where each packet is. Damaged goods must stay apart from good ones.

1. **Inventory → Stock Location** → `Create`.
2. Create `IN Store` for goods you can sell (skip if it exists). Save.
3. Create `Damaged Store` with Stock Purpose **Damaged**. Save.

> **Check:** Both names appear in the list.

## Step 2. Create the item with its units

> **What you do:** You tell the computer about Biscuit: it is sold as one Packet or as one Box.
>
> **Why:** A Box holds 24 Packets. When you sell 1 Box, the computer removes 24 Packets from stock by itself.

1. **Inventory → Item** → `Create`. The form has three tabs.
2. **1. Details & base unit:** Item Type `Product`, Product Name `Biscuit`, Base Unit `Packet`. In Pricing enter the selling price `10` and GST `12%`. `NEXT`
3. **2. Units:** `Add unit` → Unit `Box`, Conversion mode `Fixed`, Factor `24`, tick **Buy** and **Sell**, Sales price per unit `240`. `NEXT`
4. **3. Review & create:** check the details and create the item.

| Conversion mode | Use it when | Example |
|---|---|---|
| Fixed | The pack size never changes. | 1 Box = 24 Packets |
| Editable | There is a usual size that can change on a bill. | 1 Bag is usually 25 Kg |
| Variable | The size is typed on every line. | A bundle of any length |

> **Check:** Biscuit is in the item list with base unit Packet.

## Step 3. Create the supplier and the customer

> **What you do:** You save the name of who you buy from and who you sell to.
>
> **Why:** Every bill needs a name. The **supplier** sells to your shop. The **customer** buys from your shop.

1. **Inventory → Supplier** → `Create` → name `ABC Traders` → save.
2. **Inventory → Customer** → `Create` → name `Ravi` → save.

## Step 4. Purchase the stock, with freight

> **What you do:** You record the goods that arrived at your shop.
>
> **Why:** Stock goes up only after this. **Freight** means the transport charge.

1. **Purchase** page → supplier `ABC Traders`, their invoice number.
2. Add Biscuit: 240 Packets at ₹7.50 = ₹1,800. Stock location `IN Store`.
3. Totals box → **Landed cost (freight)** → Amount `120` → Allocate **By quantity**.
4. `Preview allocation` → if correct, `Save`.

| Calculation (purchase tax left out) | Value |
|---|---|
| Goods | ₹1,800 |
| Freight on the same bill | ₹120 |
| Real cost | ₹1,920 |
| Cost per Packet (1,920 ÷ 240) | **₹8.00** |

**With two items** the freight is shared. Example: ₹30 freight; A = 10 pieces worth ₹80, B = 5 pieces worth ₹120.

| Method | Split by | A gets | B gets |
|---|---|---|---|
| By quantity | pieces 10 : 5 | ₹20 | ₹10 |
| By value | value 80 : 120 | ₹12 | ₹18 |

> Freight must be on the same supplier bill, without tax. A separate transporter bill is not supported. Check the preview before saving.

> **Check:** IN Store has **240 Packets** (10 Boxes).

## Step 5. Make the price list for Ravi

> **What you do:** You give Ravi his own cheaper prices.
>
> **Why:** You do not have to remember them. The computer fills them in when you choose Ravi.

1. **Units, Pricing & Returns → Price lists**.
2. Name `Wholesale`, leave **Prices include tax** unticked → `Add list`.
3. Open the list → Biscuit, Packet: price `9`, minimum `8` → `Save price`.
4. Biscuit, Box: price `200`, minimum `192` → `Save price`.
5. Choose customer `Ravi` and list `Wholesale` → `Assign`.

Which price is used: the customer's list first, then the default list, then the item's normal price. A tax-excluded list works only on **Tax Excluded** bills. No Box minimum entered? Packet minimum × 24 is used.

## Step 6. Sell to Ravi (normal sale)

> **What you do:** You make a bill for Ravi.
>
> **Why:** Stock goes down when the bill is saved.

Suppose a 10% offer is running on Biscuit (offers are made on **Inventory → Offers & Combos**).

1. **Sales** → new invoice → customer `Ravi`, Tax Excluded.
2. Biscuit, unit `Packet`, Qty `10`. Stock location `IN Store`.
3. `Save`.

| 10 Packets | Amount |
|---|---|
| Price list: 10 × ₹9 | ₹90.00 |
| Offer 10% | − ₹9.00 |
| Without tax (₹8.10 each, above minimum ₹8) | ₹81.00 |
| GST 12% | + ₹9.72 |
| Bill total | **₹90.72** |

**Using POS instead:** choose the customer first. The item card shows the normal price, but the cart shows the list price.

> **Check:** The bill saves without asking for approval. IN Store: **230 Packets**.

## Step 7. Sell below the minimum (needs approval)

> **What you do:** You try to sell a Box cheaper than the owner allows. You must ask first.
>
> **Why:** This stops staff from selling at a loss.

### Make the cashier login (Admin, once)

1. **Inventory → Employee**: create the person. This is a record, not a login.
2. **Inventory → Users**: username, password, branch, select that employee.
3. Give the permission **Sales (Invoice)**.
4. The cashier signs in with **Staff member? Sign in with company email**: company email, username, password.

### The sale

1. **Cashier:** Sales invoice → Ravi, Biscuit, `Box`, Qty `1`. If Stock Location is empty, open More Info and choose `IN Store`.
2. **Cashier:** `Check prices` → give the reason → `Request approval`. Keep the screen open.
3. **Admin:** Units, Pricing & Returns → Below-minimum price requests → Pending → `Approve` or `Reject`.
4. **Cashier:** `Refresh` → if approved, `Save`.

| 1 Box | Amount |
|---|---|
| Price list | ₹200.00 |
| Offer 10% | − ₹20.00 |
| Without tax (below minimum ₹192) | **₹180.00** |
| GST 12% | + ₹21.60 |
| Bill total | ₹201.60 |

| Status | Meaning |
|---|---|
| PENDING | Waiting for a decision. |
| APPROVED | The bill can be saved. |
| REJECTED | The bill cannot be saved at this price. |
| CONSUMED | Used. Cannot be used again. |

> Nobody can approve their own request, not even the Admin. So the request must come from the cashier login. An approval also stops working if the price or quantity changes, or the day changes.

> **Check:** After approval the bill saves. IN Store: **206 Packets** (one Box = 24 left).

## Step 8. Ravi returns goods (Sales Return)

> **What you do:** Ravi brings goods back. You check them and put each one in the right place.
>
> **Why:** Good ones can be sold again. Damaged ones cannot.

Ravi returns the 10 Packets from Step 6: 7 are good, 2 are damaged and 1 he never brings.

1. **Report → Sales Report** → press **↩** on that bill.
2. Tick **Receive goods after inspection** → Return Qty `10` → `Save Return`. Note the return ID.
3. Units, Pricing & Returns → **Receive returned goods** → enter the ID → `Open`.
4. Qty `7`, Good, `IN Store` → `Record receipt`.
5. Qty `2`, Damaged, `Damaged Store` → `Record receipt`.
6. Credit only `1` → `Save`.

| After | IN Store | Damaged Store |
|---|---|---|
| Return saved (no stock yet) | 206 | 0 |
| 7 Good received | 213 | 0 |
| 2 Damaged received | 213 | 2 |
| 1 Credit only (never comes back) | 213 | 2 |

The money is recorded when the return is saved. The receipt only moves stock.

**Wrong receipt?** Open the return, go to Receipt history, press `Reverse` and then OK. The stock is taken out again.

> If you forget the tick, all 10 go into IN Store at once. Items with batch or serial numbers cannot use goods receipts.

> **Check:** IN Store **213**, Damaged Store **2**.

## Step 9. Return goods to the supplier (Purchase Return)

> **What you do:** You send goods back to ABC Traders.
>
> **Why:** Your stock goes down and you owe the supplier less.

1. **Report → Purchase Report**. Set the From and To dates to include the purchase.
2. Press **↩** on the ABC Traders bill.
3. Return Qty `24` Packets from IN Store → check the total → `Save`.

The supplier credits the goods price: 24 × ₹7.50 = **₹180**. The freight is not refunded.

> **Check:** IN Store **189 Packets**.

## The whole story in one table

| Step | IN Store | Damaged |
|---|---|---|
| 4. Purchase | 240 | 0 |
| 6. Sell 10 Packets | 230 | 0 |
| 7. Sell 1 Box | 206 | 0 |
| 8. Customer return received | 213 | 2 |
| 9. Return to supplier | 189 | 2 |

## If something goes wrong

| Problem | What to do |
|---|---|
| List price does not appear | Is the list assigned to this customer? Is the bill Tax Excluded? |
| Save cannot be pressed | Read the red message. Choose Stock Location. Check the stock quantity. |
| "Below minimum" blocks the bill | Request approval, or raise the price. |
| "A request cannot be approved or rejected by the person who made it" | Send the request from the cashier login, then decide as Admin. |
| "This return was restocked when it was posted" | The tick was missed. The stock is already added. |
| No Landed cost row | The feature is off. Ask the Admin. |
| Reverse does nothing | Press OK on the confirm box. Use Chrome or Edge. |

## Not available yet

- Below-minimum approval on Service Invoice.
- Below-minimum approval for bundle or combo lines.
