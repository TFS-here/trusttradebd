# TrustTrade BD — System Architecture & Design

This document provides the technical architecture, escrow state machine, transaction workflows, and database schema relationships for **TrustTrade BD**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    Client["React 18 + Vite SPA (Tailwind CSS, Axios)"]
    API["Express.js REST API (server.js)"]
    Auth["JWT + RBAC Middleware (protect, roleGuard)"]
    Idem["Idempotency Guard (MongoDB TTL Keys)"]
    Escrow["OrderService & Atomic Escrow (MongoDB ACID Sessions)"]
    Cron["node-cron (Hourly Auto-Release & Daily Stale Check)"]
    DB[("MongoDB Atlas / Replica Set (10 Collections)")]
    SSLC["SSLCommerz Payment Gateway"]
    Pathao["Pathao Courier API & Webhooks"]
    Cloud["Cloudinary (Images & Unboxing Videos)"]
    Mail["Nodemailer (OTP & Order Emails)"]

    Client -->|"HTTPS / JSON + 4s Chat Polling"| API
    API --> Auth
    Auth --> Idem
    Idem --> Escrow
    Escrow --> DB
    Cron --> DB
    API --> SSLC
    SSLC -->|"IPN Webhook"| Idem
    API --> Pathao
    Pathao -->|"Delivery Webhook"| API
    API --> Cloud
    API --> Mail
```

> **Architectural Note on Chat:** Order chat uses REST endpoints (`/api/chat`) with 4-second client polling instead of WebSockets so the backend remains 100% stateless and compatible with Vercel Serverless Functions (`vercel.json`).

---

## 2. Escrow State Machine

Defined in `server/models/Order.model.js` (`VALID_TRANSITIONS` + `transitionEscrow()`). Every transition appends an immutable audit entry to `order.escrowHistory`.

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT : Gateway Order Created
    [*] --> LOCKED : Wallet Order Placed
    PENDING_PAYMENT --> LOCKED : SSLCommerz IPN Verified
    LOCKED --> SHIPPED : Seller Ships (Pathao)
    LOCKED --> REFUNDED : Buyer Cancels Before Shipment
    SHIPPED --> DELIVERED : Pathao Webhook / Buyer Confirms
    SHIPPED --> ON_HOLD : Admin Places Hold
    DELIVERED --> RELEASED : Buyer Confirms OR 24h Cron Auto-Release
    DELIVERED --> ON_HOLD : Buyer Submits Dispute (Video Proof)
    ON_HOLD --> RELEASED : Admin Resolves (Seller Won)
    ON_HOLD --> REFUNDED : Admin Resolves (Manual Refund)
    ON_HOLD --> RETURNED : Admin Resolves (Buyer Won Dispute)
    RELEASED --> [*]
    REFUNDED --> [*]
    RETURNED --> [*]
```

---

## 3. Order, Escrow & Dispute Sequence

```mermaid
sequenceDiagram
    participant B as Buyer
    participant API as Express API + Idempotency
    participant DB as MongoDB (ACID Session)
    participant S as Seller
    participant P as Pathao Courier
    participant A as Admin

    B->>API: POST /api/orders (or /api/payment/initiate)
    API->>DB: Reserve stock + lockFunds() [balance -> escrowBalance]
    DB-->>B: Order LOCKED

    S->>API: PATCH /api/orders/:id/ship
    API->>P: Create consignment
    P-->>API: consignment_id (trackingNumber)
    API->>DB: Transition LOCKED -> SHIPPED

    P->>API: POST /api/v1/shipping/pathao-webhook (Delivered)
    API->>DB: Transition SHIPPED -> DELIVERED (set 24h escrowReleaseDate)

    alt Happy Path (Confirm or 24h Cron)
        B->>API: PATCH /api/orders/:id/confirm-delivery
        API->>DB: releaseFunds() [deduct 2.5% fee, credit seller] -> RELEASED
    else Dispute Path (Within 24h)
        B->>API: POST /api/disputes (unboxingVideoUrl)
        API->>DB: Create Dispute + Transition DELIVERED -> ON_HOLD
        A->>API: POST /api/disputes/:id/resolve-buyer-favor
        API->>DB: Refund buyer + penalize seller -> RETURNED
    end
```

---

## 4. Entity-Relationship Diagram (10 Models)

```mermaid
erDiagram
    User ||--o{ Product : "sells"
    User ||--o{ Order : "buys"
    User ||--o{ Order : "fulfills"
    User ||--o{ Transaction : "owns"
    User ||--o{ Review : "writes"
    User ||--o{ Question : "asks"
    Order ||--o{ Transaction : "triggers"
    Order ||--o| Dispute : "may_have"
    Order ||--o{ Message : "contains"
    Order ||--o| Review : "reviewed_by"
    Product ||--o{ Review : "receives"
    Product ||--o{ Question : "has"
```
