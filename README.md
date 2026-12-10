<div align="center">
 
# TWR CTRL India
 
**Run the tower. Clear the runway. Keep Indian skies moving.**
 
An air traffic control game for the browser, built around Indian airports and the way they actually operate.
 
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Status](https://img.shields.io/badge/status-in_development-orange?style=flat)
![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat)
 
</div>
 
---
 
## About
 
Most ATC games treat the world as a generic grid of airports. TWR CTRL India does not. It puts you in the tower at Indian airports, starting with Mumbai (VABB), and asks you to handle the kind of traffic those airports really see: tight runway occupancy, mixed fleets, and a ramp that is never empty.
 
You are the controller. Aircraft call in, you sequence them, clear them, and keep them apart. Get it right and the board flows. Get it wrong and you will find out on the runway.
 
It runs entirely in the browser. No installs, no account, no download.
 
## Features
 
**Tower operations**
- Clear arrivals to land and departures to take off, one runway decision at a time
- Sequence mixed traffic across shared runways and taxiways
- Hold short, line up and wait, go around, and vacate instructions
- Separation that matters: runway occupancy and conflicting movements are punished
 
**A believable airfield**
- Airport layouts drawn from published aerodrome data, with runways, taxiways, holding points and stands
- Aircraft sized by type, so a narrowbody and a widebody do not look or occupy space alike
- Aircraft that are large and readable on the tarmac and in the air, not dots on a radar
- Aircraft parked properly at their gates and stands, and pushed back before they taxi
 
**Map and world view**
- Interactive world and regional map for choosing where you work
- Clean, readable interface designed for quick decisions under pressure
 
**Built to grow**
- India first: more airports and layouts are planned beyond Mumbai
- Airport data kept separate from game logic, so adding a new field is mostly a data job
 
## How a flight moves through your tower
 
```mermaid
flowchart LR
    subgraph Arrival
        A1[Inbound] --> A2[Cleared to land]
        A2 --> A3[Vacate runway]
        A3 --> A4[Taxi to stand]
    end
    subgraph Departure
        D1[At stand] --> D2[Pushback]
        D2 --> D3[Taxi to holding point]
        D3 --> D4[Line up]
        D4 --> D5[Cleared for takeoff]
        D5 --> D6[Airborne]
    end
    A4 -. turnaround .-> D1
```
 
Every aircraft you handle follows this loop. The runway is the bottleneck, and your job is to keep it busy without ever keeping it dangerous.
 
## Tech stack
 
| Layer | Tools |
| --- | --- |
| UI | React, TypeScript |
| Build | Vite |
| Styling | Tailwind CSS |
| Maps | react-simple-maps, world-atlas |
| Icons | lucide-react |
| Linting | ESLint, typescript-eslint |
 
## Privacy
 
Short version: the game does not want your data and does not collect it.
 
- No accounts, sign-ups, or logins
- No personal information is requested
- No advertising and no third-party trackers
- Any settings or progress are stored locally in your own browser and never leave your device
 
The full policy is in [PRIVACY.md](PRIVACY.md).
 
## Disclaimer
 
TWR CTRL India is an independent, unofficial fan project made for entertainment. It is **not affiliated with, endorsed by, or connected to** the Directorate General of Civil Aviation (DGCA), the Airports Authority of India (AAI), or any airport operator, airline, or aviation authority. All names are used only to describe the real world setting.
 
This is a game. Airport layouts are simplified for play. **Nothing here is for navigation, training, or any real-world aviation use.**
 
## Contributing
 
Bug reports, ideas, airport data, and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and please read the [Code of Conduct](CODE_OF_CONDUCT.md) before taking part.
 
Found a security problem? See [SECURITY.md](SECURITY.md).
 
## Contributors
 
<a href="https://github.com/DivyanshGarg380/LiveATC_CTRL/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=DivyanshGarg380/LiveATC_CTRL" alt="Contributors" />
</a>
 