---
description: Test the full End-to-End Payment and Refund Simulation
---

# Payment & Refund Simulation Walkthrough

This workflow guides you through the newly simulated financial lifecycle.

## 1. Checkout & Payment Simulation
1.  Open **Checkout Page** (`page2-checkout.html`).
2.  Add items to your cart, set shipping/fees.
3.  Scroll to the **Payment Method** section.
4.  Select a gateway (e.g., **Tap** or **Tamara**).
5.  Choose a **Simulation Outcome**:
    *   **Success**: Will create a "Paid" order and open the Refund Window (14 days).
    *   **Failed**: Will create a "Payment Failed" order. You can enter a failure reason.
    *   **Pending**: Will create a "Payment Pending" order.
6.  Click **Place Order**.
    *   On Success/Pending, you will be redirected to the Refunds Page.

## 2. Refunds & Pending Balances
1.  Open **Refunds Page** (`page3-refunds.html`).
    *   It should automatically load the *Last Order*.
    *   Verify the "Loaded" pill says "Latest Order".
2.  Check the **Pending Balances** box (new feature):
    *   If the order is "Paid" and within 14 days, you should see:
        *   **Admin Pending Comm.** (Orange)
        *   **Seller Pending Payout** (Blue)
        *   Status: "Refund Window Active".
3.  **Simulate Partial Refund**:
    *   In the items table, enter a "Refund Qty" for an item.
    *   Notice how the "Pending Balances" decrease accordingly (proportional adjustment).
4.  **Export Data**:
    *   Click "Download CSV" to see the detailed breakdown including refund splits.

## 3. Audit Logs
1.  Click **"سجل النظام" (System Logs)** in the top navigation.
2.  This will download a JSON file containing all tracked events (Order Placed, Payment Failed, Page Views, etc.) with Trace IDs.

## Data verification
- **Orders**: Stored in `material_finance_orders_v2` (localStorage).
- **Logs**: Stored in `material_finance_logs_v2` (localStorage).
