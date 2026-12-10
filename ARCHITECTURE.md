# Architecture

TWR CTRL India is a static single page app. There is no backend, no database and no account system. Everything, including the simulation, runs in the player's browser.

This document covers the system layout, how a game tick works, the lifecycle of an aircraft, and how code gets from a pull request to production.

## 1. System overview

```mermaid
flowchart TB
    subgraph Browser["Player's browser"]
        direction TB

        subgraph UI["Presentation layer (React + Tailwind)"]
            Map["World map and airport select<br/>react-simple-maps"]
            Airfield["Airfield view<br/>runways, taxiways, stands, aircraft"]
            Panels["Controller panels<br/>flight strips, clearances, HUD"]
        end

        subgraph Engine["Simulation layer (pure TypeScript)"]
            Loop["Game loop<br/>fixed timestep tick"]
            Traffic["Traffic spawner"]
            Fleet["Aircraft state machine"]
            Rules["Separation and conflict rules"]
            Score["Scoring"]
        end

        subgraph Data["Static data"]
            Airports["Airport layouts<br/>runways, taxiways, stands, holding points"]
            Types["Aircraft type catalogue<br/>size, speed, wake class"]
            Atlas["Map geometry<br/>world-atlas"]
        end

        Store[("localStorage<br/>settings and progress")]
    end

    Host["Static hosting and CDN"]

    Host -- "HTML, JS, CSS, assets" --> Browser
    Panels -- "clearance commands" --> Loop
    Loop --> Traffic
    Loop --> Fleet
    Fleet --> Rules
    Rules --> Score
    Loop -- "state snapshot each tick" --> Airfield
    Loop -- "state snapshot each tick" --> Panels
    Airports --> Loop
    Types --> Fleet
    Atlas --> Map
    Score -.-> Store
    Store -.-> Panels
```

**Why it is built this way**

- The **simulation layer has no React in it**. It takes commands and advances state, and the UI only reads state and sends commands. That keeps the rules testable without a browser and lets rendering change without touching gameplay.
- **Airport layouts are data, not code.** Adding an airport should mean adding a data file and not editing the engine.
- **Nothing leaves the device.** The only network traffic is loading the app itself, which is what makes the privacy policy so short.

## 2. One game tick

```mermaid
sequenceDiagram
    autonumber
    actor Player as Controller
    participant UI as React UI
    participant Engine as Game loop
    participant Sim as Aircraft and rules
    participant Draw as Airfield renderer

    Player->>UI: Issue a clearance
    UI->>Engine: Enqueue command

    loop Every simulation tick
        Engine->>Engine: Drain command queue
        Engine->>Sim: Advance each aircraft
        Sim->>Sim: Check separation and runway occupancy
        Sim-->>Engine: New state, events, score changes
        Engine-->>UI: Publish state snapshot
        UI->>Draw: Render positions and sizes
        Draw-->>Player: Updated picture
    end
```

Commands are queued and picked up at the start of the next tick, so a clearance never changes state halfway through a tick.

## 3. Aircraft lifecycle

Every aircraft is a small state machine. The tower's job is to trigger the right transitions at the right time.

```mermaid
stateDiagram-v2
    direction LR

    [*] --> Inbound
    Inbound --> Landing: cleared to land
    Inbound --> GoAround: unsafe or no clearance
    GoAround --> Inbound
    Landing --> Vacating: touchdown
    Vacating --> TaxiIn: runway vacated
    TaxiIn --> AtStand: reached stand

    AtStand --> Pushback: ready for departure
    Pushback --> TaxiOut
    TaxiOut --> HoldingShort: at holding point
    HoldingShort --> LinedUp: cleared to line up
    LinedUp --> Takeoff: cleared for takeoff
    Takeoff --> Departed
    Departed --> [*]
```

## 4. CI/CD pipeline

```mermaid
flowchart LR
    Dev["Contributor<br/>feature branch"] --> PR["Pull request<br/>to main"]

    subgraph CI["CI (.github/workflows/ci.yml)"]
        direction TB
        Install["npm ci"] --> Lint["Lint<br/>ESLint"]
        Install --> Build["Type check and build<br/>tsc + Vite"]
        Build --> Artifact["Upload build artifact"]
    end

    PR --> CI
    CI --> Review{"Checks green<br/>and review approved?"}
    Review -- "No" --> Dev
    Review -- "Yes" --> Merge["Merge to main"]

    subgraph CD["CD (.github/workflows/deploy.yml)"]
        direction TB
        Rebuild["Production build"] --> Publish["Publish to GitHub Pages"]
    end

    Merge --> CD
    Publish --> Live(["Live game"])

    Dep["Dependabot<br/>weekly updates"] -.-> PR
```

| Stage | Trigger | What it does |
| --- | --- | --- |
| CI | Every pull request and push to `main` | Installs from the lockfile, lints, type checks, builds, uploads the build |
| CD | Push to `main` | Builds for production and deploys the static output |
| Dependabot | Weekly | Opens pull requests for npm and GitHub Actions updates, which run through CI like any other change |

## Tech map

| Concern | Choice |
| --- | --- |
| UI | React with TypeScript |
| Styling | Tailwind CSS |
| Build and dev server | Vite |
| Maps | react-simple-maps with world-atlas |
| Icons | lucide-react |
| Linting | ESLint with typescript-eslint |
| Hosting | Static hosting |

> The module names in the diagrams (game loop, traffic spawner, rules and so on) describe the intended responsibilities. If your folders or files are named differently, rename the boxes to match the code.