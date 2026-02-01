# Analysis & Implementation Plan: End-to-End Refund Lifecycle

## Root Cause Analysis
The previous iteration of the Refunds page functioned primarily as a **calculator** rather than a state-managing interface. While it correctly loaded order data and calculated potential refund amounts, it lacked the **Write-Back Mechanism** to:
1.  **Persist Refund Actions**: There was no "Submit Refund" button to commit changes to the database.
2.  **Update Order State**: The Order record remained in the "Paid" state indefinitely, never transitioning to "Partially Refunded" or "Refunded".
3.  **Track Inventory**: `refundedQty` was not tracked on the item level, meaning a user could theoretically refund the same item multiple times in the simulation.

## Data Flow Diagram
```mermaid
sequenceDiagram
    participant User
    participant Checkout
    participant Database (localStorage)
    participant RefundsPage
    
    User->>Checkout: Place Order (Pay)
    Checkout->>Database: Create Order (Status: "Paid", Items: [{qty: N, refunded: 0}])
    Checkout->>Database: Log "ORDER_PLACED"
    
    User->>RefundsPage: View Page
    RefundsPage->>Database: Load Last Order
    RefundsPage->>User: Show Items (Max Refundable = Qty - Refunded)
    
    User->>RefundsPage: Enter Refund Qty & Reason
    User->>RefundsPage: Click "Process Refund"
    
    RefundsPage->>RefundsPage: Validate (Qty > 0, Window Open)
    RefundsPage->>Database: 1. Create Refund Record (ID, Linked Items, Amounts)
    RefundsPage->>Database: 2. Update Order Record (Increment refundedQty, Update Status)
    RefundsPage->>Database: 3. Log "REFUND_COMPLETED"
    
    RefundsPage->>User: Show Success & Refresh Data
    RefundsPage->>User: Pending Balances Decreased
```

## Implementation Plan

### 1. Single Source of Truth Enforcement
- **Reader**: Ensure `page3-refunds.html` always reloads the *latest* state of the order from `localStorage` before processing (Optimistic Concurrency Control simulation).
- **Writer**: Implement atomic-like updates to the Order object.

### 2. Refund Actions & State Transitions
- **Button**: Add a "Process Refund / اعتماد الاسترجاع" button to the UI.
- **Logic**:
    - Iterate through lines with `refundQty > 0`.
    - Verify explicitly that `refundQty + existingRefundedQty <= originalQty`.
    - Create a `Refund` object: `{ id: "REF_...", orderId: "...", items: [...], totalGross: ... }`.
    - Update `Order` object:
        - Update `item.refundedQty`.
        - Update `order.status`:
            - If `totalRefunded == totalOriginal` -> "Refunded"
            - If `totalRefunded > 0` -> "Partially Refunded"
    - Save both records.

### 3. UI Improvements
- **Visual Feedback**: Show "Previously Refunded" counts in the table.
- **Validation**: Block refunds if `refundQty = 0` or if the order is already fully refunded.
- **Empty State**: Clearer message if no eligible order is found.

### 4. Logging (Mandatory)
- Add `REFUND_REQUESTED` and `REFUND_COMPLETED` events with full metadata (refund ID, amount, actor).

## Required Changes
1.  **`utils.js`**: Verify/Add `saveRefund` helper.
2.  **`page3-refunds.html`**:
    - Add "Process Refund" button.
    - Implement `processRefund()` function.
    - Update `buildLinesFromCheckout` to account for `item.refundedQty` so "Max" is calculated correctly (`Qty - Refunded`).
