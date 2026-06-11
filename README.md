# DOAP Admin Dashboard & Screen Player

React application containing both the **Admin Dashboard** and **Screen Player Website**.

## Run

```bash
npm install
npm run dev
```

- Admin: http://localhost:5173/admin
- Player: http://localhost:5173/player

## Features

### Admin Dashboard
- Authentication with role-based access
- Dashboard stats & charts
- Zone management (hierarchical tree)
- Screen management
- Campaign creation with zone targeting
- Media library with S3 uploads
- Live monitoring via WebSocket
- Analytics (campaign, screen, zone performance)
- Dark / Light mode

### Screen Player
- First-visit registration form
- Token stored in localStorage
- Full-screen autoplay (videos + image rotation)
- Playlist from `GET /api/playlist`
- WebSocket real-time refresh
- 60-second heartbeat

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system diagrams and wireframes.
