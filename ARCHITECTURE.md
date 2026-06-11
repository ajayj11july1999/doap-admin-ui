# DOAP Digital Signage — Architecture & Design

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Admin["Admin Dashboard<br/>(React)"]
        Player["Screen Player<br/>(React / Chrome TV)"]
    end

    subgraph API["doap-api (NestJS)"]
        REST["REST API"]
        WS["Socket.IO Gateway<br/>/signage"]
        Auth["Auth Module<br/>JWT + Roles"]
        Playlist["Playlist Engine"]
    end

    subgraph Data["Data Layer"]
        MongoDB[(MongoDB<br/>doap_signage)]
        S3[(AWS S3<br/>Media Storage)]
    end

    Admin -->|HTTPS REST| REST
    Admin -->|WebSocket| WS
    Player -->|REST + x-screen-token| REST
    Player -->|WebSocket screen:join| WS

    REST --> Auth
    REST --> MongoDB
    REST --> S3
    Playlist --> MongoDB
    WS -->|playlist:refresh| Player
```

## Database Schema

```mermaid
erDiagram
    User ||--o{ Campaign : creates
    User ||--o{ Media : uploads
    Zone ||--o{ Zone : parent
    Zone ||--o{ Screen : located_in
    Zone ||--o{ Campaign : targets
    Campaign ||--|{ Media : contains
    Screen ||--o{ AdPlay : generates
    Campaign ||--o{ AdPlay : tracks

    User {
        ObjectId _id PK
        string email UK
        string password
        string name
        enum role
        boolean isActive
    }

    Zone {
        ObjectId _id PK
        string name
        ObjectId parentId FK
        ObjectId[] path
        int level
    }

    Screen {
        ObjectId _id PK
        string name
        string businessName
        string city
        ObjectId zoneId FK
        string building
        string floor
        string token UK
        enum status
        date lastSeen
        string currentAd
    }

    Media {
        ObjectId _id PK
        string name
        enum type
        string url
        string s3Key
        string mimeType
        int duration
    }

    Campaign {
        ObjectId _id PK
        string name
        ObjectId[] mediaIds
        ObjectId[] targetZoneIds
        date startDate
        date endDate
        string startTime
        string endTime
        int priority
        enum status
    }

    AdPlay {
        ObjectId _id PK
        ObjectId screenId FK
        ObjectId campaignId FK
        ObjectId mediaId FK
        ObjectId zoneId FK
        date playedAt
    }
```

## User Flow — Admin

```mermaid
flowchart LR
    A[Login] --> B[Dashboard]
    B --> C[Upload Media to S3]
    C --> D[Create Campaign]
    D --> E[Select Target Zones]
    E --> F[Set Schedule + Priority]
    F --> G[Publish Campaign]
    G --> H[WebSocket Notify Screens]
    H --> I[Live Monitoring]
    I --> J[Analytics]
```

## User Flow — Screen Player

```mermaid
flowchart LR
    A[Open /player] --> B{Token in localStorage?}
    B -->|No| C[Registration Form]
    C --> D[POST /screens/register]
    D --> E[Save token]
    B -->|Yes| F[Player Mode]
    E --> F
    F --> G[GET /playlist]
    G --> H[Auto-play loop]
    H --> I[Heartbeat every 60s]
    I --> J{WebSocket refresh?}
    J -->|Yes| G
    J -->|No| H
```

## Playlist Logic

```mermaid
flowchart TD
    A[Screen requests playlist] --> B[Resolve screen zone]
    B --> C[Find ACTIVE campaigns<br/>matching zoneId]
    C --> D[Filter by date range]
    D --> E[Filter by time window]
    E --> F[Sort by priority DESC]
    F --> G[Flatten media items]
    G --> H[Return playlist JSON]
```

## Admin Dashboard Wireframe

```
┌─────────────────────────────────────────────────────────────────┐
│ SIDEBAR          │  Dashboard                                   │
│ ─────────        │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐        │
│ Dashboard        │  │Screens│ │Online│ │Camp. │ │Plays │        │
│ Zones            │  └──────┘ └──────┘ └──────┘ └──────┘        │
│ Screens          │  ┌─────────────────────────────────────┐     │
│ Campaigns        │  │     Zone Performance Chart          │     │
│ Media Library    │  └─────────────────────────────────────┘     │
│ Live Monitoring  │                                              │
│ Analytics        │                                              │
│ ─────────        │                                              │
│ Dark/Light       │                                              │
│ Open Player      │                                              │
└─────────────────────────────────────────────────────────────────┘
```

## Campaign Creation Wireframe

```
┌─────────────────────────────────────────────────────────────────┐
│  Create Campaign                                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Campaign Name: [________________________]               │   │
│  │ Start Date [____]  End Date [____]                      │   │
│  │ Start Time [09:00] End Time [21:00]                     │   │
│  │ Priority [5]                                            │   │
│  │                                                         │   │
│  │ Media:  [x] promo.mp4  [x] banner.png                 │   │
│  │ Zones:  [x] OMR  [x] T Nagar  [ ] Anna Nagar          │   │
│  │                                                         │   │
│  │              [ Create Campaign ]  [ Publish ]           │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## Screen Registration Wireframe

```
┌─────────────────────────────────────────────────────────────────┐
│                    FULL SCREEN — BLACK BG                       │
│         ┌───────────────────────────────────────┐              │
│         │  Screen Registration                  │              │
│         │  Screen Name    [________________]    │              │
│         │  Business Name  [________________]    │              │
│         │  City           [Chennai________]    │              │
│         │  Zone           [OMR ▼]            │              │
│         │  Building       [________________]    │              │
│         │  Floor          [________________]    │              │
│         │         [ Register Screen ]         │              │
│         └───────────────────────────────────────┘              │
└─────────────────────────────────────────────────────────────────┘
```

## Full-Screen Player Wireframe

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                                                                 │
│                    [ FULL SCREEN VIDEO / IMAGE ]                │
│                         auto-play, no controls                  │
│                                                                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Live Monitoring Wireframe

```
┌─────────────────────────────────────────────────────────────────┐
│  Live Monitoring          Online: 12  Offline: 3                │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Screen    │ Zone   │ Status  │ Campaign    │ Last Heartbeat│ │
│  │ Lobby TV  │ OMR    │ online  │ Summer Sale │ 30 sec ago    │ │
│  │ Cafe TV   │ T Nagar│ offline │ —           │ 5 min ago     │ │
│  └───────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Real-time Update Flow

```mermaid
sequenceDiagram
    participant Admin
    participant API
    participant WS as Socket.IO
    participant Player

    Admin->>API: POST /campaigns/:id/publish
    API->>API: Set status ACTIVE
    API->>WS: emit playlist:refresh to zone rooms
    WS->>Player: campaign:published
    Player->>API: GET /playlist
    API->>Player: New playlist items
    Player->>Player: Start new ad without refresh
```
